// Fit Me — Strava 1-Time OAuth, Silent Refresh-Token Renewal & Auto-Sync Module
// Tokens stay strictly in device-local localStorage (never synced to Firestore or committed to Git).

(function () {
  const STORAGE_KEY = "fit_me_strava_auth_v1";
  const OAUTH_STATE = "fitme_strava_v1";

  function isVi() {
    return Boolean(window.FitI18n && window.FitI18n.isVi());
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
        autoSync: parsed.autoSync !== false, // default true once connected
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
        autoSync: true,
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

  function getStatus() {
    const auth = loadAuth();
    const cfg = getEffectiveConfig(auth);
    const connected = Boolean(auth.refreshToken || auth.accessToken);
    return {
      connected,
      autoSync: Boolean(auth.autoSync),
      athlete: auth.athlete,
      expiresAt: auth.expiresAt,
      isConfigured: cfg.isConfigured,
      hasProxy: Boolean(cfg.proxyUrl),
      hasBuildConfig: cfg.hasBuildConfig,
    };
  }

  function getRedirectUri() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  // Step 1: 1-Time OAuth Redirect (requests activity:write once -> gets long-lived refresh_token)
  function startOAuth() {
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
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: getRedirectUri(),
      response_type: "code",
      approval_prompt: "auto",
      scope: "read,activity:write",
      state: OAUTH_STATE,
    });
    window.location.href = `https://www.strava.com/oauth/authorize?${params.toString()}`;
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
    if (stateParam !== OAUTH_STATE) return false;

    const code = params.get("code");
    const errParam = params.get("error");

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
      saveAuth({
        ...prev,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || prev.refreshToken,
        expiresAt: Number(data.expires_at) || Math.floor(Date.now() / 1000) + 21000,
        athlete: ath,
        autoSync: true,
      });
      if (onToast) {
        onToast(
          isVi()
            ? `🟠 Đã kết nối Strava (${ath ? ath.name : "OK"}) — tự động đồng bộ sau mỗi buổi tập!`
            : `🟠 Connected Strava (${ath ? ath.name : "OK"}) — auto-sync enabled!`
        );
      }
      return true;
    } catch (err) {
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

  function buildStravaActivityPayload(workout, ctx) {
    const Storage = window.FitStorage;
    const state = ctx && typeof ctx.getState === "function" ? ctx.getState() : { settings: { unit: "kg" } };
    const unit = (state.settings && state.settings.unit) || "kg";
    const getEx = (id) => (ctx && typeof ctx.getExerciseById === "function" ? ctx.getExerciseById(id) : null);

    let cardioSec = 0;
    let cardioMeters = 0;
    let hasTreadmill = false;
    let strengthSets = 0;
    let calisSets = 0;
    let gymSets = 0;
    const lines = [];

    (workout.entries || []).forEach((en) => {
      const ex = getEx(en.exerciseId);
      const exName = ex ? ex.name : en.exerciseId;
      const done = (en.sets || []).filter((s) => s.completed !== false && s.tag !== "W");
      if (!done.length) return;

      const isRun = Boolean(
        (ex && (ex.category === "cardio" || /treadmill|run|sprint|walk|jog|strides|hill/i.test(`${ex.id} ${ex.name}`))) ||
          done.some((s) => Number(s.speedKph) > 0)
      );
      const isTread = Boolean(ex && /treadmill/i.test(`${ex.id} ${ex.name}`));
      if (isTread) hasTreadmill = true;
      const isCalis = Boolean(ex && ex.category === "calisthenics" && !isRun);

      const chips = done.map((s) => {
        const rpe = s.rpe ? ` @RPE${s.rpe}` : "";
        if (isRun && Number(s.durationSec) > 0) {
          const sec = Number(s.durationSec) || 0;
          const spd = Number(s.speedKph) || 0;
          cardioSec += sec;
          if (spd > 0) cardioMeters += ((spd * sec) / 3600) * 1000;
          const kmTxt = spd > 0 ? `${(((spd * sec) / 3600)).toFixed(2)}km` : Storage.formatSecs(sec);
          return `${kmTxt} (${Storage.formatSecs(sec)}${spd > 0 ? ` @ ${spd}kph` : ""})${rpe}`;
        }
        strengthSets += 1;
        if (isCalis) calisSets += 1;
        else gymSets += 1;
        if (s.durationSec != null && !s.reps) {
          return `${Storage.formatSecs(s.durationSec)}${rpe}`;
        }
        const wt = isCalis
          ? Math.abs(Number(s.weight) || 0) < 0.05
            ? "BW"
            : `BW${Number(s.weight) > 0 ? "+" : ""}${Storage.fromKg(s.weight, unit)}${unit}`
          : Number(s.weight) > 0
            ? `${Storage.fromKg(s.weight, unit)}${unit}`
            : "BW";
        return `${wt}×${s.reps || 0}${rpe}`;
      });

      lines.push(`• ${exName}: ${chips.join(", ")}`);
    });

    const elapsedSec = Math.max(60, Math.round(Number(workout.durationSec) || cardioSec || 60));
    const isPureRun = cardioSec > 0 && strengthSets === 0;
    const isPureCalis = strengthSets > 0 && calisSets > 0 && gymSets === 0 && cardioSec === 0;
    const sportType = isPureRun ? "Run" : isPureCalis ? "Workout" : "WeightTraining";

    const headerParts = [];
    if (cardioMeters > 0) {
      headerParts.push(`🏃 ${(cardioMeters / 1000).toFixed(2)} km`);
    }
    if (workout.totalSets > 0 && !isPureRun) {
      headerParts.push(`💪 ${workout.totalSets} sets`);
    }
    if (Number(workout.totalVolume) > 0) {
      headerParts.push(`${Storage.formatWeight(workout.totalVolume, unit, 0)} volume`);
    }

    const descriptionBlocks = [];
    if (headerParts.length) descriptionBlocks.push(headerParts.join(" • "));
    if (lines.length) descriptionBlocks.push(lines.join("\n"));
    descriptionBlocks.push("Logged with Fit Me");

    // Start timestamp = finishedDate - durationSec
    const endMs = new Date(workout.date || Date.now()).getTime();
    const startDate = new Date(endMs - elapsedSec * 1000);

    const payload = {
      name: workout.sessionName || "Fit Me Workout",
      sport_type: sportType,
      start_date_local: formatLocalIsoForStrava(startDate),
      elapsed_time: elapsedSec,
      description: descriptionBlocks.join("\n\n"),
    };
    if (cardioMeters > 50) {
      payload.distance = Math.round(cardioMeters);
    }
    if (hasTreadmill && isPureRun) {
      payload.trainer = 1;
    }
    return payload;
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

  async function syncWorkoutToStrava(workout, ctx, opts = {}) {
    if (!workout) return { ok: false, error: "Missing workout" };
    if (workout.stravaActivityId) {
      return {
        ok: true,
        alreadySynced: true,
        activityId: workout.stravaActivityId,
        url: workout.stravaUrl || `https://www.strava.com/activities/${workout.stravaActivityId}`,
      };
    }

    const status = getStatus();
    if (!status.connected) {
      return { ok: false, notConnected: true, error: "Strava not connected" };
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      workout.stravaPending = true;
      workout.stravaSyncError = "";
      if (ctx && typeof ctx.save === "function") ctx.save();
      return { ok: false, queuedOffline: true };
    }

    try {
      const token = await ensureValidAccessToken();
      const payload = buildStravaActivityPayload(workout, ctx);
      const created = await postStravaActivity(token, payload);
      workout.stravaActivityId = String(created.id);
      workout.stravaUrl = `https://www.strava.com/activities/${created.id}`;
      workout.stravaSyncedAt = new Date().toISOString();
      workout.stravaPending = false;
      workout.stravaSyncError = "";
      if (ctx && typeof ctx.save === "function") ctx.save();
      if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveWorkoutMonthForDate === "function" && ctx && typeof ctx.getState === "function") {
        window.FitFirebaseSync.saveWorkoutMonthForDate(workout.date, ctx.getState().workoutHistory || []);
      }
      if (!opts.silent && ctx && typeof ctx.toast === "function") {
        ctx.toast(isVi() ? "🟠 Đã tự động đồng bộ buổi tập lên Strava!" : "🟠 Synced workout to Strava!");
      }
      return { ok: true, activityId: workout.stravaActivityId, url: workout.stravaUrl };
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

    const pending = state.workoutHistory.filter((w) => w && w.stravaPending && !w.stravaActivityId && !w.isDemo);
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
    });
  }

  function setAutoSync(enabled) {
    const prev = loadAuth();
    saveAuth({ ...prev, autoSync: Boolean(enabled) });
  }

  // Settings Modal UI for Strava Connection & Auto-Sync
  function openStravaModal(ctx, onDone) {
    const draw = () => {
      const auth = loadAuth();
      const cfg = getEffectiveConfig(auth);
      const status = getStatus();
      const state = ctx.getState();
      const pendingCount = (state.workoutHistory || []).filter((w) => w && w.stravaPending && !w.stravaActivityId && !w.isDemo).length;
      const syncedCount = (state.workoutHistory || []).filter((w) => w && w.stravaActivityId).length;
      const callbackDomain = window.location.hostname || "localhost";

      ctx.openModal(
        `
        <div class="modal-header">
          <div class="flex-row" style="gap:8px;align-items:center">
            <span class="strava-badge-icon" aria-hidden="true">S</span>
            <div>
              <h3 class="modal-title">Strava Auto-Sync</h3>
              <div class="small muted">${
                isVi()
                  ? "Cấp quyền 1 lần duy nhất — tự động đẩy mọi buổi tập"
                  : "Authorize once — auto-sync every finished workout"
              }</div>
            </div>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:12px">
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
                         ${syncedCount} ${isVi() ? "buổi đã sync" : `workout${syncedCount === 1 ? "" : "s"} synced`}${
                           pendingCount > 0 ? ` • ${pendingCount} ${isVi() ? "đang chờ mạng" : "queued offline"}` : ""
                         }
                       </div>
                     </div>
                     <button type="button" class="btn btn-danger btn-sm" id="strava-disconnect-btn">${isVi() ? "Ngắt" : "Disconnect"}</button>
                   </div>
                 </div>
                 <div class="card-flat flex-between" style="gap:10px;align-items:center">
                   <div style="min-width:0;flex:1">
                     <strong class="small">${isVi() ? "Tự động sync khi kết thúc buổi tập" : "Auto-sync when finishing workout"}</strong>
                     <div class="small muted">${
                       isVi()
                         ? "Tự làm mới token ngầm (refresh token), không bao giờ hỏi lại quyền"
                         : "Silently renews token in background — never asks permission again"
                     }</div>
                   </div>
                   <button type="button" class="btn ${status.autoSync ? "btn-primary" : "btn-secondary"} btn-sm" id="strava-autosync-toggle">${
                     status.autoSync ? (isVi() ? "Bật" : "On") : isVi() ? "Tắt" : "Off"
                   }</button>
                 </div>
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
                         ? "Kết nối Strava <strong>1 lần duy nhất</strong>. Sau khi cấp quyền, Fit Me lưu <code>refresh_token</code> trên máy để tự động đồng bộ bài chạy (km, pace) và bài tập tạ/Calisthenics (set, volume, PR) mà <strong>không cần hỏi quyền lại</strong>."
                         : "Connect Strava <strong>once</strong>. Fit Me stores a long-lived <code>refresh_token</code> locally to silently sync runs (km, pace) and strength sessions (sets, volume, PRs) automatically — <strong>no re-prompts</strong>."
                     }
                   </div>
                   <button type="button" class="btn btn-strava btn-block" id="strava-connect-btn" ${cfg.isConfigured ? "" : "disabled"}>
                     ${isVi() ? "Kết nối với Strava" : "Connect with Strava"}
                   </button>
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
          const retryBtn = root.querySelector("#strava-retry-pending");
          if (retryBtn) {
            retryBtn.onclick = async () => {
              retryBtn.disabled = true;
              await retryPendingSyncs(ctx);
              draw();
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

  window.FitStravaSync = {
    getStatus,
    startOAuth,
    handleOAuthCallback,
    syncWorkoutToStrava,
    retryPendingSyncs,
    buildStravaActivityPayload,
    disconnect,
    setAutoSync,
    openStravaModal,
  };
})();
