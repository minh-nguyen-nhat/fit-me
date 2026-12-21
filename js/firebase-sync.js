// Fit Me — Optional Firebase Google Sign-In + Cloud Firestore Auto-Sync
// Uses modular Firebase JS SDK (lazy CDN import) so the app stays 100% offline-safe
// and loads instantaneously even without network access.

(function () {
  function getFirebaseConfig() {
    const cfg = window.FIT_ME_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || !cfg.projectId || String(cfg.apiKey).startsWith("YOUR_")) {
      return null;
    }
    return cfg;
  }

  const SDK_VER = "10.14.1";
  const DEVICE_ID_KEY = "fit_me_device_id";
  const LAST_SYNC_KEY = "fit_me_last_sync_at";

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  }

  let sdk = null; // { app, auth, db, authMod, fsMod }
  let initPromise = null;
  let unsubSnapshot = null;
  let pushTimer = null;
  let applyingRemote = false;

  const status = {
    state: "idle", // idle | connecting | signed_out | syncing | synced | offline | error
    user: null, // { uid, displayName, email, photoURL }
    lastSyncAt: localStorage.getItem(LAST_SYNC_KEY) || null,
    error: null,
  };

  const listeners = new Set();
  function emit() {
    listeners.forEach((fn) => {
      try {
        fn({ ...status });
      } catch {}
    });
  }

  function setStatus(patch) {
    Object.assign(status, patch);
    emit();
  }

  function onStatusChange(fn) {
    listeners.add(fn);
    fn({ ...status });
    return () => listeners.delete(fn);
  }

  function getStateRef(uid) {
    return sdk.fsMod.doc(sdk.db, "users", uid, "fitme", "state");
  }

  function hasMeaningfulLocalData(st) {
    if (!st) return false;
    return Boolean(
      (st.workoutHistory && st.workoutHistory.length > 0) ||
        (st.weightLog && st.weightLog.length > 0) ||
        (st.customExercises && st.customExercises.length > 0) ||
        (st.sessions && st.sessions.some((s) => !s.isDefault)) ||
        (st.plans && st.plans.length > 1) ||
        (st.exerciseNotes && Object.keys(st.exerciseNotes).length > 0)
    );
  }

  function mergeById(localArr = [], remoteArr = []) {
    const map = new Map();
    localArr.forEach((item) => {
      if (item && item.id) map.set(item.id, item);
    });
    remoteArr.forEach((item) => {
      if (item && item.id && !map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }

  function mergeStates(localState, remoteState) {
    const mergedHistory = mergeById(localState.workoutHistory, remoteState.workoutHistory).sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
    const mergedWeights = mergeById(localState.weightLog, remoteState.weightLog).sort((a, b) =>
      String(b.date).localeCompare(String(a.date))
    );
    const mergedCustomEx = mergeById(localState.customExercises, remoteState.customExercises);
    const mergedPlans = mergeById(localState.plans, remoteState.plans);
    // For sessions: keep remote version of matching IDs when merging fresh on sign-in, plus any local-only custom sessions
    const sessionMap = new Map();
    (localState.sessions || []).forEach((s) => sessionMap.set(s.id, s));
    (remoteState.sessions || []).forEach((s) => sessionMap.set(s.id, s));

    return {
      ...localState,
      ...remoteState,
      settings: { ...(localState.settings || {}), ...(remoteState.settings || {}) },
      exerciseNotes: { ...(localState.exerciseNotes || {}), ...(remoteState.exerciseNotes || {}) },
      customExercises: mergedCustomEx,
      plans: mergedPlans.length ? mergedPlans : localState.plans,
      sessions: Array.from(sessionMap.values()),
      workoutHistory: mergedHistory,
      weightLog: mergedWeights,
      activeWorkout: localState.activeWorkout || remoteState.activeWorkout || null,
    };
  }

  // Strip undefined values so Firestore never rejects a document
  function sanitizeForFirestore(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  async function init(callbacks = {}) {
    // callbacks: { getLocalState, applyRemoteState, toast }
    window.FitSyncCallbacks = callbacks;
    if (initPromise) return initPromise;

    const firebaseConfig = getFirebaseConfig();
    if (!firebaseConfig) {
      setStatus({
        state: "signed_out",
        error: "Cloud Sync not configured (missing Firebase environment config).",
      });
      return;
    }

    if (!navigator.onLine) {
      setStatus({ state: "offline" });
    } else {
      setStatus({ state: "connecting" });
    }

    initPromise = (async () => {
      try {
        const [appMod, authMod, fsMod] = await Promise.all([
          import(`https://www.gstatic.com/firebasejs/${SDK_VER}/firebase-app.js`),
          import(`https://www.gstatic.com/firebasejs/${SDK_VER}/firebase-auth.js`),
          import(`https://www.gstatic.com/firebasejs/${SDK_VER}/firebase-firestore.js`),
        ]);

        const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
        const auth = authMod.getAuth(app);
        const db = fsMod.getFirestore(app);
        sdk = { app, auth, db, authMod, fsMod };

        // Check redirect result if mobile Safari used redirect flow
        authMod.getRedirectResult(auth).catch((err) => {
          if (err && err.code) {
            console.warn("FitSync redirect result error:", err.code);
          }
        });

        authMod.onAuthStateChanged(auth, async (user) => {
          if (unsubSnapshot) {
            unsubSnapshot();
            unsubSnapshot = null;
          }
          if (!user) {
            setStatus({ state: navigator.onLine ? "signed_out" : "offline", user: null, error: null });
            return;
          }
          setStatus({
            state: "syncing",
            user: {
              uid: user.uid,
              displayName: user.displayName || user.email || "Google User",
              email: user.email || "",
              photoURL: user.photoURL || "",
            },
            error: null,
          });
          await syncOnSignIn(user.uid);
          attachListener(user.uid);
        });

        window.addEventListener("online", () => {
          if (status.user) {
            setStatus({ state: "syncing" });
            pushNow();
          } else {
            setStatus({ state: "signed_out" });
          }
        });
        window.addEventListener("offline", () => {
          setStatus({ state: "offline" });
        });
      } catch (err) {
        console.warn("FitSync: could not initialize Firebase SDK (likely offline):", err);
        initPromise = null;
        setStatus({
          state: navigator.onLine ? "error" : "offline",
          error: navigator.onLine ? "Could not load Firebase SDK" : null,
        });
      }
    })();

    return initPromise;
  }

  async function syncOnSignIn(uid) {
    if (!sdk || !window.FitSyncCallbacks) return;
    const { getLocalState, applyRemoteState, toast } = window.FitSyncCallbacks;
    try {
      const ref = getStateRef(uid);
      const snap = await sdk.fsMod.getDoc(ref);
      const localState = getLocalState();

      if (!snap.exists()) {
        // First time syncing this account -> push local state to cloud
        await writeRemote(uid, localState);
        if (toast) toast("Synced local data to your Google account");
        return;
      }

      const data = snap.data();
      const remotePayload = data && data.payload;
      if (!remotePayload) {
        await writeRemote(uid, localState);
        return;
      }

      const localHasData = hasMeaningfulLocalData(localState);
      if (!localHasData) {
        // Fresh device -> adopt cloud data immediately
        applyingRemote = true;
        applyRemoteState(remotePayload);
        applyingRemote = false;
        markSynced();
        if (toast) toast("Loaded your saved data from Google Cloud");
      } else {
        // Both have data -> smart merge and write back
        const merged = mergeStates(localState, remotePayload);
        applyingRemote = true;
        applyRemoteState(merged);
        applyingRemote = false;
        await writeRemote(uid, merged);
        if (toast) toast("Merged local & cloud data");
      }
    } catch (err) {
      handleSyncError(err);
    }
  }

  function attachListener(uid) {
    if (!sdk || unsubSnapshot) return;
    const ref = getStateRef(uid);
    const myDevice = getDeviceId();
    unsubSnapshot = sdk.fsMod.onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (!data || !data.payload) return;
        // Skip our own writes to prevent echo loops
        if (data.updatedBy === myDevice) return;
        if (window.FitSyncCallbacks && window.FitSyncCallbacks.applyRemoteState) {
          applyingRemote = true;
          window.FitSyncCallbacks.applyRemoteState(data.payload);
          applyingRemote = false;
          markSynced();
        }
      },
      (err) => handleSyncError(err)
    );
  }

  async function writeRemote(uid, appState) {
    const ref = getStateRef(uid);
    const cleanPayload = sanitizeForFirestore(appState);
    await sdk.fsMod.setDoc(ref, {
      ownerUid: uid,
      version: 1,
      updatedBy: getDeviceId(),
      updatedAt: sdk.fsMod.serverTimestamp(),
      payload: cleanPayload,
    });
    markSynced();
  }

  function markSynced() {
    const ts = new Date().toISOString();
    localStorage.setItem(LAST_SYNC_KEY, ts);
    setStatus({ state: "synced", lastSyncAt: ts, error: null });
  }

  function handleSyncError(err) {
    console.warn("FitSync error:", err);
    const code = (err && err.code) || "";
    let msg = (err && err.message) || "Sync failed";
    if (code === "permission-denied") {
      msg = "Firestore rules denied access. Deploy firestore.rules first.";
    } else if (code === "auth/unauthorized-domain") {
      msg = "Add this domain to Firebase Authorized domains.";
    } else if (code === "unavailable" || !navigator.onLine) {
      setStatus({ state: "offline", error: null });
      return;
    }
    setStatus({ state: "error", error: msg });
    if (window.FitSyncCallbacks && window.FitSyncCallbacks.toast) {
      window.FitSyncCallbacks.toast(msg);
    }
  }

  function schedulePush() {
    if (applyingRemote || !sdk || !status.user || !navigator.onLine) return;
    if (pushTimer) clearTimeout(pushTimer);
    setStatus({ state: "syncing" });
    pushTimer = setTimeout(() => {
      pushNow();
    }, 1200);
  }

  async function pushNow() {
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (!sdk || !status.user || !window.FitSyncCallbacks) return;
    if (!navigator.onLine) {
      setStatus({ state: "offline" });
      return;
    }
    try {
      setStatus({ state: "syncing" });
      await writeRemote(status.user.uid, window.FitSyncCallbacks.getLocalState());
    } catch (err) {
      handleSyncError(err);
    }
  }

  async function pullNow() {
    if (!sdk || !status.user || !window.FitSyncCallbacks) return;
    try {
      setStatus({ state: "syncing" });
      const snap = await sdk.fsMod.getDoc(getStateRef(status.user.uid));
      if (!snap.exists() || !snap.data().payload) {
        markSynced();
        if (window.FitSyncCallbacks.toast) window.FitSyncCallbacks.toast("No cloud backup found yet");
        return;
      }
      applyingRemote = true;
      window.FitSyncCallbacks.applyRemoteState(snap.data().payload);
      applyingRemote = false;
      markSynced();
      if (window.FitSyncCallbacks.toast) window.FitSyncCallbacks.toast("Pulled latest data from cloud");
    } catch (err) {
      handleSyncError(err);
    }
  }

  async function signInGoogle() {
    if (!navigator.onLine) {
      if (window.FitSyncCallbacks && window.FitSyncCallbacks.toast) {
        window.FitSyncCallbacks.toast("You're offline — connect to sign in with Google");
      }
      return;
    }
    if (!sdk) await init(window.FitSyncCallbacks || {});
    if (!sdk) return;

    try {
      setStatus({ state: "connecting", error: null });
      const provider = new sdk.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await sdk.authMod.signInWithPopup(sdk.auth, provider);
    } catch (err) {
      const code = (err && err.code) || "";
      // Fallback to redirect for mobile standalone PWAs or blocked popups
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        const provider = new sdk.authMod.GoogleAuthProvider();
        await sdk.authMod.signInWithRedirect(sdk.auth, provider);
        return;
      }
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setStatus({ state: "signed_out", error: null });
        return;
      }
      handleSyncError(err);
    }
  }

  async function signOutGoogle() {
    if (!sdk) return;
    if (unsubSnapshot) {
      unsubSnapshot();
      unsubSnapshot = null;
    }
    await sdk.authMod.signOut(sdk.auth);
    setStatus({ state: "signed_out", user: null, error: null });
    if (window.FitSyncCallbacks && window.FitSyncCallbacks.toast) {
      window.FitSyncCallbacks.toast("Signed out of Google Sync");
    }
  }

  window.FitFirebaseSync = {
    isConfigured: () => Boolean(getFirebaseConfig()),
    getStatus: () => ({ ...status }),
    onStatusChange,
    init,
    signInGoogle,
    signOutGoogle,
    schedulePush,
    pushNow,
    pullNow,
  };
})();
