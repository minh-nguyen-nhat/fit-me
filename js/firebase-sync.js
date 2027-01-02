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
  const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
  const DRIVE_TOKEN_KEY = "fit_me_drive_token_v1";
  const DRIVE_TOKEN_TTL_MS = 50 * 60 * 1000; // Google OAuth access token lasts ~60m; refresh after 50m
  const FOODS_CACHE_KEY = "fit_me_foods_cache_v1";
  const FOODS_CACHE_TS_KEY = "fit_me_foods_cache_ts_v1";
  const FOODS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h local cache -> near-0 Firestore reads
  const STATE_SCHEMA_VERSION = 2; // v2: dailyLogs, inbodyScans & full workoutHistory live in subcollections
  const STATE_RECENT_WORKOUTS_CAP = 20; // keep recent window in fitme/state for rollback safety

  let driveAccessToken = null;
  let driveTokenExpiresAt = 0;
  let driveTokenUid = null;

  function setDriveToken(token, uid) {
    if (!token) return;
    driveAccessToken = token;
    driveTokenExpiresAt = Date.now() + DRIVE_TOKEN_TTL_MS;
    driveTokenUid = uid || (status.user && status.user.uid) || null;
    try {
      localStorage.setItem(
        DRIVE_TOKEN_KEY,
        JSON.stringify({ token: driveAccessToken, expiresAt: driveTokenExpiresAt, uid: driveTokenUid })
      );
    } catch {}
  }

  function clearDriveToken() {
    driveAccessToken = null;
    driveTokenExpiresAt = 0;
    driveTokenUid = null;
    try {
      localStorage.removeItem(DRIVE_TOKEN_KEY);
    } catch {}
  }

  function getCachedDriveToken(expectedUid) {
    const uid = expectedUid || (status.user && status.user.uid) || (sdk && sdk.auth && sdk.auth.currentUser && sdk.auth.currentUser.uid) || null;
    if (driveAccessToken && Date.now() < driveTokenExpiresAt && (!uid || !driveTokenUid || driveTokenUid === uid)) {
      return driveAccessToken;
    }
    try {
      const raw = localStorage.getItem(DRIVE_TOKEN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.token && Number(parsed.expiresAt) > Date.now() && (!uid || !parsed.uid || parsed.uid === uid)) {
          driveAccessToken = parsed.token;
          driveTokenExpiresAt = Number(parsed.expiresAt);
          driveTokenUid = parsed.uid || uid;
          return driveAccessToken;
        }
      }
    } catch {}
    return null;
  }

  // Pure helper: extract YYYY-MM key from ISO date/timestamp string (falls back to current month)
  function workoutMonthKey(dateVal) {
    const s = String(dateVal || "");
    const m = s.match(/^(\d{4})-(0[1-9]|1[0-2])/);
    if (m) return `${m[1]}-${m[2]}`;
    const dt = dateVal ? new Date(dateVal) : new Date();
    const safe = isNaN(dt.getTime()) ? new Date() : dt;
    return `${safe.getFullYear()}-${String(safe.getMonth() + 1).padStart(2, "0")}`;
  }

  // Pure helper: group workoutHistory array into { [YYYY-MM]: Workout[] } sorted newest-first
  function groupWorkoutsByMonth(history = []) {
    const map = {};
    (Array.isArray(history) ? history : []).forEach((wo) => {
      if (!wo || !wo.id) return;
      const key = workoutMonthKey(wo.date);
      if (!map[key]) map[key] = [];
      map[key].push(wo);
    });
    Object.keys(map).forEach((k) => {
      map[k].sort((a, b) => new Date(b.date) - new Date(a.date));
    });
    return map;
  }

  // Pure helper: build compact fitme/state payload (never embeds dailyLogs or inbodyScans; caps workoutHistory)
  function buildCompactStatePayload(appState = {}) {
    const clean = sanitizeForFirestore(appState);
    if (clean.nutrition && typeof clean.nutrition === "object") {
      delete clean.nutrition.dailyLogs;
    }
    delete clean.inbodyScans;
    if (Array.isArray(clean.workoutHistory) && clean.workoutHistory.length > STATE_RECENT_WORKOUTS_CAP) {
      clean.workoutHistory = clean.workoutHistory
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, STATE_RECENT_WORKOUTS_CAP);
    }
    return clean;
  }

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
        (st.bodyMeasurements && st.bodyMeasurements.length > 0) ||
        (st.runningShoes && st.runningShoes.length > 0) ||
        (st.healthLogs && Object.keys(st.healthLogs).length > 0) ||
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

    // Preserve sharded local/remote nutrition dailyLogs, customFoods, savedMeals, inbodyScans, and P2 health hub logs
    const localNut = localState.nutrition || {};
    const remoteNut = remoteState.nutrition || {};
    const mergedDailyLogs = { ...(remoteNut.dailyLogs || {}), ...(localNut.dailyLogs || {}) };
    const mergedCustomFoods = mergeById(localNut.customFoods || [], remoteNut.customFoods || []);
    const mergedSavedMeals = mergeById(localNut.savedMeals || [], remoteNut.savedMeals || []);
    const mergedScans = mergeById(localState.inbodyScans || [], remoteState.inbodyScans || []).sort((a, b) =>
      String(b.scan_date).localeCompare(String(a.scan_date))
    );
    const mergedHealthLogs = { ...(remoteState.healthLogs || {}), ...(localState.healthLogs || {}) };
    const mergedMeasurements = mergeById(localState.bodyMeasurements || [], remoteState.bodyMeasurements || []).sort(
      (a, b) => String(b.date).localeCompare(String(a.date))
    );
    const mergedShoes = mergeById(localState.runningShoes || [], remoteState.runningShoes || []);

    return {
      ...localState,
      ...remoteState,
      settings: { ...(localState.settings || {}), ...(remoteState.settings || {}) },
      exerciseNotes: { ...(localState.exerciseNotes || {}), ...(remoteState.exerciseNotes || {}) },
      exerciseUnits: { ...(localState.exerciseUnits || {}), ...(remoteState.exerciseUnits || {}) },
      customExercises: mergedCustomEx,
      plans: mergedPlans.length ? mergedPlans : localState.plans,
      sessions: Array.from(sessionMap.values()),
      workoutHistory: mergedHistory,
      weightLog: mergedWeights,
      healthLogs: mergedHealthLogs,
      bodyMeasurements: mergedMeasurements,
      runningShoes: mergedShoes,
      activeWorkout: localState.activeWorkout || remoteState.activeWorkout || null,
      nutrition: {
        ...localNut,
        ...remoteNut,
        profile: { ...(localNut.profile || {}), ...(remoteNut.profile || {}) },
        customFoods: mergedCustomFoods,
        savedMeals: mergedSavedMeals,
        dailyLogs: mergedDailyLogs,
        latestInbodySummary: remoteNut.latestInbodySummary || localNut.latestInbodySummary || null,
      },
      inbodyScans: mergedScans,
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
        // Enable persistentLocalCache (IndexedDB) for Spark Free Tier read optimization (< 15 reads/day)
        let db;
        try {
          if (typeof fsMod.initializeFirestore === "function" && typeof fsMod.persistentLocalCache === "function") {
            const cacheOpts = typeof fsMod.persistentMultipleTabManager === "function"
              ? { localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }) }
              : { localCache: fsMod.persistentLocalCache() };
            db = fsMod.initializeFirestore(app, cacheOpts);
          } else {
            db = fsMod.getFirestore(app);
          }
        } catch {
          db = fsMod.getFirestore(app);
        }
        sdk = { app, auth, db, authMod, fsMod };

        // Check redirect result if mobile Safari used redirect flow
        authMod.getRedirectResult(auth)
          .then((res) => {
            if (res && res.user) {
              const oauthCred = authMod.GoogleAuthProvider.credentialFromResult(res);
              if (oauthCred && oauthCred.accessToken) {
                setDriveToken(oauthCred.accessToken, res.user.uid);
              }
            }
          })
          .catch((err) => {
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
            clearDriveToken();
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

  async function loadShardedCollections(uid) {
    if (!sdk || !uid) return { workoutHistory: [], inbodyScans: [], dailyLogs: {}, userDoc: null };
    const result = { workoutHistory: [], inbodyScans: [], dailyLogs: {}, userDoc: null };
    try {
      const [userSnap, wmSnap, ibSnap, dlSnap] = await Promise.all([
        sdk.fsMod.getDoc(sdk.fsMod.doc(sdk.db, "users", uid)).catch(() => null),
        sdk.fsMod.getDocs(sdk.fsMod.collection(sdk.db, "users", uid, "workout_months")).catch(() => null),
        sdk.fsMod.getDocs(sdk.fsMod.collection(sdk.db, "users", uid, "inbody_scans")).catch(() => null),
        sdk.fsMod.getDocs(sdk.fsMod.collection(sdk.db, "users", uid, "daily_logs")).catch(() => null),
      ]);
      if (userSnap && userSnap.exists()) {
        result.userDoc = userSnap.data();
      }
      if (wmSnap) {
        wmSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data && Array.isArray(data.workouts)) {
            result.workoutHistory.push(...data.workouts);
          }
        });
      }
      if (ibSnap) {
        ibSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data) result.inbodyScans.push({ id: docSnap.id, ...data });
        });
      }
      if (dlSnap) {
        dlSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if (data && /^\d{4}-\d{2}-\d{2}$/.test(docSnap.id)) {
            result.dailyLogs[docSnap.id] = data;
          }
        });
      }
    } catch (err) {
      console.warn("FitSync loadShardedCollections error:", err);
    }
    return result;
  }

  async function migrateWorkoutMonths(uid, history = []) {
    if (!sdk || !uid || !Array.isArray(history) || !history.length || !navigator.onLine) return false;
    try {
      const grouped = groupWorkoutsByMonth(history);
      const keys = Object.keys(grouped);
      // Firestore writeBatch limit is 500 ops; chunk safely at 400
      for (let i = 0; i < keys.length; i += 400) {
        const batch = sdk.fsMod.writeBatch(sdk.db);
        keys.slice(i, i + 400).forEach((monthId) => {
          const ref = sdk.fsMod.doc(sdk.db, "users", uid, "workout_months", monthId);
          batch.set(ref, {
            month: monthId,
            ownerUid: uid,
            workouts: sanitizeForFirestore(grouped[monthId].slice(0, 300)),
            updatedAt: sdk.fsMod.serverTimestamp(),
          });
        });
        await batch.commit();
      }
      return true;
    } catch (err) {
      console.warn("FitSync migrateWorkoutMonths error:", err);
      return false;
    }
  }

  async function saveWorkoutMonthForDate(dateVal, allHistory = []) {
    if (!sdk || !status.user || !navigator.onLine) return false;
    try {
      const uid = status.user.uid;
      const monthId = workoutMonthKey(dateVal);
      const monthWorkouts = (Array.isArray(allHistory) ? allHistory : [])
        .filter((w) => w && workoutMonthKey(w.date) === monthId)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 300);
      const ref = sdk.fsMod.doc(sdk.db, "users", uid, "workout_months", monthId);
      await sdk.fsMod.setDoc(ref, {
        month: monthId,
        ownerUid: uid,
        workouts: sanitizeForFirestore(monthWorkouts),
        updatedAt: sdk.fsMod.serverTimestamp(),
      });
      return true;
    } catch (err) {
      console.warn("FitSync saveWorkoutMonthForDate error:", err);
      return false;
    }
  }

  async function syncOnSignIn(uid) {
    if (!sdk || !window.FitSyncCallbacks) return;
    const { getLocalState, applyRemoteState, toast } = window.FitSyncCallbacks;
    try {
      const ref = getStateRef(uid);
      const [snap, shards] = await Promise.all([sdk.fsMod.getDoc(ref), loadShardedCollections(uid)]);
      const localState = getLocalState();

      if (!snap.exists()) {
        // First time syncing this account -> push compact state + sharded collections
        await writeRemote(uid, localState);
        await migrateWorkoutMonths(uid, localState.workoutHistory || []);
        if (toast) toast("Synced local data to your Google account");
        return;
      }

      const data = snap.data();
      const remotePayload = data && data.payload;
      if (!remotePayload) {
        await writeRemote(uid, localState);
        await migrateWorkoutMonths(uid, localState.workoutHistory || []);
        return;
      }

      // Reassemble full remote view from compact fitme/state + subcollections
      const hydratedRemote = {
        ...remotePayload,
        workoutHistory: mergeById(shards.workoutHistory, remotePayload.workoutHistory || []),
        inbodyScans: mergeById(shards.inbodyScans, remotePayload.inbodyScans || []),
        nutrition: {
          ...(remotePayload.nutrition || {}),
          ...(shards.userDoc && shards.userDoc.profile ? { profile: shards.userDoc.profile } : {}),
          ...(shards.userDoc && shards.userDoc.nutrition_target ? { target: shards.userDoc.nutrition_target } : {}),
          ...(shards.userDoc && shards.userDoc.latest_inbody_summary
            ? { latestInbodySummary: shards.userDoc.latest_inbody_summary }
            : {}),
          dailyLogs: {
            ...((remotePayload.nutrition && remotePayload.nutrition.dailyLogs) || {}),
            ...(shards.dailyLogs || {}),
          },
        },
      };

      const localHasData = hasMeaningfulLocalData(localState);
      if (!localHasData) {
        applyingRemote = true;
        applyRemoteState(hydratedRemote);
        applyingRemote = false;
        markSynced();
        if (toast) toast("Loaded your saved data from Google Cloud");
      } else {
        const merged = mergeStates(localState, hydratedRemote);
        applyingRemote = true;
        applyRemoteState(merged);
        applyingRemote = false;
        await writeRemote(uid, merged);
        // Backfill monthly shards if remote was legacy v1 or had fewer workouts
        if ((data.version || 1) < STATE_SCHEMA_VERSION || shards.workoutHistory.length < merged.workoutHistory.length) {
          await migrateWorkoutMonths(uid, merged.workoutHistory);
        }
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
          const localState = window.FitSyncCallbacks.getLocalState
            ? window.FitSyncCallbacks.getLocalState()
            : {};
          // Preserve sharded full workoutHistory, dailyLogs & inbodyScans when applying compact snapshot
          const mergedRemote = {
            ...data.payload,
            workoutHistory: mergeById(localState.workoutHistory || [], data.payload.workoutHistory || []).sort(
              (a, b) => new Date(b.date) - new Date(a.date)
            ),
            inbodyScans:
              Array.isArray(localState.inbodyScans) && localState.inbodyScans.length
                ? localState.inbodyScans
                : data.payload.inbodyScans || [],
            nutrition: {
              ...(localState.nutrition || {}),
              ...(data.payload.nutrition || {}),
              dailyLogs:
                localState.nutrition && localState.nutrition.dailyLogs
                  ? localState.nutrition.dailyLogs
                  : (data.payload.nutrition && data.payload.nutrition.dailyLogs) || {},
            },
          };
          applyingRemote = true;
          window.FitSyncCallbacks.applyRemoteState(mergedRemote);
          applyingRemote = false;
          markSynced();
        }
      },
      (err) => handleSyncError(err)
    );
  }

  async function writeRemote(uid, appState) {
    const ref = getStateRef(uid);
    const compactPayload = buildCompactStatePayload(appState);
    await sdk.fsMod.setDoc(ref, {
      ownerUid: uid,
      version: STATE_SCHEMA_VERSION,
      updatedBy: getDeviceId(),
      updatedAt: sdk.fsMod.serverTimestamp(),
      payload: compactPayload,
    });
    // Also keep latest workout's monthly shard updated in background
    if (appState && Array.isArray(appState.workoutHistory) && appState.workoutHistory.length) {
      let latestDate = null;
      let latestMs = -Infinity;
      appState.workoutHistory.forEach((w) => {
        if (!w || !w.date) return;
        const ms = new Date(w.date).getTime();
        if (isFinite(ms) && ms > latestMs) {
          latestMs = ms;
          latestDate = w.date;
        }
      });
      if (latestDate) {
        saveWorkoutMonthForDate(latestDate, appState.workoutHistory);
      }
    }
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

  async function syncNow() {
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    if (!sdk || !status.user || !window.FitSyncCallbacks) return false;
    if (!navigator.onLine) {
      setStatus({ state: "offline" });
      if (window.FitSyncCallbacks.toast) window.FitSyncCallbacks.toast("You're offline — will auto-sync when online");
      return false;
    }
    try {
      setStatus({ state: "syncing" });
      const uid = status.user.uid;
      const { getLocalState, applyRemoteState, toast } = window.FitSyncCallbacks;
      const [snap, shards] = await Promise.all([
        sdk.fsMod.getDoc(getStateRef(uid)),
        loadShardedCollections(uid),
      ]);
      const localState = getLocalState();
      if (!snap.exists() || !snap.data().payload) {
        await writeRemote(uid, localState);
        await migrateWorkoutMonths(uid, localState.workoutHistory || []);
        if (toast) toast("Synced with Google Cloud");
        return true;
      }
      const remotePayload = snap.data().payload;
      const hydratedRemote = {
        ...remotePayload,
        workoutHistory: mergeById(shards.workoutHistory, remotePayload.workoutHistory || []),
        inbodyScans: mergeById(shards.inbodyScans, remotePayload.inbodyScans || []),
        nutrition: {
          ...(remotePayload.nutrition || {}),
          ...(shards.userDoc && shards.userDoc.profile ? { profile: shards.userDoc.profile } : {}),
          ...(shards.userDoc && shards.userDoc.nutrition_target ? { target: shards.userDoc.nutrition_target } : {}),
          ...(shards.userDoc && shards.userDoc.latest_inbody_summary
            ? { latestInbodySummary: shards.userDoc.latest_inbody_summary }
            : {}),
          dailyLogs: {
            ...((remotePayload.nutrition && remotePayload.nutrition.dailyLogs) || {}),
            ...(shards.dailyLogs || {}),
          },
        },
      };
      // Prefer local sessions/plans/settings when user edited locally while merging workoutHistory/logs safely
      const merged = mergeStates(hydratedRemote, localState);
      applyingRemote = true;
      applyRemoteState(merged);
      applyingRemote = false;
      await writeRemote(uid, merged);
      if (toast) toast("Synced with Google Cloud");
      return true;
    } catch (err) {
      handleSyncError(err);
      return false;
    }
  }

  async function pullNow() {
    if (!sdk || !status.user || !window.FitSyncCallbacks) return;
    try {
      setStatus({ state: "syncing" });
      const uid = status.user.uid;
      const [snap, shards] = await Promise.all([
        sdk.fsMod.getDoc(getStateRef(uid)),
        loadShardedCollections(uid),
      ]);
      if (!snap.exists() || !snap.data().payload) {
        markSynced();
        if (window.FitSyncCallbacks.toast) window.FitSyncCallbacks.toast("No cloud backup found yet");
        return;
      }
      const remotePayload = snap.data().payload;
      const hydrated = {
        ...remotePayload,
        workoutHistory: mergeById(shards.workoutHistory, remotePayload.workoutHistory || []).sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        ),
        inbodyScans: mergeById(shards.inbodyScans, remotePayload.inbodyScans || []).sort((a, b) =>
          String(b.scan_date).localeCompare(String(a.scan_date))
        ),
        nutrition: {
          ...(remotePayload.nutrition || {}),
          ...(shards.userDoc && shards.userDoc.profile ? { profile: shards.userDoc.profile } : {}),
          ...(shards.userDoc && shards.userDoc.nutrition_target ? { target: shards.userDoc.nutrition_target } : {}),
          ...(shards.userDoc && shards.userDoc.latest_inbody_summary
            ? { latestInbodySummary: shards.userDoc.latest_inbody_summary }
            : {}),
          dailyLogs: {
            ...((remotePayload.nutrition && remotePayload.nutrition.dailyLogs) || {}),
            ...(shards.dailyLogs || {}),
          },
        },
      };
      applyingRemote = true;
      window.FitSyncCallbacks.applyRemoteState(hydrated);
      applyingRemote = false;
      markSynced();
      if (window.FitSyncCallbacks.toast) window.FitSyncCallbacks.toast("Pulled latest data from cloud");
    } catch (err) {
      handleSyncError(err);
    }
  }

  async function signInGoogle(opts = {}) {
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
      if (opts.includeDriveScope !== false) {
        provider.addScope(DRIVE_SCOPE);
      }
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await sdk.authMod.signInWithPopup(sdk.auth, provider);
      const oauthCred = sdk.authMod.GoogleAuthProvider.credentialFromResult(cred);
      if (oauthCred && oauthCred.accessToken) {
        setDriveToken(oauthCred.accessToken, cred.user && cred.user.uid);
      }
    } catch (err) {
      const code = (err && err.code) || "";
      // Fallback to redirect for mobile standalone PWAs or blocked popups
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        const provider = new sdk.authMod.GoogleAuthProvider();
        if (opts.includeDriveScope !== false) provider.addScope(DRIVE_SCOPE);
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

  /**
   * Ensure we have a live Google Drive OAuth access token (drive.file scope).
   * Reuses the signed-in Google session & cached token (~50m in localStorage) before prompting.
   * Only forces prompt:"consent" when explicitly requested (e.g. after 401/403 insufficient scope).
   */
  async function requestDriveToken(opts = {}) {
    if (!opts.forceConsent) {
      const cached = getCachedDriveToken();
      if (cached) return cached;
    } else {
      clearDriveToken();
    }
    if (!navigator.onLine) {
      throw new Error("Bạn đang ngoại tuyến — không thể kết nối Google Drive.");
    }
    if (!sdk) await init(window.FitSyncCallbacks || {});
    if (!sdk) throw new Error("Firebase chưa được cấu hình.");

    const provider = new sdk.authMod.GoogleAuthProvider();
    provider.addScope(DRIVE_SCOPE);
    const params = {};
    if (sdk.auth.currentUser && sdk.auth.currentUser.email) {
      params.login_hint = sdk.auth.currentUser.email;
    }
    if (opts.forceConsent) {
      params.prompt = "consent";
    }
    if (Object.keys(params).length) {
      provider.setCustomParameters(params);
    }
    const cred = sdk.auth.currentUser && typeof sdk.authMod.reauthenticateWithPopup === "function"
      ? await sdk.authMod.reauthenticateWithPopup(sdk.auth.currentUser, provider)
      : await sdk.authMod.signInWithPopup(sdk.auth, provider);
    const oauthCred = sdk.authMod.GoogleAuthProvider.credentialFromResult(cred);
    if (!oauthCred || !oauthCred.accessToken) {
      throw new Error("Không nhận được quyền truy cập Google Drive.");
    }
    setDriveToken(oauthCred.accessToken, cred.user && cred.user.uid);
    return driveAccessToken;
  }

  /**
   * Save daily nutrition log document: users/{uid}/daily_logs/{YYYY-MM-DD}
   */
  async function saveDailyLog(dateStr, logDoc) {
    if (!sdk || !status.user || !navigator.onLine) return false;
    try {
      const ref = sdk.fsMod.doc(sdk.db, "users", status.user.uid, "daily_logs", dateStr);
      await sdk.fsMod.setDoc(
        ref,
        {
          ...sanitizeForFirestore(logDoc),
          date: dateStr,
          ownerUid: status.user.uid,
          updatedAt: sdk.fsMod.serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      console.warn("FitSync saveDailyLog error:", err);
      return false;
    }
  }

  /**
   * Save user profile / nutrition_target / latest_inbody_summary on users/{uid}
   */
  async function saveUserNutritionDoc(patch) {
    if (!sdk || !status.user || !navigator.onLine) return false;
    try {
      const ref = sdk.fsMod.doc(sdk.db, "users", status.user.uid);
      await sdk.fsMod.setDoc(
        ref,
        {
          ...sanitizeForFirestore(patch),
          ownerUid: status.user.uid,
          updatedAt: sdk.fsMod.serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      console.warn("FitSync saveUserNutritionDoc error:", err);
      return false;
    }
  }

  /**
   * Atomic writeBatch when saving a new InBody scan (PRD §4.3):
   * - Writes users/{uid}/inbody_scans/{scanId}
   * - Updates profile, nutrition_target, latest_inbody_summary on users/{uid}
   */
  async function saveInBodyBatch({ scanId, scanDoc, profile, nutritionTarget, latestSummary }) {
    if (!sdk || !status.user || !navigator.onLine) return false;
    try {
      const uid = status.user.uid;
      const batch = sdk.fsMod.writeBatch(sdk.db);
      const scanRef = sdk.fsMod.doc(sdk.db, "users", uid, "inbody_scans", scanId);
      const userRef = sdk.fsMod.doc(sdk.db, "users", uid);

      batch.set(scanRef, {
        ...sanitizeForFirestore(scanDoc),
        ownerUid: uid,
        updatedAt: sdk.fsMod.serverTimestamp(),
      });
      batch.set(
        userRef,
        {
          ownerUid: uid,
          profile: sanitizeForFirestore(profile),
          nutrition_target: sanitizeForFirestore(nutritionTarget),
          latest_inbody_summary: sanitizeForFirestore(latestSummary),
          updatedAt: sdk.fsMod.serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      return true;
    } catch (err) {
      console.warn("FitSync saveInBodyBatch error:", err);
      return false;
    }
  }

  /**
   * Load cached global foods collection (localStorage TTL 24h + Firestore persistentLocalCache fallback).
   */
  async function loadFoodsCache(forceRefresh = false) {
    const seedFoods = (window.FitFoodsSeed && window.FitFoodsSeed.SEED_FOODS) || [];
    try {
      const cachedTs = Number(localStorage.getItem(FOODS_CACHE_TS_KEY) || 0);
      const cachedRaw = localStorage.getItem(FOODS_CACHE_KEY);
      if (!forceRefresh && cachedRaw && Date.now() - cachedTs < FOODS_CACHE_TTL_MS) {
        const parsed = JSON.parse(cachedRaw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}

    if (!sdk || !navigator.onLine) return seedFoods;
    try {
      const colRef = sdk.fsMod.collection(sdk.db, "foods");
      const snap = await sdk.fsMod.getDocs(colRef);
      const remoteFoods = [];
      snap.forEach((docSnap) => {
        remoteFoods.push({ id: docSnap.id, ...docSnap.data() });
      });
      if (remoteFoods.length > 0) {
        localStorage.setItem(FOODS_CACHE_KEY, JSON.stringify(remoteFoods));
        localStorage.setItem(FOODS_CACHE_TS_KEY, String(Date.now()));
        return remoteFoods;
      }
    } catch (err) {
      console.warn("FitSync loadFoodsCache fallback to seed:", err);
    }
    return seedFoods;
  }

  /**
   * Seed system foods into Firestore `foods` collection using a single writeBatch.
   */
  async function seedFoodsToFirestore(foods) {
    if (!sdk || !status.user || !navigator.onLine) {
      throw new Error("Cần đăng nhập Google và có mạng để seed foods lên Firestore.");
    }
    const list = Array.isArray(foods) && foods.length ? foods : (window.FitFoodsSeed?.SEED_FOODS || []);
    const batch = sdk.fsMod.writeBatch(sdk.db);
    list.forEach((f) => {
      const ref = sdk.fsMod.doc(sdk.db, "foods", f.id);
      batch.set(ref, sanitizeForFirestore({
        name: f.name,
        aliases: f.aliases || [],
        category: f.category,
        per_100g: f.per_100g,
        is_custom: Boolean(f.is_custom),
        created_by: f.created_by || "system",
      }), { merge: true });
    });
    await batch.commit();
    localStorage.setItem(FOODS_CACHE_KEY, JSON.stringify(list));
    localStorage.setItem(FOODS_CACHE_TS_KEY, String(Date.now()));
    return list.length;
  }

  /**
   * Save a user custom food to Firestore `foods/{foodId}`
   */
  async function saveCustomFood(food) {
    if (!sdk || !status.user || !navigator.onLine) return false;
    try {
      const ref = sdk.fsMod.doc(sdk.db, "foods", food.id);
      const existing = await sdk.fsMod.getDoc(ref);
      const payload = {
        ...sanitizeForFirestore(food),
        is_custom: true,
        created_by: status.user.uid,
        updatedAt: sdk.fsMod.serverTimestamp(),
      };
      if (!existing.exists()) {
        payload.createdAt = sdk.fsMod.serverTimestamp();
      }
      await sdk.fsMod.setDoc(ref, payload, { merge: true });
      return true;
    } catch (err) {
      console.warn("FitSync saveCustomFood error:", err);
      return false;
    }
  }

  async function signOutGoogle() {
    if (!sdk) return;
    if (unsubSnapshot) {
      unsubSnapshot();
      unsubSnapshot = null;
    }
    clearDriveToken();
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
    requestDriveToken,
    clearDriveToken,
    hasDriveToken: () => Boolean(getCachedDriveToken()),
    schedulePush,
    pushNow,
    pullNow,
    syncNow,
    saveDailyLog,
    saveUserNutritionDoc,
    saveInBodyBatch,
    saveWorkoutMonthForDate,
    migrateWorkoutMonths,
    loadShardedCollections,
    buildCompactStatePayload,
    groupWorkoutsByMonth,
    workoutMonthKey,
    loadFoodsCache,
    seedFoodsToFirestore,
    saveCustomFood,
    DRIVE_SCOPE,
    STATE_SCHEMA_VERSION,
  };
})();
