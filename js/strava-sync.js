// Fit Me — Strava 2-Way Auto-Sync (Push Structured Exercises / Runs -> Strava, Pull Runs <- Strava)
// Tokens stay strictly in device-local localStorage (never synced to Firestore or committed to Git).

(function (root) {
  const STORAGE_KEY = "fit_me_strava_auth_v1";
  const OAUTH_STATE = "fitme_strava_v1";
  const OAUTH_STATE_IOS_PWA = "fitme_strava_v1_ios_pwa";
  const TRANSFER_PREFIX = "fitme-strava-v1:";
  const REQUIRED_SCOPE = "read,activity:read_all,activity:write";
  const PULL_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes between automatic background pulls
  const STRUCTURED_SPORT_TYPES = new Set([
    "WeightTraining",
    "Workout",
    "HighIntensityIntervalTraining",
    "Crossfit",
  ]);
  const UPLOAD_POLL_INTERVAL_MS = 1200;
  const UPLOAD_POLL_MAX_ATTEMPTS = 18;
  const ACTIVITY_CHECK_TTL_MS = 45 * 1000;
  const activityCheckCache = new Map();
  const syncInFlightIds = new Set();

  function isVi() {
    return Boolean(root && root.FitI18n && root.FitI18n.isVi());
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getBuildConfig() {
    const cfg = (typeof window !== "undefined" && window.FIT_ME_STRAVA_CONFIG) || {};
    return {
      clientId: String(cfg.clientId || "").trim(),
      proxyUrl: String(cfg.proxyUrl || "").trim().replace(/\/+$/, ""),
    };
  }

  function loadAuth() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        accessToken: parsed.accessToken || "",
        refreshToken: parsed.refreshToken || "",
        expiresAt: Number(parsed.expiresAt) || 0,
        athlete: parsed.athlete || null,
        grantedScope: String(parsed.grantedScope || ""),
        autoSync: parsed.autoSync !== false, // auto-push Gym/Calis/Hybrid to Strava
        autoPullRuns: parsed.autoPullRuns !== false, // auto-pull Strava runs (Samsung Health / Watch) -> Fit Me
        skipOutdoorRunPush: parsed.skipOutdoorRunPush !== false, // avoid duplicate runs if Watch already syncs to Strava
        lastPullAt: Number(parsed.lastPullAt) || 0,
        lastAuthError: String(parsed.lastAuthError || ""),
        customClientId: parsed.customClientId || "",
        customClientSecret: parsed.customClientSecret || "",
        customProxyUrl: parsed.customProxyUrl || "",
      };
    } catch {
      return {
        accessToken: "",
        refreshToken: "",
        expiresAt: 0,
        athlete: null,
        grantedScope: "",
        autoSync: true,
        autoPullRuns: true,
        skipOutdoorRunPush: true,
        lastPullAt: 0,
        customClientId: "",
        customClientSecret: "",
        customProxyUrl: "",
      };
    }
  }

  function saveAuth(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  function getEffectiveConfig(auth = loadAuth()) {
    const build = getBuildConfig();
    const clientId = String(auth.customClientId || build.clientId || "").trim();
    const proxyUrl = String(auth.customProxyUrl || build.proxyUrl || "").trim().replace(/\/+$/, "");
    const clientSecret = String(auth.customClientSecret || "").trim();
    return {
      clientId,
      proxyUrl,
      clientSecret,
      hasBuildConfig: Boolean(build.clientId && build.proxyUrl),
      isConfigured: Boolean(clientId && (proxyUrl || clientSecret)),
    };
  }

  function hasReadScope(auth = loadAuth()) {
    const sc = String(auth.grantedScope || "");
    return sc.includes("activity:read_all") || sc.includes("activity:read");
  }

  function getStatus() {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const connected = Boolean(auth.refreshToken || auth.accessToken);
    return {
      connected,
      autoSync: Boolean(auth.autoSync),
      autoPullRuns: Boolean(auth.autoPullRuns),
      skipOutdoorRunPush: Boolean(auth.skipOutdoorRunPush),
      canPullActivities: connected && hasReadScope(auth),
      lastPullAt: auth.lastPullAt || 0,
      athlete: auth.athlete,
      expiresAt: auth.expiresAt,
      isConfigured: cfg.isConfigured,
      hasProxy: Boolean(cfg.proxyUrl),
      hasBuildConfig: cfg.hasBuildConfig,
    };
  }

  function isIos() {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isIosStandalone() {
    if (!isIos() || typeof window === "undefined") return false;
    return Boolean(
      window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
  }

  function buildTransferCode(authData) {
    if (!authData || (!authData.refreshToken && !authData.accessToken)) return "";
    const pack = {
      a: authData.accessToken || "",
      r: authData.refreshToken || "",
      e: Number(authData.expiresAt) || 0,
      s: authData.grantedScope || REQUIRED_SCOPE,
      u: authData.athlete || null,
    };
    try {
      const bytes = encodeURIComponent(JSON.stringify(pack)).replace(/%([0-9A-F]{2})/g, (_, h) =>
        String.fromCharCode(parseInt(h, 16))
      );
      return TRANSFER_PREFIX + btoa(bytes);
    } catch {
      return "";
    }
  }

  function parseTransferCode(rawInput) {
    const trimmed = String(rawInput || "").trim();
    if (!trimmed.startsWith(TRANSFER_PREFIX)) return null;
    try {
      const b64 = trimmed.slice(TRANSFER_PREFIX.length).trim();
      const bin = atob(b64);
      const jsonStr = decodeURIComponent(
        Array.prototype.map.call(bin, (c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
      );
      const pack = JSON.parse(jsonStr);
      if (!pack || (!pack.r && !pack.a)) return null;
      return {
        accessToken: String(pack.a || ""),
        refreshToken: String(pack.r || ""),
        expiresAt: Number(pack.e) || 0,
        grantedScope: String(pack.s || REQUIRED_SCOPE),
        athlete: pack.u || null,
      };
    } catch {
      return null;
    }
  }

  async function importTransferOrCallback(rawInput, onToast) {
    const text = String(rawInput || "").trim();
    if (!text) throw new Error(isVi() ? "Chưa có mã kết nối." : "Please paste a connection code or callback URL.");
    const parsed = parseTransferCode(text);
    if (parsed) {
      const prev = loadAuth();
      saveAuth({
        ...prev,
        ...parsed,
        lastAuthError: "",
        autoSync: true,
        autoPullRuns: prev.autoPullRuns !== false,
        skipOutdoorRunPush: prev.skipOutdoorRunPush !== false,
      });
      if (onToast) {
        onToast(
          isVi()
            ? `🟠 Đã kết nối Strava (${(parsed.athlete && parsed.athlete.name) || "OK"})!`
            : `🟠 Connected Strava (${(parsed.athlete && parsed.athlete.name) || "OK"})!`
        );
      }
      return true;
    }
    // Also accept raw Strava redirect URL containing ?code=...
    let code = "";
    let scope = REQUIRED_SCOPE;
    try {
      const u = new URL(text);
      code = u.searchParams.get("code") || "";
      scope = u.searchParams.get("scope") || REQUIRED_SCOPE;
    } catch {
      const m = text.match(/[?&]code=([^&\s]+)/);
      if (m) code = decodeURIComponent(m[1]);
    }
    if (!code) {
      throw new Error(
        isVi()
          ? "Mã không hợp lệ. Hãy sao chép mã từ Safari sau khi bấm Authorize trên Strava."
          : "Invalid code. Copy the transfer code from Safari after tapping Authorize on Strava."
      );
    }
    const data = await requestTokenEndpoint({ grant_type: "authorization_code", code });
    const prev = loadAuth();
    const ath = data.athlete
      ? {
          id: data.athlete.id,
          name: [data.athlete.firstname, data.athlete.lastname].filter(Boolean).join(" ") || data.athlete.username || "Athlete",
          username: data.athlete.username || "",
          avatar: data.athlete.profile_medium || data.athlete.profile || "",
        }
      : prev.athlete;
    saveAuth({
      ...prev,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || prev.refreshToken,
      expiresAt: Number(data.expires_at) || Math.floor(Date.now() / 1000) + 21000,
      athlete: ath,
      grantedScope: scope,
      lastAuthError: "",
      autoSync: true,
      autoPullRuns: prev.autoPullRuns !== false,
      skipOutdoorRunPush: prev.skipOutdoorRunPush !== false,
    });
    if (onToast) {
      onToast(
        isVi()
          ? `🟠 Đã kết nối Strava (${ath ? ath.name : "OK"})!`
          : `🟠 Connected Strava (${ath ? ath.name : "OK"})!`
      );
    }
    return true;
  }

  function showIosPwaHandoffOverlay(transferCode, athleteName) {
    if (typeof document === "undefined" || !transferCode) return;
    const old = document.getElementById("strava-ios-handoff");
    if (old) old.remove();
    const wrap = document.createElement("div");
    wrap.id = "strava-ios-handoff";
    wrap.className = "modal-root is-dialog";
    wrap.style.zIndex = "500";
    wrap.innerHTML = `
      <div class="modal-sheet dialog-compact">
        <div class="modal-header">
          <div class="flex-row" style="gap:8px;align-items:center">
            <span class="strava-badge-icon" aria-hidden="true">S</span>
            <h3 class="modal-title">${esc(isVi() ? "Đã xác thực Strava!" : "Strava Authorized!")}</h3>
          </div>
          <button type="button" class="icon-btn" id="ios-ho-close" aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="small" style="line-height:1.5">
            ${
              isVi()
                ? `Đã kết nối <strong>${esc(athleteName || "Strava")}</strong>. Vì iOS tách bộ nhớ giữa Safari và App ngoài màn hình chính, hãy làm 2 bước nhanh:`
                : `Connected <strong>${esc(athleteName || "Strava")}</strong>. Because iOS separates Safari and Home Screen PWA storage, finish in 2 quick taps:`
            }
          </div>
          <div class="card-flat small" style="line-height:1.5">
            <strong>1.</strong> ${isVi() ? "Bấm <strong>Sao chép mã kết nối</strong> bên dưới." : "Tap <strong>Copy Connection Code</strong> below."}<br/>
            <strong>2.</strong> ${isVi() ? "Bấm <strong>Xong (Done)</strong> để quay lại app Fit Me → bấm <strong>Dán mã từ Safari</strong>." : "Tap <strong>Done</strong> to return to the Fit Me Home Screen app → tap <strong>Paste from Safari</strong>."}
          </div>
          <button type="button" class="btn btn-strava btn-block" id="ios-ho-copy">📋 ${
            esc(isVi() ? "Sao chép mã kết nối" : "Copy Connection Code")
          }</button>
          <input type="text" readonly class="text-input small" id="ios-ho-code" value="${esc(transferCode)}" style="font-family:monospace;font-size:11px"/>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector("#ios-ho-close").onclick = () => wrap.remove();
    const copyBtn = wrap.querySelector("#ios-ho-copy");
    const inp = wrap.querySelector("#ios-ho-code");
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(transferCode);
      } catch {
        inp.focus();
        inp.select();
        try { document.execCommand("copy"); } catch {}
      }
      copyBtn.textContent = isVi() ? "✓ Đã sao chép! Bấm Xong để về app Fit Me" : "✓ Copied! Tap Done to return to Fit Me";
    };
  }

  function getRedirectUri() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  // Step 1: 1-Time OAuth Redirect (read, activity:read_all, activity:write -> long-lived refresh_token)
  function startOAuth(opts = {}) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    if (!cfg.clientId) {
      throw new Error(
        isVi()
          ? "Chưa cấu hình Strava Client ID."
          : "Strava Client ID is not configured yet."
      );
    }
    if (!cfg.proxyUrl && !cfg.clientSecret) {
      throw new Error(
        isVi()
          ? "Cần Proxy URL (Cloudflare Worker) hoặc Client Secret để trao đổi token."
          : "Configure either a Strava Proxy URL or local Client Secret first."
      );
    }
    saveAuth({ ...auth, lastAuthError: "" });
    const stateVal = isIosStandalone() ? OAUTH_STATE_IOS_PWA : OAUTH_STATE;
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: getRedirectUri(),
      response_type: "code",
      approval_prompt: opts.forcePrompt ? "force" : "auto",
      scope: REQUIRED_SCOPE,
      state: stateVal,
    });
    const oauthUrl = `https://www.strava.com/oauth/authorize?${params.toString()}`;
    if (isIosStandalone()) {
      // Open in SFSafariViewController overlay cleanly on iOS Home Screen PWA
      const win = window.open(oauthUrl, "_blank");
      if (!win) window.location.href = oauthUrl;
      return;
    }
    window.location.href = oauthUrl;
  }

  async function requestTokenEndpoint(payload) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    if (cfg.proxyUrl) {
      const resp = await fetch(`${cfg.proxyUrl}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, client_id: cfg.clientId }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.access_token) {
        throw new Error(data.error || data.message || `Strava token error (${resp.status})`);
      }
      return data;
    }

    if (!cfg.clientId || !cfg.clientSecret) {
      throw new Error(
        isVi()
          ? "Thiếu cấu hình Strava Proxy URL hoặc Client Secret."
          : "Missing Strava Proxy URL or Client Secret."
      );
    }
    const resp = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        ...payload,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.access_token) {
      throw new Error(data.message || data.error || `Strava OAuth error (${resp.status})`);
    }
    return data;
  }

  // Step 2: Handle OAuth callback once on page load -> store access_token + long-lived refresh_token
  async function handleOAuthCallback(onToast) {
    const params = new URLSearchParams(window.location.search);
    const stateParam = params.get("state");
    if (stateParam !== OAUTH_STATE && stateParam !== OAUTH_STATE_IOS_PWA) return false;

    const fromIosPwa = stateParam === OAUTH_STATE_IOS_PWA;
    const code = params.get("code");
    const errParam = params.get("error");
    const scopeParam = params.get("scope") || REQUIRED_SCOPE;

    // Clean OAuth params from URL immediately so reloads never re-trigger exchange
    try {
      const cleanUrl = `${window.location.origin}${window.location.pathname}${window.location.hash || ""}`;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch {}

    if (errParam) {
      if (onToast) onToast(isVi() ? "Đã hủy kết nối Strava." : "Strava authorization canceled.");
      return false;
    }
    if (!code) return false;

    try {
      const data = await requestTokenEndpoint({
        grant_type: "authorization_code",
        code,
      });
      const prev = loadAuth();
      const ath = data.athlete
        ? {
            id: data.athlete.id,
            name: [data.athlete.firstname, data.athlete.lastname].filter(Boolean).join(" ") || data.athlete.username || "Athlete",
            username: data.athlete.username || "",
            avatar: data.athlete.profile_medium || data.athlete.profile || "",
          }
        : prev.athlete;
      const saved = {
        ...prev,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || prev.refreshToken,
        expiresAt: Number(data.expires_at) || Math.floor(Date.now() / 1000) + 21000,
        athlete: ath,
        grantedScope: scopeParam,
        lastAuthError: "",
        autoSync: true,
        autoPullRuns: prev.autoPullRuns !== false,
        skipOutdoorRunPush: prev.skipOutdoorRunPush !== false,
      };
      saveAuth(saved);
      if (fromIosPwa && !isIosStandalone()) {
        showIosPwaHandoffOverlay(buildTransferCode(saved), ath && ath.name);
      }
      if (onToast) {
        onToast(
          isVi()
            ? `🟠 Đã kết nối Strava 2 chiều (${ath ? ath.name : "OK"})!`
            : `🟠 Connected 2-Way Strava Sync (${ath ? ath.name : "OK"})!`
        );
      }
      return true;
    } catch (err) {
      const prev = loadAuth();
      saveAuth({ ...prev, lastAuthError: err && err.message ? err.message : "OAuth failed" });
      if (onToast) {
        onToast(
          isVi()
            ? `Lỗi kết nối Strava: ${err.message}`
            : `Strava connection failed: ${err.message}`
        );
      }
      return false;
    }
  }

  // Step 3: Silent automatic token refresh (never prompts the user again!)
  async function ensureValidAccessToken() {
    const auth = loadAuth();
    if (!auth.accessToken && !auth.refreshToken) {
      throw new Error(isVi() ? "Chưa kết nối Strava" : "Strava is not connected");
    }
    const nowSec = Math.floor(Date.now() / 1000);
    // Refresh silently if expired or expiring within 5 minutes
    if (auth.accessToken && auth.expiresAt > nowSec + 300) {
      return auth.accessToken;
    }
    if (!auth.refreshToken) {
      throw new Error(isVi() ? "Phiên Strava hết hạn, vui lòng kết nối lại." : "Strava session expired; please reconnect.");
    }
    const data = await requestTokenEndpoint({
      grant_type: "refresh_token",
      refresh_token: auth.refreshToken,
    });
    const updated = {
      ...auth,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || auth.refreshToken,
      expiresAt: Number(data.expires_at) || nowSec + 21000,
    };
    saveAuth(updated);
    return updated.accessToken;
  }

  function formatLocalIsoForStrava(dateInput) {
    const dt = new Date(dateInput || Date.now());
    if (isNaN(dt.getTime())) return new Date().toISOString();
    const pad = (n) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}Z`;
  }

  function formatSecsFallback(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return m > 0 ? `${m}m${rem ? ` ${rem}s` : ""}` : `${s}s`;
  }

  function getStorageHelper() {
    const s = root && root.FitStorage;
    return {
      formatSecs: (v) => (s && typeof s.formatSecs === "function" ? s.formatSecs(v) : formatSecsFallback(v)),
      fromKg: (v, unit) => (s && typeof s.fromKg === "function" ? s.fromKg(v, unit) : Math.round((Number(v) || 0) * 10) / 10),
      formatWeight: (v, unit, dec) =>
        s && typeof s.formatWeight === "function"
          ? s.formatWeight(v, unit, dec)
          : `${Math.round(Number(v) || 0)} ${unit || "kg"}`,
      uid: (prefix) => (s && typeof s.uid === "function" ? s.uid(prefix) : `${prefix || "id"}_${Date.now()}`),
    };
  }

  // Analyze workout entries once for both /activities (Run/Walk/fallback) and /uploads (JSON Strength Training)
  function analyzeWorkoutForStrava(workout, ctx) {
    const Storage = getStorageHelper();
    const ExerciseMap = (root && root.FitStravaExerciseMap) || null;
    const state = ctx && typeof ctx.getState === "function" ? ctx.getState() : { settings: { unit: "kg" } };
    const unit = (state.settings && state.settings.unit) || "kg";
    const getEx = (id) => (ctx && typeof ctx.getExerciseById === "function" ? ctx.getExerciseById(id) : null);

    let runSec = 0;
    let walkSec = 0;
    let ellipticalSec = 0;
    let indoorBikeSec = 0;
    let cardioMeters = 0;
    let hasTreadmill = false;
    let strengthSets = 0;
    let calisSets = 0;
    let gymSets = 0;
    const musclesHit = new Set();
    const lines = [];
    const rawStructuredSets = [];
    const mappedExerciseIds = new Set();
    const unmappedExercises = [];

    (workout.entries || []).forEach((en) => {
      const ex = getEx(en.exerciseId);
      const exId = (ex && ex.id) || en.exerciseId || "";
      const exName = (ex && ex.name) || en.exerciseId || "Exercise";
      const done = (en.sets || []).filter((s) => s.completed !== false && s.tag !== "W");
      if (!done.length) return;

      const exBlob = `${exId} ${exName}`;
      const isElliptical = Boolean(/elliptical/i.test(exBlob));
      const isIndoorBike = Boolean(/stationary[-_\s]*bike|indoor[-_\s]*cycling/i.test(exBlob));
      const isWalkOnly = Boolean(
        /\bwalk\b|incline[-_\s]*treadmill[-_\s]*walk|brisk[-_\s]*walk/i.test(exBlob) &&
          !/\brun\b|sprint|jog|tempo|interval/i.test(exBlob)
      );
      const isRun = Boolean(
        !isWalkOnly &&
          !isElliptical &&
          !isIndoorBike &&
          ((ex && (ex.category === "cardio" || /treadmill|run|sprint|jog|strides|hill/i.test(exBlob))) ||
            done.some((s) => Number(s.speedKph) > 0 || Number(s.distanceKm) > 0))
      );
      const isTread = Boolean(/treadmill/i.test(exBlob));
      if (isTread) hasTreadmill = true;
      const isCalis = Boolean(ex && ex.category === "calisthenics" && !isRun && !isWalkOnly && !isElliptical && !isIndoorBike);

      if (ex && Array.isArray(ex.muscles)) {
        ex.muscles.forEach((m) => {
          if (m && m !== "Cardio") musclesHit.add(m);
        });
      } else if (ex) {
        if (ex.focusArea && ex.focusArea !== "Full Body" && ex.focusArea !== "Cardio") {
          musclesHit.add(ex.focusArea);
        }
        if (Array.isArray(ex.secondaryMuscles)) {
          ex.secondaryMuscles.forEach((m) => {
            if (m && m !== "Cardio") musclesHit.add(m);
          });
        }
      }

      let entryMappedCount = 0;
      const chips = done.map((s) => {
        const rpe = s.rpe ? ` @RPE${s.rpe}` : "";
        let chipText = "";
        let exactKm = 0;
        if ((isRun || isWalkOnly || isElliptical || isIndoorBike) && (Number(s.durationSec) > 0 || Number(s.distanceKm) > 0)) {
          const sec = Number(s.durationSec) || 0;
          const spd = Number(s.speedKph) || 0;
          exactKm = Number(s.distanceKm) > 0 ? Number(s.distanceKm) : spd > 0 && sec > 0 ? (spd * sec) / 3600 : 0;
          if (isElliptical) ellipticalSec += sec;
          else if (isIndoorBike) indoorBikeSec += sec;
          else if (isWalkOnly) walkSec += sec;
          else runSec += sec;
          if (exactKm > 0) cardioMeters += exactKm * 1000;
          const kmTxt = exactKm > 0 ? `${exactKm.toFixed(2)}km` : Storage.formatSecs(sec);
          chipText = exactKm > 0
            ? `${kmTxt} (${Storage.formatSecs(sec)}${spd > 0 ? ` @ ${spd}kph` : ""})${rpe}`
            : `${Storage.formatSecs(sec)}${rpe}`;
        } else {
          strengthSets += 1;
          if (isCalis) calisSets += 1;
          else gymSets += 1;
          if (s.durationSec != null && !s.reps) {
            chipText = `${Storage.formatSecs(s.durationSec)}${rpe}`;
          } else {
            const wt = isCalis
              ? Math.abs(Number(s.weight) || 0) < 0.05
                ? "BW"
                : `BW${Number(s.weight) > 0 ? "+" : ""}${Storage.fromKg(s.weight, unit)}${unit}`
              : Number(s.weight) > 0
                ? `${Storage.fromKg(s.weight, unit)}${unit}`
                : "BW";
            chipText = `${wt}×${s.reps || 0}${rpe}`;
          }
        }

        // Build Strava structured JSON set object (official Strava JSON v1.0 spec)
        if (ExerciseMap && typeof ExerciseMap.resolveExerciseType === "function") {
          const stravaType = ExerciseMap.resolveExerciseType(ex || exId, s);
          if (stravaType) {
            const setObj = { exercise_type: stravaType };
            const reps = Math.round(Number(s.reps) || 0);
            const dur = Math.round(Number(s.durationSec) || 0);
            const wtKg = Math.round((Number(s.weight) || 0) * 100) / 100;

            if (reps > 0) {
              setObj.repetitions = reps;
            }
            if (dur > 0 && (reps <= 0 || isRun || isWalkOnly || (ex && ex.countType === "timer"))) {
              setObj.duration = dur;
            }
            if (wtKg > 0) {
              setObj.weight = wtKg;
            }
            if (exactKm > 0) {
              setObj.distance = Math.round(exactKm * 1000 * 10) / 10;
            }
            if (setObj.repetitions > 0 || setObj.duration > 0 || setObj.distance > 0) {
              rawStructuredSets.push(setObj);
              entryMappedCount += 1;
              mappedExerciseIds.add(exId || exName);
            }
          }
        }

        return chipText;
      });

      const lineText = `• ${exName}: ${chips.join(", ")}`;
      lines.push(lineText);

      if (ExerciseMap && entryMappedCount === 0) {
        unmappedExercises.push({
          id: exId,
          name: exName,
          summary: chips.join(", "),
          line: lineText,
        });
      }
    });

    const totalCardioSec = runSec + walkSec + ellipticalSec + indoorBikeSec;
    const elapsedSec = Math.max(60, Math.round(Number(workout.durationSec) || totalCardioSec || 60));
    const isPureElliptical = ellipticalSec > 0 && runSec === 0 && walkSec === 0 && indoorBikeSec === 0 && strengthSets === 0;
    const isPureIndoorBike = indoorBikeSec > 0 && runSec === 0 && walkSec === 0 && ellipticalSec === 0 && strengthSets === 0;
    const isPureWalk = walkSec > 0 && runSec === 0 && ellipticalSec === 0 && indoorBikeSec === 0 && strengthSets === 0;
    const isPureRun = runSec > 0 && strengthSets === 0 && ellipticalSec === 0 && indoorBikeSec === 0;
    // Hybrid sessions dominated by running (e.g. Threshold Tempo & Core: >=50% time or >=2km running)
    // classify as Run so Strava counts distance toward running mileage & shoe wear!
    const isRunDominantHybrid = runSec > 0 && strengthSets > 0 && (runSec >= elapsedSec * 0.5 || cardioMeters >= 2000);
    const isPureCalis = strengthSets > 0 && calisSets > 0 && gymSets === 0 && totalCardioSec === 0;

    const sportType = isPureElliptical
      ? "Elliptical"
      : isPureIndoorBike
        ? "VirtualRide"
        : isPureWalk
          ? "Walk"
          : isPureRun || isRunDominantHybrid
            ? "Run"
            : isPureCalis
              ? "Workout"
              : "WeightTraining";

    const headerParts = [];
    if (cardioMeters > 50) {
      headerParts.push(`${isPureWalk ? "🚶" : "🏃"} ${(cardioMeters / 1000).toFixed(2)} km`);
    }
    const displaySets = Number(workout.totalSets) || strengthSets || rawStructuredSets.length;
    if (displaySets > 0 && !isPureRun && !isPureWalk) {
      headerParts.push(`💪 ${displaySets} sets`);
    }
    if (Number(workout.totalVolume) > 0) {
      headerParts.push(`${Storage.formatWeight(workout.totalVolume, unit, 0)} volume`);
    }

    // Start timestamp = finishedDate - durationSec
    const parsedEnd = new Date(workout.date || Date.now()).getTime();
    const endMs = isNaN(parsedEnd) ? Date.now() : parsedEnd;
    const startMs = endMs - elapsedSec * 1000;
    const startDate = new Date(startMs);

    return {
      sportType,
      elapsedSec,
      startMs,
      startDate,
      cardioMeters,
      hasTreadmill,
      isPureElliptical,
      isPureIndoorBike,
      isPureWalk,
      isPureRun,
      headerParts,
      musclesHit,
      lines,
      rawStructuredSets,
      mappedExerciseCount: mappedExerciseIds.size,
      unmappedExercises,
    };
  }

  // Smart conflict-free payload builder for POST /api/v3/activities (Runs, Walks, or log-only fallback)
  function buildStravaActivityPayload(workout, ctx) {
    const info = analyzeWorkoutForStrava(workout, ctx);

    const descriptionBlocks = [];
    if (info.headerParts.length) descriptionBlocks.push(info.headerParts.join(" • "));
    if (info.musclesHit.size > 0 && !info.isPureRun && !info.isPureWalk) {
      descriptionBlocks.push(`🎯 Muscles: ${[...info.musclesHit].slice(0, 6).join(", ")}`);
    }
    if (info.lines.length) descriptionBlocks.push(info.lines.join("\n"));
    descriptionBlocks.push("Logged with Fit Me");

    const payload = {
      name: workout.sessionName || "Fit Me Workout",
      sport_type: info.sportType,
      start_date_local: formatLocalIsoForStrava(info.startDate),
      elapsed_time: info.elapsedSec,
      description: descriptionBlocks.join("\n\n"),
    };
    if (info.cardioMeters > 50) {
      payload.distance = Math.round(info.cardioMeters);
    }
    if ((info.hasTreadmill && (info.isPureRun || info.isPureWalk)) || info.isPureElliptical || info.isPureIndoorBike) {
      payload.trainer = 1;
    }
    return payload;
  }

  // Structured Strava Strength Training JSON builder for POST /api/v3/uploads (data_type=json, version=1.0)
  function buildStravaStrengthUpload(workout, ctx) {
    const info = analyzeWorkoutForStrava(workout, ctx);
    const fallbackPayload = buildStravaActivityPayload(workout, ctx);
    const eligible = STRUCTURED_SPORT_TYPES.has(info.sportType) && info.rawStructuredSets.length > 0;

    // Distribute set start_time monotonically inside [startMs, startMs + elapsedSec * 1000)
    const setCount = info.rawStructuredSets.length;
    let estimatedActiveSec = 0;
    const setsWithTimes = info.rawStructuredSets.map((s, idx) => {
      const offsetSec = setCount > 1 ? Math.floor((idx * Math.max(0, info.elapsedSec - 10)) / setCount) : 0;
      const setStartIso = new Date(info.startMs + offsetSec * 1000).toISOString();
      estimatedActiveSec += s.duration > 0 ? s.duration : 35;
      return {
        ...s,
        start_time: setStartIso,
      };
    });

    const activeTimeSec = Math.max(
      Math.min(30, info.elapsedSec),
      Math.min(info.elapsedSec, Math.round(estimatedActiveSec))
    );
    const utcOffsetSec = -info.startDate.getTimezoneOffset() * 60;

    const jsonDoc = {
      version: "1.0",
      start_time: info.startDate.toISOString(),
      utc_offset: utcOffsetSec,
      elapsed_time: info.elapsedSec,
      active_time: activeTimeSec,
      creator: { name: "Fit Me" },
      sets: setsWithTimes,
    };

    // Concise description: summary + muscles + any exercises unsupported by Strava's official enum catalog
    const descBlocks = [];
    if (info.headerParts.length) descBlocks.push(info.headerParts.join(" • "));
    if (info.musclesHit.size > 0) {
      descBlocks.push(`🎯 Muscles: ${[...info.musclesHit].slice(0, 6).join(", ")}`);
    }
    if (info.unmappedExercises.length > 0) {
      descBlocks.push(
        `📝 Other exercises (not in Strava API catalog):\n${info.unmappedExercises.map((u) => u.line).join("\n")}`
      );
    }
    descBlocks.push("Logged with Fit Me");

    const safeId = String(workout.id || info.startMs).replace(/[^a-zA-Z0-9_-]/g, "_");
    return {
      eligible,
      sportType: info.sportType,
      name: workout.sessionName || "Fit Me Workout",
      description: descBlocks.join("\n\n"),
      trainer: 1,
      externalId: `fitme_${safeId}.json`,
      jsonDoc,
      mappedExerciseCount: info.mappedExerciseCount,
      unmappedExercises: info.unmappedExercises,
      fallbackPayload,
    };
  }

  function delayMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function extractDuplicateActivityId(errText) {
    const m = String(errText || "").match(/duplicate of activity\s+(\d+)/i);
    return m ? m[1] : "";
  }

  async function postStravaStrengthUpload(accessToken, uploadSpec) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const endpoint = cfg.proxyUrl ? `${cfg.proxyUrl}/uploads` : "https://www.strava.com/api/v3/uploads";

    const form = new FormData();
    form.append("data_type", "json");
    form.append("sport_type", uploadSpec.sportType);
    form.append("name", uploadSpec.name);
    form.append("description", uploadSpec.description);
    form.append("trainer", String(uploadSpec.trainer != null ? uploadSpec.trainer : 1));
    form.append("external_id", uploadSpec.externalId);
    const fileBlob = new Blob([JSON.stringify(uploadSpec.jsonDoc)], { type: "application/json" });
    form.append("file", fileBlob, uploadSpec.externalId);

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 404 && cfg.proxyUrl && /unknown endpoint/i.test(String(data.error || ""))) {
      const err = new Error("Proxy missing /uploads route");
      err.code = "PROXY_NO_UPLOADS";
      throw err;
    }
    if (data.error) {
      const dupId = extractDuplicateActivityId(data.error);
      if (dupId) return { id_str: String(data.id_str || data.id || ""), activity_id: dupId, duplicate: true };
      throw new Error(data.error);
    }
    if (!resp.ok || (!data.id && !data.id_str && !data.activity_id)) {
      throw new Error(data.message || data.error || `Strava file upload error (${resp.status})`);
    }
    return data;
  }

  async function pollStravaUploadStatus(accessToken, uploadId, opts = {}) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const endpoint = cfg.proxyUrl
      ? `${cfg.proxyUrl}/uploads/${encodeURIComponent(String(uploadId))}`
      : `https://www.strava.com/api/v3/uploads/${encodeURIComponent(String(uploadId))}`;
    const maxAttempts = Number(opts.maxAttempts) || UPLOAD_POLL_MAX_ATTEMPTS;
    const intervalMs = Number(opts.intervalMs) || UPLOAD_POLL_INTERVAL_MS;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) await delayMs(intervalMs);
      const resp = await fetch(endpoint, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok && resp.status !== 400) {
        throw new Error(data.message || data.error || `Strava upload poll error (${resp.status})`);
      }
      if (data.activity_id) {
        return { ready: true, activityId: String(data.activity_id), status: data.status || "" };
      }
      if (data.error) {
        const dupId = extractDuplicateActivityId(data.error);
        if (dupId) {
          return { ready: true, activityId: dupId, duplicate: true, status: data.status || "" };
        }
        throw new Error(data.error);
      }
      if (/deleted/i.test(String(data.status || ""))) {
        throw new Error(data.status);
      }
    }
    return { ready: false, pending: true, uploadId: String(uploadId) };
  }

  async function postStravaActivity(accessToken, payload) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const endpoint = cfg.proxyUrl ? `${cfg.proxyUrl}/activities` : "https://www.strava.com/api/v3/activities";
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.id) {
      throw new Error(data.message || data.error || `Strava upload error (${resp.status})`);
    }
    return data;
  }

  async function fetchStravaActivities(accessToken, afterEpochSec, perPage = 30, beforeEpochSec = null) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const qs = new URLSearchParams({
      after: String(Math.max(0, Math.floor(afterEpochSec))),
      per_page: String(perPage),
    });
    if (beforeEpochSec != null && Number.isFinite(Number(beforeEpochSec))) {
      qs.set("before", String(Math.max(0, Math.floor(beforeEpochSec))));
    }
    const endpoint = cfg.proxyUrl
      ? `${cfg.proxyUrl}/activities?${qs.toString()}`
      : `https://www.strava.com/api/v3/athlete/activities?${qs.toString()}`;
    const resp = await fetch(endpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !Array.isArray(data)) {
      const msg = (data && (data.message || data.error)) || `Strava fetch error (${resp.status})`;
      const err = new Error(msg);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  async function fetchStravaActivityById(accessToken, activityId) {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const safeId = encodeURIComponent(String(activityId || "").trim());
    if (!safeId) return { status: "deleted" };
    const endpoint = cfg.proxyUrl
      ? `${cfg.proxyUrl}/activities/${safeId}`
      : `https://www.strava.com/api/v3/activities/${safeId}`;
    const resp = await fetch(endpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data && data.id) {
      return { status: "exists", activity: data };
    }
    if (resp.status === 404) {
      if (cfg.proxyUrl && /unknown endpoint/i.test(String(data.error || ""))) {
        return { status: "proxy_unsupported" };
      }
      return { status: "deleted" };
    }
    if (resp.status === 401 || resp.status === 403) {
      return { status: "needs_reauth", error: data.message || data.error || "Permission denied" };
    }
    return { status: "unknown", error: data.message || data.error || `HTTP ${resp.status}` };
  }

  // Anti-duplicate window check: see if Strava already has an activity at the same start_time (±2m) & similar duration
  async function findExistingStravaActivityForWorkout(accessToken, startMs, elapsedSec) {
    const auth = loadAuth();
    if (!hasReadScope(auth)) return null;
    try {
      const startSec = Math.floor(startMs / 1000);
      const list = await fetchStravaActivities(accessToken, startSec - 180, 10, startSec + 180);
      const match = (list || []).find((act) => {
        if (!act || !act.id) return false;
        const actStartMs = new Date(act.start_date || act.start_date_local || 0).getTime();
        if (isNaN(actStartMs)) return false;
        const timeDiffSec = Math.abs(actStartMs - startMs) / 1000;
        const actDur = Number(act.elapsed_time) || Number(act.moving_time) || 0;
        const durDiffSec = Math.abs(actDur - elapsedSec);
        return timeDiffSec <= 120 && durDiffSec <= Math.max(180, elapsedSec * 0.25);
      });
      return match || null;
    } catch {
      return null;
    }
  }

  function clearStaleStravaLink(workout, ctx) {
    if (!workout) return;
    workout.stravaActivityId = "";
    workout.stravaUrl = "";
    workout.stravaSyncedAt = "";
    workout.stravaStructured = false;
    workout.stravaSetCount = 0;
    workout.stravaUnmappedExercises = [];
    workout.stravaUploadId = "";
    workout.stravaPending = false;
    workout.stravaSyncError = "";
    if (ctx && typeof ctx.save === "function") ctx.save();
    if (
      root &&
      root.FitFirebaseSync &&
      typeof root.FitFirebaseSync.saveWorkoutMonthForDate === "function" &&
      ctx &&
      typeof ctx.getState === "function"
    ) {
      root.FitFirebaseSync.saveWorkoutMonthForDate(workout.date, ctx.getState().workoutHistory || []);
    }
  }

  // Verify on Strava whether a synced workout's activity still exists; clears stale link if user deleted it on Strava
  async function checkWorkoutStravaStatus(workout, ctx, opts = {}) {
    if (!workout || !workout.stravaActivityId) {
      return { state: "not_synced" };
    }
    if (workout.source === "strava") {
      return { state: "pulled", activityId: String(workout.stravaActivityId) };
    }
    const status = getStatus();
    if (!status.connected) {
      return { state: "not_connected", activityId: String(workout.stravaActivityId) };
    }
    if (!hasReadScope()) {
      return { state: "exists_unverified", reason: "no_read_scope", activityId: String(workout.stravaActivityId) };
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { state: "offline", activityId: String(workout.stravaActivityId) };
    }

    const cacheKey = `${workout.id || ""}:${workout.stravaActivityId}`;
    const cached = !opts.force ? activityCheckCache.get(cacheKey) : null;
    if (cached && Date.now() - cached.at < ACTIVITY_CHECK_TTL_MS) {
      return cached.result;
    }

    try {
      const token = await ensureValidAccessToken();
      const res = await fetchStravaActivityById(token, workout.stravaActivityId);
      let out;
      if (res.status === "deleted") {
        // Also double-check the ±2m start window in case ID changed
        const info = analyzeWorkoutForStrava(workout, ctx);
        const dup = await findExistingStravaActivityForWorkout(token, info.startMs, info.elapsedSec);
        if (dup && dup.id) {
          workout.stravaActivityId = String(dup.id);
          workout.stravaUrl = `https://www.strava.com/activities/${dup.id}`;
          if (ctx && typeof ctx.save === "function") ctx.save();
          out = { state: "exists", activityId: String(dup.id), structured: Boolean(workout.stravaStructured) };
        } else {
          clearStaleStravaLink(workout, ctx);
          out = { state: "deleted_on_strava", cleared: true };
        }
      } else if (res.status === "exists") {
        out = {
          state: "exists",
          activityId: String(workout.stravaActivityId),
          structured: Boolean(workout.stravaStructured),
        };
      } else if (res.status === "proxy_unsupported") {
        // Fallback: check via GET /activities?after=...&before=... (already supported by older worker!)
        const info = analyzeWorkoutForStrava(workout, ctx);
        const existing = await findExistingStravaActivityForWorkout(token, info.startMs, info.elapsedSec);
        if (existing && existing.id) {
          out = {
            state: "exists",
            activityId: String(existing.id),
            structured: Boolean(workout.stravaStructured),
          };
        } else {
          // If the ±2m list query succeeded cleanly and found nothing, the activity is deleted on Strava!
          const startSec = Math.floor(info.startMs / 1000);
          try {
            const verifyList = await fetchStravaActivities(token, startSec - 180, 10, startSec + 180);
            if (Array.isArray(verifyList) && verifyList.length === 0) {
              clearStaleStravaLink(workout, ctx);
              out = { state: "deleted_on_strava", cleared: true };
            } else {
              out = { state: "proxy_unsupported", activityId: String(workout.stravaActivityId) };
            }
          } catch {
            out = { state: "proxy_unsupported", activityId: String(workout.stravaActivityId) };
          }
        }
      } else {
        out = { state: res.status || "unknown", error: res.error || "", activityId: String(workout.stravaActivityId) };
      }
      activityCheckCache.set(cacheKey, { at: Date.now(), result: out });
      return out;
    } catch (err) {
      return { state: "unknown", error: err && err.message ? err.message : "Check failed", activityId: String(workout.stravaActivityId) };
    }
  }

  function canResyncStructured(workout, ctx) {
    if (!workout || workout.isDemo || workout.source === "strava") return false;
    if (!workout.stravaActivityId || workout.stravaStructured) return false;
    const spec = buildStravaStrengthUpload(workout, ctx);
    return Boolean(spec && spec.eligible && spec.jsonDoc && spec.jsonDoc.sets && spec.jsonDoc.sets.length > 0);
  }

  function finalizeSyncedWorkout(workout, activityId, meta, ctx) {
    workout.stravaActivityId = String(activityId);
    workout.stravaUrl = `https://www.strava.com/activities/${activityId}`;
    workout.stravaSyncedAt = new Date().toISOString();
    workout.stravaStructured = Boolean(meta && meta.structured);
    workout.stravaSetCount = Number(meta && meta.setCount) || 0;
    workout.stravaUnmappedExercises = Array.isArray(meta && meta.unmappedNames) ? meta.unmappedNames : [];
    workout.stravaUploadId = "";
    workout.stravaPending = false;
    workout.stravaSyncError = "";
    if (ctx && typeof ctx.save === "function") ctx.save();
    if (
      root &&
      root.FitFirebaseSync &&
      typeof root.FitFirebaseSync.saveWorkoutMonthForDate === "function" &&
      ctx &&
      typeof ctx.getState === "function"
    ) {
      root.FitFirebaseSync.saveWorkoutMonthForDate(workout.date, ctx.getState().workoutHistory || []);
    }
  }

  async function syncWorkoutToStrava(workout, ctx, opts = {}) {
    if (!workout) return { ok: false, error: "Missing workout" };
    if (workout.source === "strava") {
      return {
        ok: true,
        alreadySynced: true,
        activityId: workout.stravaActivityId || "",
        url: workout.stravaUrl || (workout.stravaActivityId ? `https://www.strava.com/activities/${workout.stravaActivityId}` : ""),
      };
    }
    if (workout.stravaActivityId && !opts.forceResync) {
      return {
        ok: true,
        alreadySynced: true,
        activityId: workout.stravaActivityId || "",
        url: workout.stravaUrl || `https://www.strava.com/activities/${workout.stravaActivityId}`,
        structured: Boolean(workout.stravaStructured),
        setCount: Number(workout.stravaSetCount) || 0,
        unmappedExercises: workout.stravaUnmappedExercises || [],
      };
    }

    const auth = loadAuth();
    const status = getStatus();
    if (!status.connected) {
      return { ok: false, notConnected: true, error: "Strava not connected" };
    }

    // Conflict prevention: never push GPX-imported runs back, and respect Skip Outdoor Runs setting
    if (!opts.manual && !opts.forceResync && workout.source === "gpx") {
      return { ok: false, skipped: true, reason: "gpx" };
    }
    if (!opts.manual && !opts.forceResync && workout.source === "outdoor-run" && auth.skipOutdoorRunPush) {
      return { ok: false, skipped: true, reason: "outdoor_run_skipped" };
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      workout.stravaPending = true;
      workout.stravaSyncError = "";
      if (ctx && typeof ctx.save === "function") ctx.save();
      return { ok: false, queuedOffline: true };
    }

    const lockKey = String(workout.id || workout.date || "wo");
    if (syncInFlightIds.has(lockKey)) {
      return { ok: false, busy: true, error: "Sync already in progress" };
    }
    syncInFlightIds.add(lockKey);

    try {
      const token = await ensureValidAccessToken();

      // Anti-duplicate Layer 1: When re-syncing a previously synced workout, verify the old activity is deleted on Strava FIRST!
      if (opts.forceResync && workout.stravaActivityId) {
        const check = await checkWorkoutStravaStatus(workout, ctx, { force: true });
        if (check.state === "exists") {
          return {
            ok: false,
            mustDeleteOnStravaFirst: true,
            existingActivityId: check.activityId || workout.stravaActivityId,
            existingUrl: `https://www.strava.com/activities/${check.activityId || workout.stravaActivityId}`,
            error: isVi()
              ? "Activity cũ vẫn còn trên Strava — hãy xóa trên Strava trước để không bị trùng."
              : "This workout still exists on Strava — delete it on Strava first to prevent duplicates.",
          };
        }
        if (check.state !== "deleted_on_strava") {
          if (!opts.userConfirmedDeleted) {
            return {
              ok: false,
              needsManualDeleteConfirm: true,
              existingActivityId: workout.stravaActivityId,
              existingUrl: workout.stravaUrl || `https://www.strava.com/activities/${workout.stravaActivityId}`,
              error: isVi()
                ? "Không kiểm tra tự động được — hãy xác nhận bạn đã xóa activity cũ trên Strava."
                : "Could not auto-verify — please confirm you deleted the old activity on Strava.",
            };
          }
          clearStaleStravaLink(workout, ctx);
        }
      }

      // Resume polling an already-submitted upload instead of duplicating
      if (workout.stravaUploadId) {
        const polled = await pollStravaUploadStatus(token, workout.stravaUploadId);
        if (polled.ready && polled.activityId) {
          finalizeSyncedWorkout(
            workout,
            polled.activityId,
            {
              structured: true,
              setCount: workout.stravaSetCount || 0,
              unmappedNames: workout.stravaUnmappedExercises || [],
            },
            ctx
          );
          if (!opts.silent && ctx && typeof ctx.toast === "function") {
            ctx.toast(isVi() ? "🟠 Đã đồng bộ bài tập chuẩn Strava!" : "🟠 Synced structured workout to Strava!");
          }
          return {
            ok: true,
            activityId: workout.stravaActivityId,
            url: workout.stravaUrl,
            structured: true,
            setCount: workout.stravaSetCount,
            unmappedExercises: workout.stravaUnmappedExercises,
          };
        }
        return { ok: false, queuedOffline: true, processing: true, uploadId: workout.stravaUploadId };
      }

      const uploadSpec = buildStravaStrengthUpload(workout, ctx);
      const unmappedNames = uploadSpec.unmappedExercises.map((u) => u.name);

      // Anti-duplicate Layer 2: Before uploading, check Strava ±2m start window so we NEVER create a duplicate activity!
      const startMs = new Date(uploadSpec.jsonDoc.start_time).getTime();
      const existingMatch = await findExistingStravaActivityForWorkout(token, startMs, uploadSpec.jsonDoc.elapsed_time);
      if (existingMatch && existingMatch.id) {
        const existId = String(existingMatch.id);
        const existUrl = `https://www.strava.com/activities/${existId}`;
        if (opts.forceResync) {
          workout.stravaActivityId = existId;
          workout.stravaUrl = existUrl;
          if (ctx && typeof ctx.save === "function") ctx.save();
          return {
            ok: false,
            mustDeleteOnStravaFirst: true,
            existingActivityId: existId,
            existingUrl: existUrl,
            error: isVi()
              ? "Strava vẫn đang có buổi tập này — hãy xóa trên Strava trước để không tạo trùng."
              : "This activity already exists on Strava — delete it on Strava first to avoid duplicates.",
          };
        }
        // Regular sync: link to existing Strava activity instead of creating a duplicate!
        finalizeSyncedWorkout(workout, existId, { structured: Boolean(workout.stravaStructured), setCount: 0, unmappedNames: [] }, ctx);
        if (!opts.silent && ctx && typeof ctx.toast === "function") {
          ctx.toast(isVi() ? "🟠 Đã liên kết với buổi tập có sẵn trên Strava (tránh tạo trùng)." : "🟠 Linked to existing Strava activity (duplicate prevented).");
        }
        return { ok: true, alreadySynced: true, linkedExisting: true, activityId: existId, url: existUrl };
      }

      // Use a fresh externalId on forceResync so Strava never matches a deleted upload's external_id
      if (opts.forceResync) {
        const baseId = String(uploadSpec.externalId || "fitme.json").replace(/\.json$/i, "");
        uploadSpec.externalId = `${baseId}_r${Date.now()}.json`;
      }

      // Path A: Structured Strength Training JSON upload (creates native Strava exercises, sets, reps, weight)
      if (uploadSpec.eligible && typeof FormData !== "undefined" && typeof Blob !== "undefined") {
        try {
          const submitted = await postStravaStrengthUpload(token, uploadSpec);
          let activityId = submitted.activity_id ? String(submitted.activity_id) : "";
          const uploadId = String(submitted.id_str || submitted.id || "");
          let wasDuplicate = Boolean(submitted.duplicate);

          if (!activityId && uploadId) {
            const polled = await pollStravaUploadStatus(token, uploadId);
            if (polled.ready && polled.activityId) {
              activityId = polled.activityId;
              wasDuplicate = Boolean(polled.duplicate);
            } else {
              // Strava is still processing asynchronously; keep uploadId to poll on next retry without duplicating
              workout.stravaUploadId = uploadId;
              workout.stravaSetCount = uploadSpec.jsonDoc.sets.length;
              workout.stravaUnmappedExercises = unmappedNames;
              workout.stravaPending = true;
              workout.stravaSyncError = "";
              if (ctx && typeof ctx.save === "function") ctx.save();
              return { ok: false, queuedOffline: true, processing: true, uploadId };
            }
          }

          // Anti-duplicate Layer 3: On forceResync, if Strava still rejected as duplicate of an old activity, don't falsely mark structured!
          if (wasDuplicate && opts.forceResync && activityId) {
            workout.stravaActivityId = activityId;
            workout.stravaUrl = `https://www.strava.com/activities/${activityId}`;
            workout.stravaStructured = false;
            if (ctx && typeof ctx.save === "function") ctx.save();
            return {
              ok: false,
              mustDeleteOnStravaFirst: true,
              existingActivityId: activityId,
              existingUrl: workout.stravaUrl,
              error: isVi()
                ? "Strava báo trùng với activity cũ — hãy xóa activity cũ trên Strava rồi bấm Re-sync lại."
                : "Strava detected a duplicate of the old activity — delete it on Strava first, then Re-sync.",
            };
          }

          if (activityId) {
            const setCount = uploadSpec.jsonDoc.sets.length;
            finalizeSyncedWorkout(workout, activityId, { structured: !wasDuplicate, setCount: wasDuplicate ? 0 : setCount, unmappedNames }, ctx);
            activityCheckCache.delete(`${workout.id || ""}:${activityId}`);
            if (!opts.silent && ctx && typeof ctx.toast === "function") {
              const extraNote = unmappedNames.length
                ? isVi()
                  ? ` (${unmappedNames.length} bài ghi trong mô tả)`
                  : ` (${unmappedNames.length} in notes)`
                : "";
              ctx.toast(
                wasDuplicate
                  ? isVi()
                    ? "🟠 Đã liên kết activity có sẵn trên Strava (tránh trùng)."
                    : "🟠 Linked existing Strava activity (duplicate prevented)."
                  : isVi()
                    ? `🟠 Đã đồng bộ ${setCount} sets chuẩn Strava${extraNote}!`
                    : `🟠 Synced ${setCount} structured sets to Strava${extraNote}!`
              );
            }
            return {
              ok: true,
              activityId: workout.stravaActivityId,
              url: workout.stravaUrl,
              structured: !wasDuplicate,
              linkedExisting: wasDuplicate,
              setCount: wasDuplicate ? 0 : setCount,
              mappedExerciseCount: uploadSpec.mappedExerciseCount,
              unmappedExercises: unmappedNames,
            };
          }
        } catch (uploadErr) {
          // Graceful fallback if user's Cloudflare Worker hasn't been redeployed with /uploads yet
          if (uploadErr && uploadErr.code === "PROXY_NO_UPLOADS") {
            if (opts.forceResync) {
              throw new Error(
                isVi()
                  ? "Cloudflare Worker chưa có route /uploads — vui lòng deploy lại scripts/strava-worker.js trước khi Re-sync."
                  : "Cloudflare Worker is missing /uploads — redeploy scripts/strava-worker.js before re-syncing exercises."
              );
            }
            const created = await postStravaActivity(token, uploadSpec.fallbackPayload);
            finalizeSyncedWorkout(workout, created.id, { structured: false, setCount: 0, unmappedNames: [] }, ctx);
            if (!opts.silent && ctx && typeof ctx.toast === "function") {
              ctx.toast(
                isVi()
                  ? "🟠 Đã sync dạng log (cập nhật Cloudflare Worker để bật tạo bài tập chuẩn Strava)."
                  : "🟠 Synced as text log (redeploy Cloudflare Worker to enable native Strava exercises)."
              );
            }
            return {
              ok: true,
              activityId: workout.stravaActivityId,
              url: workout.stravaUrl,
              structured: false,
              proxyNeedsUpdate: true,
            };
          }
          throw uploadErr;
        }
      }

      // Path B: Runs, Walks, or workouts with zero Strava-mappable exercises -> standard POST /activities
      const created = await postStravaActivity(token, uploadSpec.fallbackPayload);
      finalizeSyncedWorkout(workout, created.id, { structured: false, setCount: 0, unmappedNames }, ctx);
      if (!opts.silent && ctx && typeof ctx.toast === "function") {
        ctx.toast(isVi() ? "🟠 Đã tự động đồng bộ buổi tập lên Strava!" : "🟠 Synced workout to Strava!");
      }
      return {
        ok: true,
        activityId: workout.stravaActivityId,
        url: workout.stravaUrl,
        structured: false,
        unmappedExercises: unmappedNames,
      };
    } catch (err) {
      const msg = err && err.message ? err.message : "Sync failed";
      const isNetworkErr = /failed to fetch|network|offline|load failed/i.test(msg);
      if (isNetworkErr) {
        workout.stravaPending = true;
        workout.stravaSyncError = "";
        if (ctx && typeof ctx.save === "function") ctx.save();
        return { ok: false, queuedOffline: true, error: msg };
      }
      workout.stravaSyncError = msg;
      workout.stravaPending = false;
      if (ctx && typeof ctx.save === "function") ctx.save();
      return { ok: false, error: msg };
    } finally {
      syncInFlightIds.delete(lockKey);
    }
  }

  // Helper: detect if a Fit Me session is a Running/Cardio-focused scheduled session
  function isRunningSession(sess, ctx) {
    if (!sess) return false;
    if (/run|tempo|interval|sprint|stride|endurance|5k|10k|zone\s*2|jog|hill|walk/i.test(sess.name || "")) {
      return true;
    }
    const getEx = ctx && typeof ctx.getExerciseById === "function" ? ctx.getExerciseById : null;
    const isRunEx = ctx && typeof ctx.isRunningEx === "function" ? ctx.isRunningEx : null;
    if (getEx && Array.isArray(sess.exercises)) {
      return sess.exercises.some((item) => {
        const ex = getEx(item.exerciseId);
        if (!ex) return false;
        if (isRunEx) return isRunEx(ex);
        return ex.category === "cardio";
      });
    }
    return false;
  }

  // Helper: match a pulled Strava run to an unfinished scheduled Running session on the same weekday
  function matchScheduledRunSession(actDate, state, ctx) {
    if (!ctx || typeof ctx.getActivePlan !== "function" || typeof ctx.getSessionById !== "function") return null;
    const plan = ctx.getActivePlan();
    if (!plan || !plan.schedule) return null;
    const dayIdx = actDate.getDay();
    const dayIso = `${actDate.getFullYear()}-${String(actDate.getMonth() + 1).padStart(2, "0")}-${String(actDate.getDate()).padStart(2, "0")}`;
    const ids = Array.isArray(plan.schedule[dayIdx]) ? plan.schedule[dayIdx] : [];
    const history = Array.isArray(state.workoutHistory) ? state.workoutHistory : [];

    for (const sid of ids) {
      const sess = ctx.getSessionById(sid);
      if (!sess || !isRunningSession(sess, ctx)) continue;
      const alreadyDoneThatDay = history.some((w) => {
        if (!w || w.isDemo || w.sessionId !== sid) return false;
        const wd = new Date(w.date);
        if (isNaN(wd.getTime())) return false;
        const wIso = `${wd.getFullYear()}-${String(wd.getMonth() + 1).padStart(2, "0")}-${String(wd.getDate()).padStart(2, "0")}`;
        return wIso === dayIso;
      });
      if (!alreadyDoneThatDay) return sess;
    }
    return null;
  }

  function inferHrZone(avgHr) {
    const hr = Number(avgHr) || 0;
    if (!hr) return "Z2";
    if (hr < 125) return "Z1";
    if (hr < 145) return "Z2";
    if (hr < 160) return "Z3";
    if (hr < 174) return "Z4";
    return "Z5";
  }

  function inferRunExerciseId(sportType, distKm, speedKph) {
    if (sportType === "Walk") return "incline-treadmill-walk";
    if (speedKph >= 12.5) return "tempo-run";
    if (distKm >= 10) return "outdoor-easy-run";
    return "easy-recovery-run";
  }

  // Step 4: Pull Runs/Walks recorded via Samsung Health / Watch -> Strava into Fit Me automatically!
  let pullInFlight = false;
  async function pullRecentRunsFromStrava(ctx, opts = {}) {
    if (pullInFlight) return { ok: false, busy: true, imported: 0 };
    const auth = loadAuth();
    const status = getStatus();
    if (!status.connected) return { ok: false, notConnected: true, imported: 0 };
    if (!opts.force && !auth.autoPullRuns) return { ok: false, disabled: true, imported: 0 };
    if (!hasReadScope(auth)) {
      return { ok: false, needsReauth: true, imported: 0 };
    }
    if (!opts.force && auth.lastPullAt && Date.now() - auth.lastPullAt < PULL_THROTTLE_MS) {
      return { ok: true, throttled: true, imported: 0 };
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { ok: false, offline: true, imported: 0 };
    }
    const state = ctx && typeof ctx.getState === "function" ? ctx.getState() : null;
    if (!state || !Array.isArray(state.workoutHistory)) return { ok: false, imported: 0 };

    pullInFlight = true;
    try {
      const token = await ensureValidAccessToken();
      const lookbackDays = Number(opts.lookbackDays) || 14;
      const afterEpochSec = Math.floor((Date.now() - lookbackDays * 86400 * 1000) / 1000);
      const activities = await fetchStravaActivities(token, afterEpochSec, 30);

      const RUN_SPORTS = new Set(["Run", "TrailRun", "VirtualRun", "Walk"]);
      const Storage = window.FitStorage;
      const defaultShoeId = (state.runningShoes && state.runningShoes[0] && state.runningShoes[0].id) || undefined;
      let imported = 0;
      let matchedScheduleCount = 0;
      const touchedDates = new Set();

      // Sort oldest -> newest so multi-run days match cleanly in order
      const sorted = [...activities].sort(
        (a, b) => new Date(a.start_date || a.start_date_local || 0) - new Date(b.start_date || b.start_date_local || 0)
      );

      for (const act of sorted) {
        if (!act || !act.id) continue;
        const sport = String(act.sport_type || act.type || "");
        if (!RUN_SPORTS.has(sport)) continue;

        const actIdStr = String(act.id);
        const alreadyById = state.workoutHistory.some((w) => w && String(w.stravaActivityId || "") === actIdStr);
        if (alreadyById) continue;

        const distMeters = Number(act.distance) || 0;
        const durSec = Math.max(60, Math.round(Number(act.moving_time) || Number(act.elapsed_time) || 0));
        const distKm = Math.round((distMeters / 1000) * 100) / 100;
        const startDate = new Date(act.start_date || act.start_date_local || Date.now());
        if (isNaN(startDate.getTime())) continue;
        const endDate = new Date(startDate.getTime() + durSec * 1000);

        // Fuzzy duplicate guard against a manually logged run on the same day with very close distance & duration
        const actDayStr = `${startDate.getFullYear()}-${startDate.getMonth()}-${startDate.getDate()}`;
        const fuzzyDup = state.workoutHistory.some((w) => {
          if (!w || w.isDemo) return false;
          const wd = new Date(w.date);
          if (isNaN(wd.getTime())) return false;
          if (`${wd.getFullYear()}-${wd.getMonth()}-${wd.getDate()}` !== actDayStr) return false;
          const durDiff = Math.abs((Number(w.durationSec) || 0) - durSec);
          if (durDiff > 300) return false;
          const wKm = (w.entries || []).reduce((acc, en) => {
            return (
              acc +
              (en.sets || []).reduce((sAcc, s) => {
                if (Number(s.distanceKm) > 0) return sAcc + Number(s.distanceKm);
                if (Number(s.speedKph) > 0 && Number(s.durationSec) > 0) return sAcc + (Number(s.speedKph) * Number(s.durationSec)) / 3600;
                return sAcc;
              }, 0)
            );
          }, 0);
          return distKm > 0 && wKm > 0 && Math.abs(wKm - distKm) / Math.max(distKm, 0.5) < 0.12;
        });
        if (fuzzyDup) continue;

        const speedKph = distKm > 0 && durSec > 0 ? Math.round((distKm / (durSec / 3600)) * 10) / 10 : 0;
        const matchedSess = matchScheduledRunSession(startDate, state, ctx);
        const hrZone = inferHrZone(act.average_heartrate);
        const exId = inferRunExerciseId(sport, distKm, speedKph);
        const cleanTitle = String(act.name || (sport === "Walk" ? "Strava Walk" : "Strava Run")).trim();
        const displayTitle = matchedSess ? `${matchedSess.name} (${distKm.toFixed(2)} km)` : `${cleanTitle}${distKm > 0 ? ` (${distKm.toFixed(2)} km)` : ""}`;

        const pulledWorkout = {
          id: Storage ? Storage.uid("wo") : `wo_strava_${actIdStr}`,
          sessionId: matchedSess ? matchedSess.id : `strava-run-${sport.toLowerCase()}`,
          sessionName: displayTitle,
          date: endDate.toISOString(),
          durationSec: durSec,
          totalVolume: 0,
          totalSets: 1,
          source: "strava",
          runType: sport === "Walk" ? "walk" : speedKph >= 12.5 ? "tempo" : distKm >= 10 ? "long" : "easy",
          hrZone,
          avgHeartrate: act.average_heartrate ? Math.round(Number(act.average_heartrate)) : undefined,
          elevationGainM: act.total_elevation_gain ? Math.round(Number(act.total_elevation_gain)) : undefined,
          shoeId: sport !== "Walk" ? defaultShoeId : undefined,
          stravaActivityId: actIdStr,
          stravaUrl: `https://www.strava.com/activities/${actIdStr}`,
          stravaSyncedAt: new Date().toISOString(),
          entries: [
            {
              exerciseId: exId,
              countType: "timer",
              sets: [
                {
                  durationSec: durSec,
                  speedKph,
                  distanceKm: distKm,
                  weight: 0,
                  hrZone,
                  completed: true,
                },
              ],
            },
          ],
        };

        state.workoutHistory.push(pulledWorkout);
        touchedDates.add(pulledWorkout.date);
        imported += 1;
        if (matchedSess) matchedScheduleCount += 1;
      }

      const curAuth = loadAuth();
      saveAuth({ ...curAuth, lastPullAt: Date.now() });

      if (imported > 0) {
        state.workoutHistory.sort((a, b) => new Date(a.date) - new Date(b.date));
        if (ctx && typeof ctx.save === "function") ctx.save();
        if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveWorkoutMonthForDate === "function") {
          touchedDates.forEach((d) => window.FitFirebaseSync.saveWorkoutMonthForDate(d, state.workoutHistory));
        }
        if (ctx && typeof ctx.render === "function") ctx.render();
        if (!opts.silent && ctx && typeof ctx.toast === "function") {
          ctx.toast(
            isVi()
              ? `🟠 Đã kéo ${imported} bài chạy từ Strava${matchedScheduleCount ? ` (tự đánh dấu xong ${matchedScheduleCount} lịch tập)` : ""}!`
              : `🟠 Pulled ${imported} run${imported > 1 ? "s" : ""} from Strava${matchedScheduleCount ? ` (${matchedScheduleCount} scheduled checked off)` : ""}!`
          );
        }
      } else if (opts.force && !opts.silent && ctx && typeof ctx.toast === "function") {
        ctx.toast(isVi() ? "Strava đã đồng bộ mới nhất — chưa có bài chạy mới." : "Strava is up to date — no new runs found.");
      }

      return { ok: true, imported, matchedScheduleCount };
    } catch (err) {
      if (err && (err.status === 401 || err.status === 403)) {
        return { ok: false, needsReauth: true, imported: 0, error: err.message };
      }
      if (opts.force && ctx && typeof ctx.toast === "function") {
        ctx.toast(isVi() ? `Không kéo được từ Strava: ${err.message}` : `Strava pull failed: ${err.message}`);
      }
      return { ok: false, imported: 0, error: err && err.message ? err.message : "Pull failed" };
    } finally {
      pullInFlight = false;
    }
  }

  let retryInFlight = false;
  async function retryPendingSyncs(ctx) {
    if (retryInFlight) return 0;
    const status = getStatus();
    if (!status.connected || !status.autoSync) return 0;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return 0;
    const state = ctx && typeof ctx.getState === "function" ? ctx.getState() : null;
    if (!state || !Array.isArray(state.workoutHistory)) return 0;

    const pending = state.workoutHistory.filter((w) => w && w.stravaPending && !w.stravaActivityId && !w.isDemo && w.source !== "strava");
    if (!pending.length) return 0;

    retryInFlight = true;
    let syncedCount = 0;
    try {
      for (const w of pending) {
        const res = await syncWorkoutToStrava(w, ctx, { silent: true });
        if (res.ok) syncedCount += 1;
      }
      if (syncedCount > 0 && ctx && typeof ctx.toast === "function") {
        ctx.toast(
          isVi()
            ? `🟠 Đã đồng bộ bù ${syncedCount} buổi tập offline lên Strava!`
            : `🟠 Synced ${syncedCount} queued offline workout${syncedCount > 1 ? "s" : ""} to Strava!`
        );
        if (typeof ctx.render === "function") ctx.render();
      }
    } finally {
      retryInFlight = false;
    }
    return syncedCount;
  }

  function disconnect() {
    const prev = loadAuth();
    saveAuth({
      ...prev,
      accessToken: "",
      refreshToken: "",
      expiresAt: 0,
      athlete: null,
      grantedScope: "",
      lastPullAt: 0,
    });
  }

  function setAutoSync(enabled) {
    const prev = loadAuth();
    saveAuth({ ...prev, autoSync: Boolean(enabled) });
  }

  function setAutoPullRuns(enabled) {
    const prev = loadAuth();
    saveAuth({ ...prev, autoPullRuns: Boolean(enabled) });
  }

  function setSkipOutdoorRunPush(enabled) {
    const prev = loadAuth();
    saveAuth({ ...prev, skipOutdoorRunPush: Boolean(enabled) });
  }

  // Settings Modal UI for 2-Way Strava Sync
  function openStravaModal(ctx, onDone) {
    const draw = () => {
      const auth = loadAuth();
      const cfg = getEffectiveConfig(auth);
      const status = getStatus();
      const state = ctx.getState();
      const pendingCount = (state.workoutHistory || []).filter((w) => w && w.stravaPending && !w.stravaActivityId && !w.isDemo).length;
      const syncedCount = (state.workoutHistory || []).filter((w) => w && w.stravaActivityId).length;
      const pulledCount = (state.workoutHistory || []).filter((w) => w && w.source === "strava").length;
      const callbackDomain = window.location.hostname || "localhost";
      const lastPullText = status.lastPullAt
        ? new Date(status.lastPullAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
        : isVi()
          ? "Chưa kéo lần nào"
          : "Never pulled yet";

      ctx.openModal(
        `
        <div class="modal-header">
          <div class="flex-row" style="gap:8px;align-items:center">
            <span class="strava-badge-icon" aria-hidden="true">S</span>
            <div>
              <h3 class="modal-title">Strava 2-Way Sync</h3>
              <div class="small muted">${
                isVi()
                  ? "Đồng bộ 2 chiều: Fit Me → Strava và Strava → Fit Me"
                  : "2-way sync: Fit Me → Strava and Strava → Fit Me"
              }</div>
            </div>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          ${
            status.connected
              ? `<div class="card-flat strava-connected-card">
                   <div class="flex-between" style="gap:10px;align-items:center">
                     <div style="min-width:0;flex:1">
                       <div class="flex-row" style="gap:6px;align-items:center">
                         <strong class="small">${esc((status.athlete && status.athlete.name) || "Strava Athlete")}</strong>
                         <span class="badge" style="color:#fc4c02;border-color:rgba(252,76,2,0.4);font-size:10px">✓ ${isVi() ? "Đã kết nối" : "Connected"}</span>
                       </div>
                       <div class="small muted" style="margin-top:2px">
                         ${syncedCount} ${isVi() ? "buổi đã sync" : `synced`}${pulledCount ? ` • ${pulledCount} ${isVi() ? "bài chạy kéo về" : "pulled"}` : ""}${
                           pendingCount > 0 ? ` • ${pendingCount} ${isVi() ? "chờ mạng" : "queued"}` : ""
                         }
                       </div>
                     </div>
                     <button type="button" class="btn btn-danger btn-sm" id="strava-disconnect-btn">${isVi() ? "Ngắt" : "Disconnect"}</button>
                   </div>
                 </div>

                 ${
                   !status.canPullActivities
                     ? `<div class="card-flat" style="border-color:rgba(252,76,2,0.45);background:rgba(252,76,2,0.08);display:flex;flex-direction:column;gap:8px">
                          <div class="small"><strong>${isVi() ? "⚡ Bật kéo bài chạy tự động từ Strava" : "⚡ Enable Auto-Pull Runs from Strava"}</strong></div>
                          <div class="small muted">${
                            isVi()
                              ? "Cấp thêm quyền đọc 1 lần để Fit Me tự kéo các bài chạy/đi bộ từ Strava về và tick hoàn thành lịch tuần."
                              : "Grant read permission once so Fit Me can also pull runs & walks from Strava and check off your weekly schedule."
                          }</div>
                          <button type="button" class="btn btn-strava btn-sm btn-block" id="strava-upgrade-scope-btn">${
                            isVi() ? "Cấp quyền 2 chiều (1 lần)" : "Enable 2-Way Sync (1-time)"
                          }</button>
                        </div>`
                     : `<div class="card-flat flex-between" style="gap:8px;align-items:center">
                          <div style="min-width:0;flex:1">
                            <strong class="small">🏃 ${isVi() ? "Kéo bài chạy từ Strava" : "Pull Runs from Strava"}</strong>
                            <div class="small muted">${isVi() ? "Lần cuối:" : "Last synced:"} ${esc(lastPullText)}</div>
                          </div>
                          <button type="button" class="btn btn-strava-outline btn-sm" id="strava-pull-now-btn">↻ ${isVi() ? "Kéo ngay" : "Pull Now"}</button>
                        </div>`
                 }

                 <div class="card-flat flex-between" style="gap:10px;align-items:center">
                   <div style="min-width:0;flex:1">
                     <strong class="small">${isVi() ? "Tự đẩy buổi tập Fit Me → Strava" : "Auto-push Fit Me workouts → Strava"}</strong>
                     <div class="small muted">${
                       isVi()
                         ? "Tự tạo bài tập chuẩn Strava (sets, reps, tạ) và làm mới token ngầm"
                         : "Uploads structured exercises (sets, reps, weight) silently in background"
                     }</div>
                   </div>
                   <button type="button" class="btn ${status.autoSync ? "btn-primary" : "btn-secondary"} btn-sm" id="strava-autosync-toggle">${
                     status.autoSync ? (isVi() ? "Bật" : "On") : isVi() ? "Tắt" : "Off"
                   }</button>
                 </div>

                 <div class="card-flat flex-between" style="gap:10px;align-items:center">
                   <div style="min-width:0;flex:1">
                     <strong class="small">${isVi() ? "Tự kéo hoạt động Strava → Fit Me" : "Auto-pull Strava runs → Fit Me"}</strong>
                     <div class="small muted">${
                       isVi()
                         ? "Tự kéo bài chạy/đi bộ từ Strava về và đánh dấu ✓ lịch tuần Fit Me"
                         : "Imports runs & walks from Strava and checks off matching schedule days"
                     }</div>
                   </div>
                   <button type="button" class="btn ${status.autoPullRuns ? "btn-primary" : "btn-secondary"} btn-sm" id="strava-autopull-toggle">${
                     status.autoPullRuns ? (isVi() ? "Bật" : "On") : isVi() ? "Tắt" : "Off"
                   }</button>
                 </div>

                 <div class="card-flat flex-between" style="gap:10px;align-items:center">
                   <div style="min-width:0;flex:1">
                     <strong class="small">${isVi() ? "Không đẩy Outdoor Run lên Strava" : "Skip pushing Outdoor Runs"}</strong>
                     <div class="small muted">${
                       isVi()
                         ? "Bật nếu bạn đã ghi bài chạy trực tiếp trên Strava hoặc thiết bị khác để tránh trùng"
                         : "Keep On if you record outdoor runs directly on Strava or another tracker to avoid duplicates"
                     }</div>
                   </div>
                   <button type="button" class="btn ${status.skipOutdoorRunPush ? "btn-primary" : "btn-secondary"} btn-sm" id="strava-skiprun-toggle">${
                     status.skipOutdoorRunPush ? (isVi() ? "Bật" : "On") : isVi() ? "Tắt" : "Off"
                   }</button>
                 </div>

                 ${
                   isIos() && !isIosStandalone()
                     ? `<button type="button" class="btn btn-secondary btn-sm btn-block" id="strava-copy-transfer">📋 ${
                         esc(isVi() ? "Sao chép mã chuyển sang App Home Screen (iOS)" : "Copy Transfer Code for iOS Home Screen App")
                       }</button>`
                     : ""
                 }

                 ${
                   pendingCount > 0
                     ? `<button type="button" class="btn btn-secondary btn-block" id="strava-retry-pending">↻ ${
                         isVi() ? `Đồng bộ ngay ${pendingCount} buổi chờ` : `Sync ${pendingCount} queued workout${pendingCount > 1 ? "s" : ""} now`
                       }</button>`
                     : ""
                 }`
              : `<div class="card-flat" style="display:flex;flex-direction:column;gap:8px">
                   <div class="small" style="line-height:1.5">
                     ${
                       isVi()
                         ? "Kết nối Strava <strong>1 lần duy nhất</strong> để đồng bộ 2 chiều: tự đẩy buổi tập (kèm bài tập, sets, reps, tạ) từ <strong>Fit Me → Strava</strong> và kéo hoạt động từ <strong>Strava → Fit Me</strong> để cập nhật lịch tuần."
                         : "Connect Strava <strong>once</strong> for 2-way sync: automatically upload finished workouts (exercises, sets, reps &amp; weight) from <strong>Fit Me → Strava</strong>, and pull activities from <strong>Strava → Fit Me</strong> into your weekly schedule."
                     }
                   </div>
                   ${
                     auth.lastAuthError
                       ? `<div class="small" style="color:var(--danger)">⚠️ ${esc(auth.lastAuthError)}</div>`
                       : ""
                   }
                   <button type="button" class="btn btn-strava btn-block" id="strava-connect-btn" ${cfg.isConfigured ? "" : "disabled"}>
                     ${isVi() ? "Kết nối với Strava" : "Connect with Strava"}
                   </button>
                   ${
                     isIosStandalone() || isIos()
                       ? `<div class="small dim" style="line-height:1.45">
                            ${
                              isVi()
                                ? "💡 <strong>Mẹo iPhone (Home Screen PWA):</strong> Sau khi bấm Authorize trên Safari, bấm <em>Sao chép mã kết nối</em> rồi quay lại đây bấm <em>Dán mã từ Safari</em>."
                                : "💡 <strong>iPhone PWA tip:</strong> After authorizing in Safari, tap <em>Copy Connection Code</em>, tap Done, then tap <em>Paste from Safari</em> below."
                            }
                          </div>
                          <div class="flex-row" style="gap:6px">
                            <input type="text" id="strava-ios-paste-in" class="text-input" placeholder="${esc(isVi() ? "Dán mã fitme-strava-v1:... từ Safari" : "Paste fitme-strava-v1:... code")}" style="flex:1;min-width:0;font-size:13px"/>
                            <button type="button" class="btn btn-strava-outline btn-sm" id="strava-ios-paste-btn" style="flex-shrink:0">📋 ${esc(isVi() ? "Dán & Kết nối" : "Paste")}</button>
                          </div>`
                       : ""
                   }
                   ${
                     !cfg.isConfigured
                       ? `<div class="small dim">${
                           isVi()
                             ? "Chưa có Strava Client ID / Proxy URL — mở mục Cấu hình bên dưới để điền 1 lần."
                             : "Configure Strava Client ID & Proxy URL (or local Secret) below to enable Connect."
                         }</div>`
                       : ""
                   }
                 </div>`
          }

          ${
            cfg.hasBuildConfig
              ? ""
              : `<details class="ib-advanced-details" ${!status.connected && !cfg.isConfigured ? "open" : ""}>
            <summary class="small muted">${isVi() ? "⚙️ Cấu hình Strava API (chỉ cho dev/localhost)" : "⚙️ Strava API Setup (Dev / Localhost)"}</summary>
            <div class="ib-advanced-body" style="gap:8px">
              <div class="small dim" style="line-height:1.45">
                ${
                  isVi()
                    ? `Chỉ cần nhập tay khi chạy local chưa có <code>js/strava-config.js</code>. Bản deploy qua GitHub Actions tự nạp từ <code>STRAVA_CLIENT_ID</code> &amp; <code>STRAVA_PROXY_URL</code> (Callback Domain: <code>${esc(callbackDomain)}</code>).`
                    : `Only needed for local testing when <code>js/strava-config.js</code> is empty. Deployed builds auto-inject <code>STRAVA_CLIENT_ID</code> &amp; <code>STRAVA_PROXY_URL</code> (Callback Domain: <code>${esc(callbackDomain)}</code>).`
                }
              </div>
              <div class="form-group">
                <label class="form-label">Strava Client ID</label>
                <input type="text" id="strava-cfg-id" class="text-input" placeholder="e.g. 123456" value="${esc(auth.customClientId || cfg.clientId)}"/>
              </div>
              <div class="form-group">
                <label class="form-label">${isVi() ? "Proxy URL (Khuyên dùng — Cloudflare Worker)" : "Proxy URL (Recommended — Cloudflare Worker)"}</label>
                <input type="url" id="strava-cfg-proxy" class="text-input" placeholder="https://fit-me-strava-proxy.<you>.workers.dev" value="${esc(auth.customProxyUrl || cfg.proxyUrl)}"/>
              </div>
              <div class="form-group">
                <label class="form-label">${isVi() ? "Hoặc Client Secret (chỉ lưu local trên máy này)" : "Or Local Client Secret (device-only fallback)"}</label>
                <input type="password" id="strava-cfg-secret" class="text-input" placeholder="${isVi() ? "Bỏ trống nếu đã dùng Proxy URL" : "Leave blank if using Proxy URL"}" value="${esc(auth.customClientSecret || "")}" autocomplete="off"/>
              </div>
              <button type="button" class="btn btn-secondary btn-sm btn-block" id="strava-cfg-save">${isVi() ? "Lưu cấu hình Strava" : "Save Strava Config"}</button>
            </div>
          </details>`
          }
        </div>
        `,
        (root) => {
          const connectBtn = root.querySelector("#strava-connect-btn");
          if (connectBtn) {
            connectBtn.onclick = () => {
              try {
                startOAuth();
              } catch (err) {
                ctx.toast(err.message || "Strava setup incomplete");
              }
            };
          }
          const upgradeBtn = root.querySelector("#strava-upgrade-scope-btn");
          if (upgradeBtn) {
            upgradeBtn.onclick = () => {
              try {
                startOAuth({ forcePrompt: true });
              } catch (err) {
                ctx.toast(err.message || "Strava setup incomplete");
              }
            };
          }
          const pullNowBtn = root.querySelector("#strava-pull-now-btn");
          if (pullNowBtn) {
            pullNowBtn.onclick = async () => {
              pullNowBtn.disabled = true;
              pullNowBtn.textContent = isVi() ? "Đang kéo..." : "Pulling...";
              await pullRecentRunsFromStrava(ctx, { force: true });
              draw();
            };
          }
          const disBtn = root.querySelector("#strava-disconnect-btn");
          if (disBtn) {
            disBtn.onclick = () => {
              disconnect();
              ctx.toast(isVi() ? "Đã ngắt kết nối Strava" : "Disconnected Strava");
              if (typeof onDone === "function") onDone();
              draw();
            };
          }
          const autoBtn = root.querySelector("#strava-autosync-toggle");
          if (autoBtn) {
            autoBtn.onclick = () => {
              setAutoSync(!status.autoSync);
              if (typeof onDone === "function") onDone();
              draw();
            };
          }
          const autoPullBtn = root.querySelector("#strava-autopull-toggle");
          if (autoPullBtn) {
            autoPullBtn.onclick = () => {
              setAutoPullRuns(!status.autoPullRuns);
              if (typeof onDone === "function") onDone();
              draw();
            };
          }
          const skipRunBtn = root.querySelector("#strava-skiprun-toggle");
          if (skipRunBtn) {
            skipRunBtn.onclick = () => {
              setSkipOutdoorRunPush(!status.skipOutdoorRunPush);
              if (typeof onDone === "function") onDone();
              draw();
            };
          }
          const retryBtn = root.querySelector("#strava-retry-pending");
          if (retryBtn) {
            retryBtn.onclick = async () => {
              retryBtn.disabled = true;
              await retryPendingSyncs(ctx);
              draw();
            };
          }
          const copyTransferBtn = root.querySelector("#strava-copy-transfer");
          if (copyTransferBtn) {
            copyTransferBtn.onclick = async () => {
              const code = buildTransferCode(loadAuth());
              if (!code) return;
              try {
                await navigator.clipboard.writeText(code);
                ctx.toast(isVi() ? "✓ Đã sao chép mã — mở App Fit Me để dán!" : "✓ Copied code — open Home Screen Fit Me to paste!");
              } catch {
                showIosPwaHandoffOverlay(code, status.athlete && status.athlete.name);
              }
            };
          }
          const iosPasteBtn = root.querySelector("#strava-ios-paste-btn");
          if (iosPasteBtn) {
            iosPasteBtn.onclick = async () => {
              const inp = root.querySelector("#strava-ios-paste-in");
              let val = inp ? inp.value.trim() : "";
              if (!val && navigator.clipboard && navigator.clipboard.readText) {
                try {
                  val = (await navigator.clipboard.readText()).trim();
                  if (inp && val) inp.value = val;
                } catch {}
              }
              if (!val) {
                ctx.toast(isVi() ? "Hãy dán mã từ Safari vào ô bên cạnh rồi bấm lại." : "Paste the code from Safari into the field first.");
                if (inp) inp.focus();
                return;
              }
              iosPasteBtn.disabled = true;
              try {
                await importTransferOrCallback(val, ctx.toast);
                if (typeof onDone === "function") onDone();
                draw();
              } catch (err) {
                ctx.toast(err.message || "Invalid transfer code");
                iosPasteBtn.disabled = false;
              }
            };
          }
          const saveCfgBtn = root.querySelector("#strava-cfg-save");
          if (saveCfgBtn) {
            saveCfgBtn.onclick = () => {
              const cur = loadAuth();
              const nextId = (root.querySelector("#strava-cfg-id").value || "").trim();
              const nextProxy = (root.querySelector("#strava-cfg-proxy").value || "").trim().replace(/\/+$/, "");
              const nextSecret = (root.querySelector("#strava-cfg-secret").value || "").trim();
              saveAuth({
                ...cur,
                customClientId: nextId,
                customProxyUrl: nextProxy,
                customClientSecret: nextSecret,
              });
              ctx.toast(isVi() ? "Đã lưu cấu hình Strava trên máy!" : "Saved Strava config locally!");
              draw();
            };
          }
        }
      );
    };
    draw();
  }

  const api = {
    getStatus,
    startOAuth,
    handleOAuthCallback,
    syncWorkoutToStrava,
    checkWorkoutStravaStatus,
    canResyncStructured,
    pullRecentRunsFromStrava,
    retryPendingSyncs,
    buildStravaActivityPayload,
    buildStravaStrengthUpload,
    disconnect,
    setAutoSync,
    setAutoPullRuns,
    setSkipOutdoorRunPush,
    openStravaModal,
  };
  if (root) root.FitStravaSync = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
