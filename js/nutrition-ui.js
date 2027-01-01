// Fit Me — Nutrition, Carbon Footprint & InBody AI UI Module (i18n: Auto / EN / VI)
// Zero-dependency vanilla JS views & modals integrating seamlessly with Fit Me's theme, language, modals & state.

(function () {
  const N = window.FitNutritionEngine;
  const I = window.FitInBodyEngine;
  const Seed = window.FitFoodsSeed;
  const Drive = window.FitDriveUpload;
  const Gemini = window.FitGeminiVision;
  const Storage = window.FitStorage;

  const uiState = {
    subTab: "dashboard", // dashboard | setup | inbody
    selectedDate: Storage.todayIsoDate(),
    foodsCache: null,
    chartMetric: "weight_kg", // weight_kg | smm_kg | pbf_pct
    scrollToAlerts: false,
  };

  // Fallback mapping for legacy alerts saved before suggested_exercise_ids existed
  const EXERCISE_NAME_TO_ID = {
    "bulgarian split squat": "bulgarian-split-squat-dumbbell",
    "single leg rdl (kettlebell)": "single-leg-kettlebell-rdl",
    "single leg pogos": "single-leg-pogo-hops",
    "incline db curl": "incline-dumbbell-curl",
    "standing hammer curl": "dumbbell-hammer-curl",
    "single-arm cable lateral raise": "cable-lateral-raise",
    "interval run (zone 5)": "treadmill-sprint-intervals",
    "incline treadmill walk (15p)": "treadmill-incline-walk",
    "treadmill incline walk": "treadmill-incline-walk",
    "hanging leg raise": "hanging-leg-raise",
    "cable crunch": "cable-kneeling-crunch",
    "l-sit": "parallel-bar-l-sit-hold",
    "pull-up": "pull-up",
    "chest dips": "chest-dip",
    "incline db press": "incline-dumbbell-bench-press",
    "chest-supported row": "chest-supported-dumbbell-row",
    "barbell back squat": "barbell-back-squat",
    "barbell romanian deadlift": "barbell-romanian-deadlift",
    "forearm plank": "forearm-plank",
    "ab wheel rollout": "ab-wheel-rollout",
  };

  function resolveSuggestedPairs(alert) {
    const names = Array.isArray(alert && alert.suggested_exercises) ? alert.suggested_exercises : [];
    const ids = Array.isArray(alert && alert.suggested_exercise_ids) ? alert.suggested_exercise_ids : [];
    return names.map((nm, i) => ({
      name: nm,
      id: ids[i] || EXERCISE_NAME_TO_ID[String(nm || "").trim().toLowerCase()] || null,
    }));
  }

  function renderSuggestedChipsHtml(alert) {
    const pairs = resolveSuggestedPairs(alert);
    if (!pairs.length) return "";
    return `
      <div class="small bold muted" style="margin:6px 0 4px">${esc(tr("ib.suggestedEx"))}</div>
      <div class="inbody-ex-chips">
        ${pairs
          .map((p) =>
            p.id
              ? `<button type="button" class="chip-mini chip-mini-btn" data-ib-ex-id="${esc(p.id)}" data-ib-ex-name="${esc(p.name)}">${esc(p.name)} ↗</button>`
              : `<span class="chip-mini">${esc(p.name)}</span>`
          )
          .join("")}
      </div>
    `;
  }

  function openSuggestedExerciseActionModal(ctx, exId, exName) {
    const rawSessions =
      typeof ctx.getSessions === "function"
        ? ctx.getSessions()
        : (ctx.getState && ctx.getState().sessions) || [];
    // Show custom sessions first (alongside default sessions) so user-built hybrid sessions are always easy to pick
    const sessions = [...rawSessions].sort((a, b) => Number(Boolean(a && a.isDefault)) - Number(Boolean(b && b.isDefault)));
    const exObj =
      typeof ctx.getAllExercises === "function"
        ? (ctx.getAllExercises() || []).find((e) => e && e.id === exId)
        : null;
    const title = exObj ? exObj.name : exName;
    const meta = exObj ? `${exObj.focusArea || ""} • ${exObj.equipment || ""}` : "";
    const sessionRows = sessions.length
      ? sessions
          .map((s) => {
            const exists = Array.isArray(s.exercises) && s.exercises.some((x) => x && x.exerciseId === exId);
            const customTag = !s.isDefault ? ` <span class="badge badge-custom" style="font-size:9px;padding:1px 5px">${isVi() ? "Tự tạo" : "Custom"}</span>` : "";
            return `
          <button type="button" class="btn ${exists ? "btn-ghost" : "btn-secondary"} btn-sm btn-block" data-add-to-sess="${esc(s.id)}" ${exists ? "disabled" : ""} style="justify-content:space-between;margin-top:6px;${exists ? "opacity:0.65;cursor:default" : ""}">
            <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}${customTag}</span>
            <span class="small ${exists ? "" : "dim"}" style="${exists ? "color:#22c55e;font-weight:700" : ""}">${exists ? esc(tr("ib.alreadyInSession")) : `${(s.exercises || []).length} ex +`}</span>
          </button>`;
          })
          .join("")
      : `<div class="small muted">${isVi() ? "Chưa có buổi tập nào." : "No workout sessions yet."}</div>`;

    ctx.openModal(
      `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${esc(title)}</h3>
            ${meta ? `<p class="small muted" style="margin:2px 0 0">${esc(meta)}</p>` : ""}
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="padding-bottom:14px">
          ${
            typeof ctx.openExerciseDetail === "function"
              ? `<button type="button" class="btn btn-primary btn-block" id="ib-ex-open-guide" style="margin-bottom:12px">
                   📖 ${esc(isVi() ? "Xem hướng dẫn tư thế" : "View Form Guide")}
                 </button>`
              : ""
          }
          ${
            typeof ctx.addExerciseToSession === "function"
              ? `<div class="small bold muted" style="margin-bottom:4px">${esc(tr("ib.pickSession"))}</div>
                 ${sessionRows}`
              : ""
          }
        </div>
      `,
      (root) => {
        const guideBtn = root.querySelector("#ib-ex-open-guide");
        if (guideBtn) {
          guideBtn.onclick = () => {
            ctx.closeModal();
            ctx.openExerciseDetail(exId, "guide");
          };
        }
        root.querySelectorAll("[data-add-to-sess]").forEach((btn) => {
          btn.onclick = () => {
            if (btn.disabled) return;
            const res = ctx.addExerciseToSession(btn.dataset.addToSess, exId);
            if (!res) return;
            if (res.alreadyExists) {
              ctx.toast(isVi() ? `${res.exerciseName} đã có trong ${res.sessionName}` : `${res.exerciseName} is already in ${res.sessionName}`);
              return;
            }
            ctx.closeModal();
            ctx.toast(tr("ib.addedToSession", { name: res.exerciseName, session: res.sessionName }));
          };
        });
      }
    );
  }

  function bindSuggestedChips(root, ctx) {
    root.querySelectorAll("[data-ib-ex-id]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.ibExId;
        const name = btn.dataset.ibExName || id;
        if (typeof ctx.addExerciseToSession === "function") {
          openSuggestedExerciseActionModal(ctx, id, name);
        } else if (typeof ctx.openExerciseDetail === "function") {
          ctx.openExerciseDetail(id, "guide");
        }
      };
    });
  }

  function openInBodyAlertsSheet(ctx) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    const active = (nut.latestInbodySummary?.active_alerts || []).filter((a) => a && a.applied !== false);
    const bodyHtml = active.length
      ? active
          .map(
            (a) => `
          <div class="card inbody-alert-card sev-${esc(a.severity || "medium")}" style="margin-bottom:10px">
            <strong class="small" style="display:block">${esc(alertField(a, "title"))}</strong>
            ${alertField(a, "note_badge") ? `<span class="badge badge-accent" style="font-size:9.5px;margin-top:4px;display:inline-flex">${esc(alertField(a, "note_badge"))}</span>` : ""}
            <p class="small muted" style="margin:6px 0 4px">${esc(alertField(a, "message"))}</p>
            <div class="small" style="margin-bottom:4px"><strong>${esc(tr("ib.rule"))}</strong> ${esc(alertField(a, "rule_text"))}</div>
            ${renderSuggestedChipsHtml(a)}
          </div>`
          )
          .join("")
      : `<div class="small muted">${esc(tr("ib.noAlerts"))}</div>`;

    ctx.openModal(
      `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">🩺 ${esc(tr("ib.sheetTitle"))}</h3>
            <p class="small muted" style="margin:2px 0 0">${esc(tr("ib.tapToGuide"))}</p>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          ${bodyHtml}
          <button type="button" class="btn btn-secondary btn-block" id="ib-sheet-history" style="margin-top:6px">${esc(tr("ib.viewHistory"))}</button>
        </div>
      `,
      (root) => {
        bindSuggestedChips(root, ctx);
        const histBtn = root.querySelector("#ib-sheet-history");
        if (histBtn) {
          histBtn.onclick = () => {
            ctx.closeModal();
            if (typeof ctx.openInBodyHistory === "function") ctx.openInBodyHistory();
          };
        }
      }
    );
  }

  function tr(key, vars) {
    return window.FitI18n ? window.FitI18n.t(key, vars) : key;
  }

  function isVi() {
    return window.FitI18n ? window.FitI18n.isVi() : false;
  }

  function foodDisplayName(food) {
    if (!food) return "";
    if (Seed && typeof Seed.getFoodName === "function") return Seed.getFoodName(food);
    return isVi() ? food.name : food.name_en || food.name;
  }

  function loggedItemName(item, foodMap) {
    if (!item) return "";
    const f = foodMap && item.food_id ? foodMap.get(item.food_id) : null;
    return f ? foodDisplayName(f) : item.name;
  }

  function catLabel(cat) {
    if (Seed && typeof Seed.getCategoryLabel === "function") return Seed.getCategoryLabel(cat.id);
    return isVi() ? cat.label : cat.label_en || cat.label;
  }

  function alertField(a, baseKey) {
    if (!a) return "";
    if (isVi()) return a[baseKey] || "";
    return a[`${baseKey}_en`] || a[baseKey] || "";
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shiftDate(isoDate, deltaDays) {
    const [y, m, d] = String(isoDate || Storage.todayIsoDate()).split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    dt.setDate(dt.getDate() + deltaDays);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  function formatDisplayDate(isoDate) {
    const parts = String(isoDate || "").split("-");
    if (parts.length !== 3) return String(isoDate || "");
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function formatDateLabel(isoDate) {
    const today = Storage.todayIsoDate();
    const d = formatDisplayDate(isoDate);
    if (isoDate === today) return tr("nut.today", { d });
    if (isoDate === shiftDate(today, -1)) return tr("nut.yesterday", { d });
    if (isoDate === shiftDate(today, 1)) return tr("nut.tomorrow", { d });
    return d;
  }

  function getLatestInBodyScan(state) {
    const scans = Array.isArray(state.inbodyScans) ? state.inbodyScans.filter(Boolean) : [];
    if (!scans.length) return null;
    return [...scans].sort((a, b) => String(b.scan_date || "").localeCompare(String(a.scan_date || "")))[0];
  }

  function isEcoEnabled() {
    // Carbon Footprint & Eco-Score UI retired in Laser-Focused Training OS
    return false;
  }

  function toLocalIsoDate(dateVal) {
    const dt = new Date(dateVal);
    if (isNaN(dt.getTime())) return "";
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getActualWorkoutsForDate(state, isoDate) {
    if (!state || !Array.isArray(state.workoutHistory)) return [];
    return state.workoutHistory.filter((w) => w && !w.isDemo && toLocalIsoDate(w.date) === isoDate);
  }

  function ensureNutritionState(state) {
    if (!state.nutrition) {
      state.nutrition = {
        profile: { weight_kg: 74, height_cm: 171, age: 30, gender: "male", body_fat_pct: null, activity_level: 1.55 },
        target: null,
        reduceOnRest: false,
        customFoods: [],
        savedMeals: [],
        dailyLogs: {},
        latestInbodySummary: null,
      };
    }
    if (!Array.isArray(state.nutrition.customFoods)) state.nutrition.customFoods = [];
    if (!Array.isArray(state.nutrition.savedMeals)) state.nutrition.savedMeals = [];
    if (!state.nutrition.dailyLogs) state.nutrition.dailyLogs = {};
    if (!Array.isArray(state.inbodyScans)) state.inbodyScans = [];
    if (!state.nutrition.latestInbodySummary && state.inbodyScans.length && I && typeof I.analyzeInBodyScan === "function") {
      const latest = getLatestInBodyScan(state);
      if (latest) {
        const analysis = I.analyzeInBodyScan(latest, state.nutrition.profile || {});
        state.nutrition.latestInbodySummary = I.buildLatestSummary(latest, analysis, latest.id);
      }
    }
    if (!state.nutrition.target) {
      const latest = getLatestInBodyScan(state);
      const bmrOverride = latest?.metrics?.bmr_kcal || state.nutrition.latestInbodySummary?.bmr_kcal || null;
      state.nutrition.target = N.calculateNutritionTarget(state.nutrition.profile, "recomp", {
        inbodyBmr: bmrOverride,
      });
    }
    return state.nutrition;
  }

  function getAllFoods(state) {
    const base =
      Array.isArray(uiState.foodsCache) && uiState.foodsCache.length
        ? uiState.foodsCache
        : (Seed && Seed.SEED_FOODS) || [];
    const custom = (state.nutrition && state.nutrition.customFoods) || [];
    const map = new Map();
    base.forEach((f) => f && f.id && map.set(f.id, f));
    custom.forEach((f) => f && f.id && map.set(f.id, f));
    return Array.from(map.values());
  }

  async function refreshFoodsCache(ctx) {
    if (!window.FitFirebaseSync || typeof window.FitFirebaseSync.loadFoodsCache !== "function") return;
    const loaded = await window.FitFirebaseSync.loadFoodsCache(false);
    if (Array.isArray(loaded) && loaded.length) {
      uiState.foodsCache = loaded;
    }
  }

  function getScheduledSessionsForDate(ctx, isoDate) {
    const state = ctx.getState();
    const [y, m, d] = isoDate.split("-").map(Number);
    const dayIdx = new Date(y, (m || 1) - 1, d || 1).getDay();
    const plan = ctx.getActivePlan ? ctx.getActivePlan() : state.plans && state.plans[0];
    if (!plan || !plan.schedule) return [];
    const ids = plan.schedule[dayIdx] || [];
    return ids.map((id) => (state.sessions || []).find((s) => s.id === id)).filter(Boolean);
  }

  function getOrCreateDailyLog(ctx, isoDate) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    if (!nut.dailyLogs[isoDate]) {
      nut.dailyLogs[isoDate] = N.createEmptyDailyLog(isoDate);
    }
    const log = nut.dailyLogs[isoDate];
    const sessions = getScheduledSessionsForDate(ctx, isoDate);
    const actualWorkouts = getActualWorkoutsForDate(state, isoDate);
    log.workout_sync = N.evaluateWorkoutSync(sessions, {
      reduceOnRest: Boolean(nut.reduceOnRest),
      actualWorkouts,
      weightKg: nut.profile && nut.profile.weight_kg,
    });
    log.totals = N.calculateDailyTotals(log.meals);
    return log;
  }

  function persistDailyLog(ctx, isoDate, log) {
    log.totals = N.calculateDailyTotals(log.meals);
    ctx.save();
    if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveDailyLog === "function") {
      window.FitFirebaseSync.saveDailyLog(isoDate, log);
    }
  }

  // =========================================================================
  // SVG HELPERS: Macro Ring & InBody Trend Chart
  // =========================================================================
  function renderMacroRingSvg(eaten, target) {
    const safeTarget = Math.max(1, Number(target) || 2000);
    const pct = Math.min(1, Math.max(0, (Number(eaten) || 0) / safeTarget));
    const remaining = Math.round(safeTarget - (Number(eaten) || 0));
    const r = 52;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - pct);
    const over = remaining < 0;
    const strokeCol = over ? "#f43f5e" : "var(--accent)";
    return `
      <div class="macro-ring-wrap">
        <svg viewBox="0 0 128 128" width="128" height="128" class="macro-ring-svg" aria-label="Calories progress">
          <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="11"/>
          <circle cx="64" cy="64" r="${r}" fill="none" stroke="${strokeCol}" stroke-width="11"
            stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
            transform="rotate(-90 64 64)"/>
        </svg>
        <div class="macro-ring-center">
          <strong class="macro-ring-num ${over ? "is-over" : ""}">${over ? `+${Math.abs(remaining)}` : remaining}</strong>
          <span class="macro-ring-lbl">${esc(over ? tr("nut.kcalOver") : tr("nut.kcalLeft"))}</span>
          <span class="macro-ring-sub">${Math.round(eaten)} / ${safeTarget}</span>
        </div>
      </div>
    `;
  }

  function renderInBodyTrendSvg(scans, metric) {
    const sorted = [...scans]
      .filter((s) => s && s.metrics && s.metrics[metric] != null)
      .sort((a, b) => String(a.scan_date).localeCompare(String(b.scan_date)));

    if (sorted.length < 2) {
      return `<div class="empty-inline small muted">${esc(tr("ib.needTwoScans"))}</div>`;
    }

    const vals = sorted.map((s) => Number(s.metrics[metric]));
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(0.5, maxV - minV);
    const pad = span * 0.2;
    const lo = minV - pad;
    const hi = maxV + pad;

    const W = 320;
    const H = 128;
    const pL = 36;
    const pR = 14;
    const pT = 16;
    const pB = 26;
    const colorMap = { weight_kg: "#38bdf8", smm_kg: "#a3e635", pbf_pct: "#f97316" };
    const unitMap = { weight_kg: "kg", smm_kg: "kg", pbf_pct: "%" };
    const col = colorMap[metric] || "#a3e635";

    const pts = sorted.map((s, idx) => {
      const x = pL + (idx / Math.max(1, sorted.length - 1)) * (W - pL - pR);
      const y = pT + (1 - (Number(s.metrics[metric]) - lo) / (hi - lo)) * (H - pT - pB);
      return { x, y, v: Number(s.metrics[metric]), d: String(s.scan_date).slice(5) };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(H - pB).toFixed(1)} L${pts[0].x.toFixed(1)},${(H - pB).toFixed(1)} Z`;

    return `
      <svg viewBox="0 0 ${W} ${H}" class="inbody-chart-svg" role="img" aria-label="InBody trend chart">
        <defs>
          <linearGradient id="inbodyGrad-${metric}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${col}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="${col}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <line x1="${pL}" y1="${pT}" x2="${W - pR}" y2="${pT}" stroke="var(--border)" stroke-dasharray="3 3"/>
        <line x1="${pL}" y1="${H - pB}" x2="${W - pR}" y2="${H - pB}" stroke="var(--border)"/>
        <text x="${pL - 6}" y="${pT + 4}" text-anchor="end" font-size="9.5" fill="var(--text-dim)">${maxV.toFixed(1)}</text>
        <text x="${pL - 6}" y="${H - pB}" text-anchor="end" font-size="9.5" fill="var(--text-dim)">${minV.toFixed(1)}</text>
        <path d="${areaPath}" fill="url(#inbodyGrad-${metric})"/>
        <path d="${linePath}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        ${pts
          .map(
            (p) => `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${col}" stroke="var(--surface)" stroke-width="2"/>
          <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--text)">${p.v}${unitMap[metric]}</text>
          <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9" fill="var(--text-dim)">${esc(p.d)}</text>
        `
          )
          .join("")}
      </svg>
    `;
  }

  // =========================================================================
  // HOME / PLAN COMPACT WIDGET
  // =========================================================================
  function renderHomeWidgetHtml(ctx) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    const today = Storage.todayIsoDate();
    const log = getOrCreateDailyLog(ctx, today);
    const effective = N.applyDynamicMacroSync(nut.target, log.workout_sync);
    const eco = N.getEcoStatus(log.totals.co2e_kg);
    const pct = Math.min(100, Math.round((log.totals.calories / Math.max(1, effective.daily_calorie_target)) * 100));
    const goalLabel = N.getGoalLabel(nut.target.goal);
    const activeAlerts = (nut.latestInbodySummary?.active_alerts || []).filter((a) => a && a.applied !== false);
    const alertCount = activeAlerts.length;
    const alertNames = activeAlerts
      .map((a) => {
        const raw = alertField(a, "title") || "";
        return raw.replace(/\s*\(.*?\)\s*/g, "").trim();
      })
      .filter(Boolean)
      .slice(0, 2)
      .join(" · ");

    const pPct = Math.min(100, Math.round((log.totals.protein_g / Math.max(1, effective.protein_g)) * 100));
    const cPct = Math.min(100, Math.round((log.totals.carbs_g / Math.max(1, effective.carbs_g)) * 100));

    return `
      <div class="card nutrition-home-widget compact-plan-card">
        <div class="flex-between" style="gap:10px;align-items:center">
          <button type="button" class="home-nut-clickable" id="home-open-nutrition" title="${esc(isVi() ? "Mở chi tiết dinh dưỡng" : "Open full nutrition log")}">
            <div class="flex-row" style="gap:6px;align-items:center;flex-wrap:wrap">
              <strong class="small">${esc(tr("home.nutTitle"))}</strong>
              <span class="nut-goal-chip">${esc(goalLabel)}</span>
            </div>
            <div class="nut-home-stats">
              <span class="nut-stat-k"><strong>${log.totals.calories}</strong>/${effective.daily_calorie_target} kcal</span>
              <span class="nut-stat-dot">•</span>
              <span class="nut-stat-p">P <strong>${log.totals.protein_g}</strong>/${effective.protein_g}g</span>
              <span class="nut-stat-dot">•</span>
              <span class="nut-stat-c">C <strong>${log.totals.carbs_g}</strong>/${effective.carbs_g}g</span>
            </div>
            <div class="nut-mini-bars">
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:var(--accent)"></div></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pPct}%;background:#38bdf8"></div></div>
              <div class="progress-track"><div class="progress-fill" style="width:${cPct}%;background:#eab308"></div></div>
            </div>
          </button>
          <div class="flex-row" style="gap:6px;flex-shrink:0">
            <button type="button" class="btn btn-secondary btn-sm" id="home-quick-ai-meal" title="${esc(tr("nut.aiQuickLogTitle"))}">✨ AI</button>
            <button type="button" class="btn btn-primary btn-sm" id="home-quick-log-meal">${esc(isVi() ? "+ Ghi bữa" : "+ Log")}</button>
          </div>
        </div>
        ${
          alertCount > 0
            ? `<button type="button" class="nut-home-alert-pill" id="home-open-inbody-alerts">
                 <span>⚠️</span>
                 <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${esc(isVi() ? `${alertCount} lưu ý InBody:` : `${alertCount} InBody tip${alertCount > 1 ? "s" : ""}:`)}</strong> ${esc(alertNames)}</span>
                 <span style="opacity:0.7;flex-shrink:0">→</span>
               </button>`
            : ""
        }
      </div>
    `;
  }

  function guessCurrentMealSlotId() {
    const h = new Date().getHours();
    if (h < 10) return "breakfast";
    if (h < 14) return "lunch";
    if (h < 17) return "snack";
    if (h < 21) return "dinner";
    return "snack";
  }

  // =========================================================================
  // WORKOUT ALERT BANNER
  // =========================================================================
  function renderWorkoutAlertsBannerHtml(state, sessionMeta = {}) {
    const summary = state.nutrition && state.nutrition.latestInbodySummary;
    if (!summary) return "";
    const relevant = I.getAlertsForWorkout(summary, sessionMeta);
    if (!relevant.length) return "";

    return `
      <div class="inbody-wo-alerts">
        ${relevant
          .map(
            (a) => `
          <div class="inbody-wo-alert sev-${esc(a.severity || "medium")}">
            <div class="flex-between" style="gap:6px">
              <strong class="small">🩺 InBody: ${esc(alertField(a, "title"))}</strong>
              ${alertField(a, "note_badge") ? `<span class="badge badge-accent" style="font-size:9.5px">${esc(alertField(a, "note_badge"))}</span>` : ""}
            </div>
            <div class="small" style="margin-top:3px;line-height:1.4"><strong>${esc(tr("ib.rule"))}</strong> ${esc(alertField(a, "rule_text"))}</div>
            ${
              Array.isArray(a.suggested_exercises) && a.suggested_exercises.length
                ? `<div class="inbody-ex-chips">${a.suggested_exercises.map((ex) => `<span class="chip-mini">${esc(ex)}</span>`).join("")}</div>`
                : ""
            }
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  // =========================================================================
  // MAIN NUTRITION VIEW (Clean Meal & Macro Logger ONLY — no duplicate Goal/InBody tabs)
  // =========================================================================
  function renderNutritionView(container, ctx) {
    refreshFoodsCache(ctx);
    const state = ctx.getState();
    ensureNutritionState(state);

    container.innerHTML = `<section class="view-section nutrition-section">${renderDashboardHtml(ctx)}</section>`;
    bindDashboardEvents(container, ctx);

    if (typeof ctx.enhanceSelects === "function") {
      ctx.enhanceSelects(container);
    }
  }

  // -------------------------------------------------------------------------
  // SUB-VIEW 1: Daily Nutrition Dashboard & Meal Logger
  // -------------------------------------------------------------------------
  function renderDashboardHtml(ctx) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    const dateStr = uiState.selectedDate;
    const prevDate = shiftDate(dateStr, -1);
    const log = getOrCreateDailyLog(ctx, dateStr);
    const prevLog = nut.dailyLogs[prevDate] || null;
    const effective = N.applyDynamicMacroSync(nut.target, log.workout_sync);
    const totals = log.totals;
    const showEco = isEcoEnabled(state);
    const eco = N.getEcoStatus(totals.co2e_kg);
    const goalInfo = N.GOALS[nut.target.goal] || N.GOALS.recomp;
    const goalLabel = N.getGoalLabel(nut.target.goal);
    const foods = getAllFoods(state);
    const foodMap = new Map(foods.map((f) => [f.id, f]));

    const macroBar = (label, cur, tgt, color) => {
      const pct = Math.min(100, Math.round(((Number(cur) || 0) / Math.max(1, Number(tgt) || 1)) * 100));
      const over = cur > tgt * 1.05;
      return `
        <div class="macro-bar-row">
          <div class="flex-between small">
            <span class="bold">${label}</span>
            <span><strong style="${over ? "color:var(--danger)" : ""}">${cur}g</strong> <span class="dim">/ ${tgt}g</span></span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${over ? "var(--danger)" : color}"></div></div>
        </div>
      `;
    };

    const isActualSync = log.workout_sync.source === "actual";
    const rawDetail = log.workout_sync.detail || "";
    const detailAlreadyInTitle = rawDetail && String(log.workout_sync.workout_title || "").includes("km") && rawDetail.includes("km") && !rawDetail.includes("•");
    const actualDetail = rawDetail && !detailAlreadyInTitle ? ` (${rawDetail})` : "";
    const syncBanner =
      log.workout_sync.intensity === "rest"
        ? `<div class="workout-sync-banner is-rest">
            <span>🛌</span>
            <div style="flex:1;min-width:0">
              <strong class="small">${esc(isVi() ? "Ngày nghỉ" : "Rest Day")}</strong>
              <span class="small">${
                log.workout_sync.extra_kcal !== 0
                  ? ` → ${log.workout_sync.extra_kcal} kcal Carbs (${log.workout_sync.extra_carbs_g}g)`
                  : ` • ${esc(isVi() ? "Gợi ý: có thể bật -100 kcal Carbs ở Mục tiêu" : "Tip: enable -100 kcal Carbs in Goals")}`
              }</span>
            </div>
          </div>`
        : log.workout_sync.extra_kcal !== 0
          ? `<div class="workout-sync-banner is-boost">
              <span>${isActualSync ? "⚡" : "🔥"}</span>
              <div style="flex:1;min-width:0">
                <strong class="small">${isActualSync ? (isVi() ? "Đã tập: " : "Logged: ") : ""}${esc(log.workout_sync.workout_title)}${esc(actualDetail)}</strong>
                <span class="small"> → +${log.workout_sync.extra_kcal} kcal Carbs (+${log.workout_sync.extra_carbs_g}g)</span>
              </div>
            </div>`
          : `<div class="workout-sync-banner is-neutral">
              <span>${isActualSync ? "✓" : "📅"}</span>
              <span class="small">${isActualSync ? (isVi() ? "Đã tập: " : "Logged: ") : ""}${esc(log.workout_sync.workout_title)}${esc(actualDetail)} • ${esc(tr("nut.targetBase", { goal: goalLabel }))}</span>
            </div>`;

    const ecoPct = Math.min(100, Math.round((totals.co2e_kg / 7.5) * 100));

    const mealsHtml = N.MEAL_SLOTS.map((slot) => {
      const slotLabel = N.getMealSlotLabel(slot);
      const items = Array.isArray(log.meals[slot.id]) ? log.meals[slot.id] : [];
      const slotKcal = Math.round(items.reduce((s, it) => s + (Number(it.kcal) || 0), 0));
      const slotCo2 = Math.round(items.reduce((s, it) => s + (Number(it.co2e) || 0), 0) * 100) / 100;
      const canCopy = prevLog && Array.isArray(prevLog.meals[slot.id]) && prevLog.meals[slot.id].length > 0;

      const itemsHtml = items.length
        ? items
            .map((it, idx) => {
              const foodObj = foodMap.get(it.food_id);
              const swaps = showEco && foodObj ? N.findSmartSwaps(foodObj, it.weight_g, foods, 1) : [];
              const swap = swaps[0];
              const itemEco = N.getEcoStatus(it.co2e);
              const dispName = loggedItemName(it, foodMap);
              return `
                <div class="meal-item-row">
                  <div style="min-width:0;flex:1">
                    <button type="button" class="meal-item-edit-btn" data-edit-meal="${slot.id}:${idx}" title="${esc(isVi() ? "Chạm để sửa khối lượng (g)" : "Tap to edit portion weight")}">
                      <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
                        <strong class="small">${esc(dispName)}</strong>
                        <span class="meal-gram-pill">${it.weight_g}g ✎</span>
                        ${showEco ? `<span class="eco-dot eco-${itemEco.status}" title="${it.co2e} kg CO₂e"></span>` : ""}
                      </div>
                      <div class="small muted">${it.kcal} kcal • P ${it.p}g • C ${it.c}g • F ${it.f}g${showEco ? ` • <span style="color:${itemEco.color}">${Number(it.co2e).toFixed(2)} kg CO₂e</span>` : ""}</div>
                    </button>
                    ${
                      swap
                        ? `<button type="button" class="smart-swap-chip" data-swap-meal="${slot.id}:${idx}:${esc(swap.food.id)}:${swap.weight_g}">
                            🌱 ${tr("nut.swapChip", { w: swap.weight_g, name: esc(foodDisplayName(swap.food)), p: swap.item.p, saved: swap.saved_co2e.toFixed(2) })}
                          </button>`
                        : ""
                    }
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm" data-del-meal="${slot.id}:${idx}" aria-label="Remove item">✕</button>
                </div>
              `;
            })
            .join("")
        : `<div class="small dim" style="padding:6px 0">${esc(tr("nut.noItems"))}</div>`;

      return `
        <div class="card meal-card">
          <div class="flex-between" style="margin-bottom:8px;gap:8px;align-items:flex-start">
            <div style="min-width:0;flex:1">
              <strong class="small" style="display:block">${slot.icon} ${esc(slotLabel)}</strong>
              <span class="small dim" style="display:block;margin-top:1px">${slotKcal} kcal${showEco && slotCo2 > 0 ? ` • ${slotCo2} kg CO₂e` : ""}</span>
            </div>
            <div class="flex-row" style="gap:5px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end">
              ${items.length > 0 ? `<button type="button" class="btn btn-ghost btn-sm" data-save-combo="${slot.id}" title="${isVi() ? "Lưu thành combo bữa ăn" : "Save as reusable meal combo"}">★ ${isVi() ? "Lưu" : "Save"}</button>` : ""}
              ${canCopy ? `<button type="button" class="btn btn-ghost btn-sm" data-copy-meal="${slot.id}">${esc(tr("nut.copyYesterday"))}</button>` : ""}
              <button type="button" class="btn btn-secondary btn-sm" data-add-meal="${slot.id}">${esc(tr("nut.addFood"))}</button>
            </div>
          </div>
          <div class="meal-items-list">${itemsHtml}</div>
        </div>
      `;
    }).join("");

    return `
      <div class="date-switcher card-flat">
        <button type="button" class="btn btn-ghost btn-sm" id="nut-prev-day">←</button>
        <strong class="small">${esc(formatDateLabel(dateStr))}</strong>
        <button type="button" class="btn btn-ghost btn-sm" id="nut-next-day">→</button>
      </div>

      ${syncBanner}

      <div class="card macro-dashboard-card">
        <div class="macro-dashboard-grid">
          ${renderMacroRingSvg(totals.calories, effective.daily_calorie_target)}
          <div class="macro-bars-col">
            <div class="flex-between" style="margin-bottom:6px;gap:6px">
              <button type="button" class="badge goal-edit-pill" id="nut-open-goal-setup" style="color:${goalInfo.color};border-color:${goalInfo.color}44;cursor:pointer" title="${esc(isVi() ? "Chạm để đổi mục tiêu tập (Siết / Tăng cơ / Tái cấu trúc)" : "Tap to change Cutting / Recomp / Bulk goal")}">${esc(goalLabel)} ✎</button>
              <span class="small dim">${totals.calories} / ${effective.daily_calorie_target} kcal</span>
            </div>
            ${macroBar("Protein", totals.protein_g, effective.protein_g, "#38bdf8")}
            ${macroBar("Carbs", totals.carbs_g, effective.carbs_g, "#eab308")}
            ${macroBar("Fat", totals.fat_g, effective.fat_g, "#f97316")}
          </div>
        </div>
      </div>

      <div style="margin-top:4px;display:flex;flex-direction:column;gap:8px">
        <div>
          <h3 class="section-title" style="margin:0">${esc(tr("nut.mealLogTitle"))}</h3>
          <p class="section-sub" style="margin:2px 0 0">${esc(tr("nut.mealLogSub"))}</p>
        </div>
        <div class="flex-row" style="gap:8px">
          <button type="button" class="btn btn-primary btn-sm" id="nut-ai-quick-log" style="flex:1">${esc(tr("nut.aiQuickLogBtn"))}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="nut-new-custom-food" style="flex:1">${esc(tr("nut.newCustomFood"))}</button>
        </div>
      </div>
      ${mealsHtml}
    `;
  }

  // =========================================================================
  // REPORT TAB: Carbon Footprint & Eco-Score Card
  // =========================================================================
  function renderEcoReportCardHtml(state) {
    if (!isEcoEnabled(state)) return "";
    const nut = ensureNutritionState(state);
    const today = Storage.todayIsoDate();
    const logs = nut.dailyLogs || {};
    const todayLog = logs[today];
    const todayCo2 = todayLog ? Number((todayLog.totals || N.calculateDailyTotals(todayLog.meals)).co2e_kg) || 0 : 0;
    const todayKm = Math.round((todayCo2 / (N.ECO_THRESHOLDS?.motorbikeKgPerKm || 0.114)) * 10) / 10;

    // 7-day average across logged days
    let weekSum = 0;
    let weekDays = 0;
    for (let i = 0; i < 7; i++) {
      const d = shiftDate(today, -i);
      const dl = logs[d];
      if (!dl || !dl.meals) continue;
      const tot = N.calculateDailyTotals(dl.meals);
      if (tot.calories > 0 || tot.co2e_kg > 0) {
        weekSum += tot.co2e_kg;
        weekDays += 1;
      }
    }
    const avgCo2 = weekDays > 0 ? Math.round((weekSum / weekDays) * 100) / 100 : todayCo2;
    const eco = N.getEcoStatus(todayCo2);
    const ecoPct = Math.min(100, Math.round((todayCo2 / 7.5) * 100));

    const ecoTip =
      eco.status === "red"
        ? isVi()
          ? "Phát thải hôm nay cao. Đổi 1 bữa thịt đỏ sang ức gà, cá, trứng hoặc đậu giúp giảm tới 80% CO₂e mà vẫn đủ Protein."
          : "High impact today. Swapping 1 red-meat meal for chicken, fish, eggs, or lentils cuts CO₂e by up to 80% with the same protein."
        : eco.status === "yellow"
          ? isVi()
            ? "Mức trung bình. Chọn nguồn đạm xanh (gà, cá, đậu) cho bữa tiếp theo để về vùng xanh."
            : "Moderate impact. Pick a lighter protein (chicken, fish, tofu, or eggs) next to stay in green."
          : todayCo2 > 0
            ? isVi()
              ? "Tuyệt vời! Thực đơn hôm nay thân thiện với môi trường."
              : "Great job! Today's meals keep emissions low."
            : "";

    return `
      <div class="card eco-score-card eco-border-${eco.status}">
        <div class="flex-between" style="gap:8px;flex-wrap:wrap">
          <div>
            <div class="small dim bold">${esc(tr("nut.ecoHeader"))}</div>
            <div class="flex-row" style="gap:8px;align-items:baseline;margin-top:2px">
              <strong style="font-size:22px">${todayCo2.toFixed(2)} <span class="small muted">kg CO₂e</span></strong>
              <span class="eco-pill eco-${eco.status}">${esc(eco.label)}</span>
            </div>
          </div>
          <div class="eco-equiv">
            <span style="font-size:18px">🛵</span>
            <span class="small muted">${esc(tr("nut.ecoEquiv", { km: todayKm }))}</span>
          </div>
        </div>
        <div class="eco-meter">
          <div class="eco-meter-fill eco-bg-${eco.status}" style="width:${ecoPct}%"></div>
          <span class="eco-tick" style="left:40%" title="3.0 kg">3.0</span>
          <span class="eco-tick" style="left:73%" title="5.5 kg">5.5</span>
        </div>
        <div class="flex-between small dim" style="margin-top:14px;gap:8px;flex-wrap:wrap">
          <span>${esc(tr("nut.ecoLegend"))}</span>
          ${weekDays > 0 ? `<span>${isVi() ? `TB ${weekDays} ngày` : `${weekDays}d avg`}: <strong>${avgCo2.toFixed(2)} kg</strong></span>` : ""}
        </div>
        ${ecoTip ? `<div class="small" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:${eco.status === "red" ? "rgba(244,63,94,0.09)" : eco.status === "yellow" ? "rgba(234,179,8,0.09)" : "rgba(34,197,94,0.09)"};color:${eco.status === "red" ? "#f43f5e" : eco.status === "yellow" ? "#ca8a04" : "#16a34a"}">💡 ${esc(ecoTip)}</div>` : ""}
      </div>
    `;
  }

  function bindDashboardEvents(container, ctx) {
    const state = ctx.getState();
    const dateStr = uiState.selectedDate;
    const log = getOrCreateDailyLog(ctx, dateStr);
    const foods = getAllFoods(state);

    container.querySelector("#nut-prev-day").onclick = () => {
      uiState.selectedDate = shiftDate(dateStr, -1);
      renderNutritionView(container, ctx);
    };
    container.querySelector("#nut-next-day").onclick = () => {
      uiState.selectedDate = shiftDate(dateStr, 1);
      renderNutritionView(container, ctx);
    };
    const scanBtn = container.querySelector("#nut-quick-scan");
    if (scanBtn) scanBtn.onclick = () => openInBodyScanModal(ctx, () => renderNutritionView(container, ctx));
    const goalPillBtn = container.querySelector("#nut-open-goal-setup");
    if (goalPillBtn) goalPillBtn.onclick = () => openGoalSetupModal(ctx, () => renderNutritionView(container, ctx));
    const aiLogBtn = container.querySelector("#nut-ai-quick-log");
    if (aiLogBtn) aiLogBtn.onclick = () => openAiQuickLogModal(ctx, dateStr, () => renderNutritionView(container, ctx));
    const customBtn = container.querySelector("#nut-new-custom-food");
    if (customBtn) customBtn.onclick = () => openCustomFoodModal(ctx, () => renderNutritionView(container, ctx));

    container.querySelectorAll("[data-add-meal]").forEach((btn) => {
      btn.onclick = () => openAddFoodModal(ctx, btn.dataset.addMeal, dateStr, () => renderNutritionView(container, ctx));
    });
    container.querySelectorAll("[data-save-combo]").forEach((btn) => {
      btn.onclick = () => {
        const slotId = btn.dataset.saveCombo;
        const items = Array.isArray(log.meals[slotId]) ? log.meals[slotId] : [];
        if (!items.length) return;
        const slotObj = N.MEAL_SLOTS.find((s) => s.id === slotId);
        const defName = `${slotObj ? N.getMealSlotLabel(slotObj) : "Meal"} Combo`;
        ctx.openModal(
          `
          <div class="modal-header">
            <h3 class="modal-title">★ ${isVi() ? "Lưu Combo bữa ăn" : "Save Meal Combo"}</h3>
            <button type="button" class="icon-btn" data-close-modal>✕</button>
          </div>
          <div class="modal-body" style="gap:10px">
            <div class="small muted">${isVi() ? `Lưu ${items.length} món để thêm nhanh 1 chạm vào các ngày sau.` : `Save ${items.length} item(s) for 1-tap logging on future days.`}</div>
            <div class="form-group">
              <label class="form-label">${isVi() ? "Tên combo" : "Combo Name"}</label>
              <input type="text" id="sc-name" class="text-input" value="${esc(defName)}" placeholder="${isVi() ? "VD: Bữa sáng chuẩn" : "e.g., High-Protein Breakfast"}"/>
            </div>
          </div>
          <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="btn btn-secondary" data-close-modal>${isVi() ? "Hủy" : "Cancel"}</button>
            <button type="button" class="btn btn-primary" id="sc-save">${isVi() ? "Lưu combo" : "Save Combo"}</button>
          </div>
          `,
          (root) => {
            const nameIn = root.querySelector("#sc-name");
            root.querySelector("#sc-save").onclick = () => {
              const name = (nameIn && nameIn.value.trim()) || defName;
              const nut = ensureNutritionState(state);
              nut.savedMeals.unshift({
                id: Storage.uid("combo"),
                name,
                items: items.map((it) => ({
                  food_id: it.food_id,
                  name: it.name,
                  weight_g: it.weight_g,
                  kcal: it.kcal,
                  p: it.p,
                  c: it.c,
                  f: it.f,
                  co2e: it.co2e || 0,
                })),
              });
              ctx.save();
              ctx.closeModal();
              ctx.toast(isVi() ? `Đã lưu combo "${name}"` : `Saved combo "${name}"`);
            };
          },
          { isDialog: true }
        );
      };
    });
    container.querySelectorAll("[data-copy-meal]").forEach((btn) => {
      btn.onclick = () => {
        const slotId = btn.dataset.copyMeal;
        const prevLog = state.nutrition.dailyLogs[shiftDate(dateStr, -1)];
        if (!prevLog || !Array.isArray(prevLog.meals[slotId])) return;
        const copied = prevLog.meals[slotId].map((it) => ({ ...it, item_id: Storage.uid("meal") }));
        log.meals[slotId] = [...(log.meals[slotId] || []), ...copied];
        persistDailyLog(ctx, dateStr, log);
        renderNutritionView(container, ctx);
        ctx.toast(tr("nut.toastCopied", { count: copied.length }));
      };
    });
    container.querySelectorAll("[data-edit-meal]").forEach((btn) => {
      btn.onclick = () => {
        const [slotId, idxStr] = btn.dataset.editMeal.split(":");
        openEditMealItemModal(ctx, slotId, Number(idxStr), dateStr, () => renderNutritionView(container, ctx));
      };
    });
    container.querySelectorAll("[data-del-meal]").forEach((btn) => {
      btn.onclick = () => {
        const [slotId, idxStr] = btn.dataset.delMeal.split(":");
        log.meals[slotId].splice(Number(idxStr), 1);
        persistDailyLog(ctx, dateStr, log);
        renderNutritionView(container, ctx);
      };
    });
    container.querySelectorAll("[data-swap-meal]").forEach((btn) => {
      btn.onclick = () => {
        const [slotId, idxStr, altFoodId, altWtStr] = btn.dataset.swapMeal.split(":");
        const altFood = foods.find((f) => f.id === altFoodId);
        if (!altFood) return;
        const oldItem = log.meals[slotId][Number(idxStr)];
        const newCalc = N.calculateFoodItem(altFood, Number(altWtStr));
        const saved = Math.max(0, Math.round(((Number(oldItem.co2e) || 0) - newCalc.co2e) * 100) / 100);
        log.meals[slotId][Number(idxStr)] = { item_id: oldItem.item_id || Storage.uid("meal"), ...newCalc };
        persistDailyLog(ctx, dateStr, log);
        renderNutritionView(container, ctx);
        ctx.toast(tr("nut.toastSwapped", { w: newCalc.weight_g, name: foodDisplayName(altFood), saved: saved.toFixed(2) }));
      };
    });
  }

  // -------------------------------------------------------------------------
  // MODAL: Edit Logged Food Portion (1-tap gram & serving adjustment)
  // -------------------------------------------------------------------------
  function openEditMealItemModal(ctx, slotId, idx, dateStr, onDone) {
    const state = ctx.getState();
    const log = getOrCreateDailyLog(ctx, dateStr);
    const items = Array.isArray(log.meals[slotId]) ? log.meals[slotId] : [];
    const item = items[idx];
    if (!item) return;

    const foods = getAllFoods(state);
    const foodMap = new Map(foods.map((f) => [f.id, f]));
    const foodObj = foodMap.get(item.food_id) || null;
    const dispName = loggedItemName(item, foodMap);
    const servings = foodObj && Seed && typeof Seed.getServingsForFood === "function" ? Seed.getServingsForFood(foodObj) : [];
    const baseW = Math.max(1, Number(item.weight_g) || 100);
    let weightG = baseW;

    const computeForWeight = (w) => {
      const safeW = Math.max(1, Math.round(Number(w) || 1));
      if (foodObj) return N.calculateFoodItem(foodObj, safeW);
      const ratio = safeW / baseW;
      return {
        food_id: item.food_id,
        name: item.name,
        weight_g: safeW,
        kcal: Math.round((Number(item.kcal) || 0) * ratio),
        p: Math.round((Number(item.p) || 0) * ratio * 10) / 10,
        c: Math.round((Number(item.c) || 0) * ratio * 10) / 10,
        f: Math.round((Number(item.f) || 0) * ratio * 10) / 10,
        co2e: Math.round((Number(item.co2e) || 0) * ratio * 100) / 100,
      };
    };

    const initialCalc = computeForWeight(weightG);

    ctx.openModal(
      `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${esc(isVi() ? "Chỉnh sửa khẩu phần" : "Edit Portion")}</h3>
            <p class="small muted" style="margin:2px 0 0">${esc(dispName)}</p>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="card-flat" id="em-macro-preview" style="text-align:center">
            <strong style="font-size:18px;color:var(--accent)">${initialCalc.kcal} kcal</strong>
            <div class="small muted" style="margin-top:3px">P ${initialCalc.p}g • C ${initialCalc.c}g • F ${initialCalc.f}g</div>
          </div>
          ${
            servings.length
              ? `<div class="chip-scroll">
                   ${servings
                     .map(
                       (sv) =>
                         `<button type="button" class="filter-chip ${Number(weightG) === Number(sv.g) ? "active" : ""}" data-em-serv="${sv.g}">${esc(sv.label)} (${sv.g}g)</button>`
                     )
                     .join("")}
                 </div>`
              : ""
          }
          <div class="form-group">
            <label class="form-label">${esc(tr("nut.weightLabel"))}</label>
            <input type="text" inputmode="none" readonly id="em-weight" class="text-input numpad-field" style="text-align:center;font-weight:700;font-size:16px" value="${weightG}"/>
          </div>
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn btn-secondary" data-close-modal>${esc(isVi() ? "Hủy" : "Cancel")}</button>
          <button type="button" class="btn btn-primary" id="em-save">${esc(isVi() ? "Cập nhật" : "Update")}</button>
        </div>
      `,
      (root) => {
        const wtIn = root.querySelector("#em-weight");
        const previewEl = root.querySelector("#em-macro-preview");
        const refreshPreview = (nextW) => {
          weightG = Math.max(1, Math.min(5000, Math.round(Number(nextW) || 1)));
          wtIn.value = String(weightG);
          const calc = computeForWeight(weightG);
          previewEl.innerHTML = `
            <strong style="font-size:18px;color:var(--accent)">${calc.kcal} kcal</strong>
            <div class="small muted" style="margin-top:3px">P ${calc.p}g • C ${calc.c}g • F ${calc.f}g</div>
          `;
          root.querySelectorAll("[data-em-serv]").forEach((b) => {
            b.classList.toggle("active", Number(b.dataset.emServ) === weightG);
          });
        };

        root.querySelectorAll("[data-em-serv]").forEach((b) => {
          b.onclick = () => refreshPreview(Number(b.dataset.emServ));
        });

        if (typeof ctx.openNumpad === "function") {
          wtIn.onclick = () =>
            ctx.openNumpad({
              label: tr("nut.weightLabel").replace(":", ""),
              value: String(weightG),
              unitSuffix: "g",
              allowDecimal: false,
              step: 10,
              inputEl: wtIn,
              onDone: (n) => refreshPreview(n),
            });
        } else {
          wtIn.removeAttribute("readonly");
          wtIn.setAttribute("type", "number");
          wtIn.oninput = () => refreshPreview(wtIn.value);
        }

        root.querySelector("#em-save").onclick = () => {
          const updated = computeForWeight(wtIn.value || weightG);
          log.meals[slotId][idx] = {
            item_id: item.item_id || Storage.uid("meal"),
            ...updated,
          };
          persistDailyLog(ctx, dateStr, log);
          ctx.closeModal();
          if (onDone) onDone();
          ctx.toast(isVi() ? `Đã cập nhật ${dispName} (${updated.weight_g}g)` : `Updated ${dispName} (${updated.weight_g}g)`);
        };
      },
      { isDialog: true }
    );
  }

  // -------------------------------------------------------------------------
  // MODAL: Add Food (Instant Cache Search + Live Smart Swap)
  // -------------------------------------------------------------------------
  function openAddFoodModal(ctx, slotId, dateStr, onDone) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    const showEco = isEcoEnabled(state);
    let activeSlotId = slotId || guessCurrentMealSlotId();
    const getActiveSlot = () => N.MEAL_SLOTS.find((s) => s.id === activeSlotId) || N.MEAL_SLOTS[0];
    const getActiveSlotLabel = () => N.getMealSlotLabel(getActiveSlot());
    const foods = getAllFoods(state);
    let selectedFood = null;
    let weightG = 150;
    let searchQ = "";
    let cat = "all";

    const buildSwapBoxHtml = (swaps) => {
      if (!showEco || !swaps.length) return "";
      return `
        <div class="small bold" style="color:#22c55e;margin-bottom:4px">${esc(tr("nut.swapModalTitle"))}</div>
        ${swaps
          .map(
            (sw) => `
          <button type="button" class="smart-swap-chip" data-af-swap="${esc(sw.food.id)}:${sw.weight_g}">
            ${tr("nut.swapModalChip", {
              w: sw.weight_g,
              name: esc(foodDisplayName(sw.food)),
              p: sw.item.p,
              co2: sw.item.co2e.toFixed(2),
              saved: sw.saved_co2e.toFixed(2),
            })}
          </button>
        `
          )
          .join("")}
      `;
    };

    const renderContent = (root) => {
      const listEl = root.querySelector("#af-list");
      const previewEl = root.querySelector("#af-preview");

      if (cat === "saved_combos") {
        const combos = nut.savedMeals || [];
        listEl.innerHTML = combos.length
          ? combos
              .map((cb) => {
                const cKcal = Math.round((cb.items || []).reduce((s, x) => s + (Number(x.kcal) || 0), 0));
                const cP = Math.round((cb.items || []).reduce((s, x) => s + (Number(x.p) || 0), 0));
                const summary = (cb.items || []).map((x) => `${x.name} (${x.weight_g}g)`).join(", ");
                return `
                  <div class="food-pick-row" style="justify-content:space-between;cursor:default">
                    <div style="min-width:0;flex:1;text-align:left">
                      <strong class="small">★ ${esc(cb.name)}</strong>
                      <div class="small muted">${cKcal} kcal • P ${cP}g • ${(cb.items || []).length} ${isVi() ? "món" : "items"}</div>
                      <div class="small dim" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(summary)}</div>
                    </div>
                    <div class="flex-row" style="gap:4px;flex-shrink:0">
                      <button type="button" class="btn btn-primary btn-sm" data-use-combo="${esc(cb.id)}">+ ${isVi() ? "Thêm" : "Add"}</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-del-combo="${esc(cb.id)}" aria-label="Delete combo">✕</button>
                    </div>
                  </div>`;
              })
              .join("")
          : `<div class="empty-inline small muted">${isVi() ? "Chưa có combo nào. Bấm ★ Lưu trên một bữa đã nhập để tạo combo dùng lại!" : "No saved combos yet. Tap ★ Save on any logged meal to reuse it in 1 tap!"}</div>`;

        listEl.querySelectorAll("[data-use-combo]").forEach((b) => {
          b.onclick = () => {
            const cb = (nut.savedMeals || []).find((x) => x.id === b.dataset.useCombo);
            if (!cb) return;
            const log = getOrCreateDailyLog(ctx, dateStr);
            const cloned = (cb.items || []).map((it) => ({ ...it, item_id: Storage.uid("meal") }));
            log.meals[activeSlotId] = [...(log.meals[activeSlotId] || []), ...cloned];
            persistDailyLog(ctx, dateStr, log);
            ctx.closeModal();
            if (onDone) onDone();
            ctx.toast(isVi() ? `Đã thêm combo "${cb.name}"` : `Added combo "${cb.name}"`);
          };
        });
        listEl.querySelectorAll("[data-del-combo]").forEach((b) => {
          b.onclick = () => {
            nut.savedMeals = (nut.savedMeals || []).filter((x) => x.id !== b.dataset.delCombo);
            ctx.save();
            renderContent(root);
          };
        });
        previewEl.innerHTML = "";
        return;
      }

      const filtered = N.searchFoods(foods, searchQ, cat);

      listEl.innerHTML = filtered.length
        ? filtered
            .map((f) => {
              const eco = N.getEcoStatus(f.per_100g.co2e);
              const isSel = selectedFood && selectedFood.id === f.id;
              return `
                <button type="button" class="food-pick-row ${isSel ? "active" : ""}" data-pick-food="${esc(f.id)}">
                  <div style="min-width:0;flex:1;text-align:left">
                    <div class="flex-row" style="gap:6px;align-items:center">
                      <strong class="small">${esc(foodDisplayName(f))}</strong>
                      ${showEco ? `<span class="eco-dot eco-${eco.status}"></span>` : ""}
                      ${f.is_custom ? `<span class="badge" style="font-size:9px">${esc(tr("nut.customBadge"))}</span>` : ""}
                    </div>
                    <div class="small dim">${f.per_100g.kcal} kcal • P ${f.per_100g.p} • C ${f.per_100g.c} • F ${f.per_100g.f}${showEco ? ` • ${f.per_100g.co2e} kg CO₂e/100g` : " /100g"}</div>
                  </div>
                  <span class="small bold" style="color:var(--accent)">${isSel ? "✓" : "+"}</span>
                </button>
              `;
            })
            .join("")
        : `<div class="empty-inline small muted">${esc(tr("nut.noFoodsFound"))}</div>`;

      listEl.querySelectorAll("[data-pick-food]").forEach((b) => {
        b.onclick = () => {
          selectedFood = foods.find((f) => f.id === b.dataset.pickFood) || null;
          if (selectedFood && Seed && typeof Seed.getServingsForFood === "function") {
            const presets = Seed.getServingsForFood(selectedFood);
            if (presets.length) weightG = presets[0].g;
          }
          renderContent(root);
        };
      });

      if (!selectedFood) {
        previewEl.innerHTML = `<div class="small muted" style="text-align:center">${esc(tr("nut.pickFoodHint"))}</div>`;
        return;
      }

      const calc = N.calculateFoodItem(selectedFood, weightG);
      const eco = N.getEcoStatus(calc.co2e);
      const swaps = showEco ? N.findSmartSwaps(selectedFood, weightG, foods, 2) : [];
      const servings = Seed && typeof Seed.getServingsForFood === "function" ? Seed.getServingsForFood(selectedFood) : [];

      previewEl.innerHTML = `
        <div class="af-selected-box">
          <div class="flex-between" style="gap:8px;margin-bottom:8px">
            <div>
              <strong class="small">${esc(foodDisplayName(selectedFood))}</strong>
              <div class="small muted">${calc.kcal} kcal • P ${calc.p}g • C ${calc.c}g • F ${calc.f}g</div>
            </div>
            ${showEco ? `<span class="eco-pill eco-${eco.status}">${calc.co2e.toFixed(2)} kg CO₂e</span>` : ""}
          </div>
          ${
            servings.length
              ? `<div class="chip-scroll" style="margin-bottom:8px">
                   ${servings
                     .map(
                       (sv) =>
                         `<button type="button" class="filter-chip ${Number(weightG) === Number(sv.g) ? "active" : ""}" data-af-serv="${sv.g}">${esc(sv.label)} (${sv.g}g)</button>`
                     )
                     .join("")}
                 </div>`
              : ""
          }
          <div class="flex-row" style="gap:8px;align-items:center">
            <label class="small bold" for="af-weight-in">${esc(tr("nut.weightLabel"))}</label>
            <input type="text" inputmode="none" readonly id="af-weight-in" class="text-input numpad-field" style="width:88px;padding:7px 10px;text-align:center" value="${weightG}"/>
            <button type="button" class="btn btn-primary btn-sm" id="af-confirm-add" style="flex:1">${esc(tr("nut.addToSlot", { slot: getActiveSlotLabel() }))}</button>
          </div>
          ${swaps.length ? `<div class="af-swap-box">${buildSwapBoxHtml(swaps)}</div>` : ""}
        </div>
      `;

      const bindSwapButtons = () => {
        previewEl.querySelectorAll("[data-af-swap]").forEach((sb) => {
          sb.onclick = () => {
            const [fid, wt] = sb.dataset.afSwap.split(":");
            selectedFood = foods.find((f) => f.id === fid) || selectedFood;
            weightG = Number(wt) || weightG;
            renderContent(root);
          };
        });
      };

      const wtIn = previewEl.querySelector("#af-weight-in");
      const updateLivePreview = (nextW) => {
        weightG = Math.max(1, Number(nextW) || 1);
        wtIn.value = String(weightG);
        const nextCalc = N.calculateFoodItem(selectedFood, weightG);
        const nextEco = N.getEcoStatus(nextCalc.co2e);
        const nextSwaps = N.findSmartSwaps(selectedFood, weightG, foods, 2);
        const macroEl = previewEl.querySelector(".af-selected-box .muted");
        if (macroEl) macroEl.textContent = `${nextCalc.kcal} kcal • P ${nextCalc.p}g • C ${nextCalc.c}g • F ${nextCalc.f}g`;
        const pillEl = previewEl.querySelector(".af-selected-box .eco-pill");
        if (pillEl) {
          pillEl.className = `eco-pill eco-${nextEco.status}`;
          pillEl.textContent = `${nextCalc.co2e.toFixed(2)} kg CO₂e`;
        }
        const swapBox = previewEl.querySelector(".af-swap-box");
        const html = buildSwapBoxHtml(nextSwaps);
        if (swapBox) {
          if (html) {
            swapBox.innerHTML = html;
            previewEl.querySelectorAll("[data-af-serv]").forEach((sb) => {
        sb.onclick = () => {
          const g = Number(sb.dataset.afServ) || weightG;
          updateLivePreview(g);
          previewEl.querySelectorAll("[data-af-serv]").forEach((x) => x.classList.toggle("active", Number(x.dataset.afServ) === g));
        };
      });
      bindSwapButtons();
          } else {
            swapBox.remove();
          }
        } else if (html) {
          const newBox = document.createElement("div");
          newBox.className = "af-swap-box";
          newBox.innerHTML = html;
          previewEl.querySelector(".af-selected-box").appendChild(newBox);
          previewEl.querySelectorAll("[data-af-serv]").forEach((sb) => {
        sb.onclick = () => {
          const g = Number(sb.dataset.afServ) || weightG;
          updateLivePreview(g);
          previewEl.querySelectorAll("[data-af-serv]").forEach((x) => x.classList.toggle("active", Number(x.dataset.afServ) === g));
        };
      });
      bindSwapButtons();
        }
      };
      if (typeof ctx.openNumpad === "function") {
        wtIn.onclick = () =>
          ctx.openNumpad({
            label: tr("nut.weightLabel").replace(":", ""),
            value: String(weightG),
            unitSuffix: "g",
            allowDecimal: false,
            step: 10,
            inputEl: wtIn,
            onDone: (n) => {
              const v = Math.max(1, Math.min(5000, Math.round(Number(n) || weightG)));
              updateLivePreview(v);
            },
          });
      } else {
        wtIn.removeAttribute("readonly");
        wtIn.setAttribute("type", "number");
        wtIn.oninput = () => updateLivePreview(wtIn.value);
      }
      previewEl.querySelectorAll("[data-af-serv]").forEach((sb) => {
        sb.onclick = () => {
          const g = Number(sb.dataset.afServ) || weightG;
          updateLivePreview(g);
          previewEl.querySelectorAll("[data-af-serv]").forEach((x) => x.classList.toggle("active", Number(x.dataset.afServ) === g));
        };
      });
      bindSwapButtons();

      previewEl.querySelector("#af-confirm-add").onclick = () => {
        const finalCalc = N.calculateFoodItem(selectedFood, Number(wtIn.value) || weightG);
        const log = getOrCreateDailyLog(ctx, dateStr);
        if (!Array.isArray(log.meals[activeSlotId])) log.meals[activeSlotId] = [];
        log.meals[activeSlotId].push({ item_id: Storage.uid("meal"), ...finalCalc });
        persistDailyLog(ctx, dateStr, log);
        ctx.closeModal();
        if (onDone) onDone();
        ctx.toast(tr("nut.toastAdded", { w: finalCalc.weight_g, name: foodDisplayName(selectedFood) }));
      };
    };

    const cats = Object.values((Seed && Seed.FOOD_CATEGORIES) || {});
    const initSlot = getActiveSlot();
    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title" id="af-modal-title">${initSlot.icon} ${esc(tr("nut.addToSlot", { slot: getActiveSlotLabel() }))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="chip-scroll" id="af-slot-bar" aria-label="${esc(isVi() ? "Chọn bữa ăn" : "Select meal slot")}">
          ${N.MEAL_SLOTS.map(
            (s) =>
              `<button type="button" class="filter-chip ${s.id === activeSlotId ? "active" : ""}" data-af-slot="${esc(s.id)}">${s.icon} ${esc(N.getMealSlotLabel(s))}</button>`
          ).join("")}
        </div>
        <input type="search" id="af-search" class="text-input" placeholder="${esc(tr("nut.searchPlaceholder"))}"/>
        <div class="chip-scroll">
          <button type="button" class="filter-chip active" data-af-cat="all">${esc(tr("nut.allCats"))}</button>
          <button type="button" class="filter-chip" data-af-cat="saved_combos">★ ${isVi() ? "Combo" : "Combos"} (${(nut.savedMeals || []).length})</button>
          ${cats.map((c) => `<button type="button" class="filter-chip" data-af-cat="${esc(c.id)}">${esc(catLabel(c))}</button>`).join("")}
        </div>
        <div id="af-list" class="food-pick-list"></div>
        <div id="af-preview"></div>
      </div>
      `,
      (root) => {
        root.querySelectorAll("[data-af-slot]").forEach((sb) => {
          sb.onclick = () => {
            activeSlotId = sb.dataset.afSlot;
            root.querySelectorAll("[data-af-slot]").forEach((x) => x.classList.toggle("active", x === sb));
            const s = getActiveSlot();
            const titleEl = root.querySelector("#af-modal-title");
            if (titleEl) titleEl.textContent = `${s.icon} ${tr("nut.addToSlot", { slot: getActiveSlotLabel() })}`;
            const confirmBtn = root.querySelector("#af-confirm-add");
            if (confirmBtn) confirmBtn.textContent = tr("nut.addToSlot", { slot: getActiveSlotLabel() });
          };
        });
        root.querySelector("#af-search").oninput = (e) => {
          searchQ = e.target.value;
          renderContent(root);
        };
        root.querySelectorAll("[data-af-cat]").forEach((cb) => {
          cb.onclick = () => {
            cat = cb.dataset.afCat;
            root.querySelectorAll("[data-af-cat]").forEach((x) => x.classList.toggle("active", x === cb));
            renderContent(root);
          };
        });
        renderContent(root);
      }
    );
  }

  function openCustomFoodModal(ctx, onDone) {
    const cats = Object.values((Seed && Seed.FOOD_CATEGORIES) || {});
    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(tr("nut.customFoodTitle"))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">${esc(tr("nut.foodName"))}</label>
          <input type="text" id="cf-name" class="text-input" placeholder="${esc(tr("nut.foodNamePh"))}"/>
        </div>
        <div class="form-group">
          <label class="form-label">${esc(tr("nut.foodCat"))}</label>
          <select id="cf-cat" class="select-input">
            ${cats.map((c) => `<option value="${esc(c.id)}">${esc(catLabel(c))}</option>`).join("")}
          </select>
        </div>
        <div class="small muted bold">${esc(tr("nut.per100g"))}</div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">kcal</label><input type="number" id="cf-kcal" class="text-input" value="150"/></div>
          <div class="form-group"><label class="form-label">CO₂e (kg/100g)</label><input type="number" id="cf-co2" class="text-input" step="0.01" value="0.50"/></div>
          <div class="form-group"><label class="form-label">Protein (g)</label><input type="number" id="cf-p" class="text-input" step="0.1" value="15"/></div>
          <div class="form-group"><label class="form-label">Carbs (g)</label><input type="number" id="cf-c" class="text-input" step="0.1" value="10"/></div>
          <div class="form-group"><label class="form-label">Fat (g)</label><input type="number" id="cf-f" class="text-input" step="0.1" value="5"/></div>
        </div>
        <button type="button" class="btn btn-primary btn-block" id="cf-save">${esc(tr("nut.saveFood"))}</button>
      </div>
      `,
      (root) => {
        if (typeof ctx.enhanceSelects === "function") {
          ctx.enhanceSelects(root);
        }
        root.querySelector("#cf-save").onclick = () => {
          const name = root.querySelector("#cf-name").value.trim();
          if (!name) {
            ctx.toast(tr("nut.toastEnterFood"));
            return;
          }
          const food = {
            id: Storage.uid("food-custom"),
            name,
            name_en: name,
            aliases: [],
            category: root.querySelector("#cf-cat").value,
            per_100g: {
              kcal: Number(root.querySelector("#cf-kcal").value) || 0,
              p: Number(root.querySelector("#cf-p").value) || 0,
              c: Number(root.querySelector("#cf-c").value) || 0,
              f: Number(root.querySelector("#cf-f").value) || 0,
              fiber: 0,
              co2e: Number(root.querySelector("#cf-co2").value) || 0,
            },
            is_custom: true,
            created_by: "local",
          };
          const state = ctx.getState();
          ensureNutritionState(state).customFoods.push(food);
          ctx.save();
          if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveCustomFood === "function") {
            window.FitFirebaseSync.saveCustomFood(food);
          }
          ctx.closeModal();
          if (onDone) onDone();
          ctx.toast(tr("nut.toastSavedFood", { name }));
        };
      }
    );
  }

  // -------------------------------------------------------------------------
  // SUB-VIEW 2: Nutrition Setup & Goal Calculator
  // -------------------------------------------------------------------------
  function renderSetupHtml(state) {
    const nut = ensureNutritionState(state);
    const p = nut.profile || {};
    const curGoal = (nut.target && nut.target.goal) || "recomp";
    const latestScan = getLatestInBodyScan(state);
    const suggested = nut.latestInbodySummary?.suggested_goal || null;
    const bmrOverride = latestScan?.metrics?.bmr_kcal || nut.latestInbodySummary?.bmr_kcal || null;
    const latestDate = latestScan?.scan_date || nut.latestInbodySummary?.scan_date || "";
    const latestWeight = latestScan?.metrics?.weight_kg ?? nut.latestInbodySummary?.weight_kg ?? null;
    const latestPbf = latestScan?.metrics?.pbf_pct ?? nut.latestInbodySummary?.pbf_pct ?? null;
    const hasInbody = Boolean(latestScan || nut.latestInbodySummary);
    const inbodyDiffers =
      hasInbody &&
      ((latestWeight != null && Number(p.weight_kg) !== Number(latestWeight)) ||
        (latestPbf != null && Number(p.body_fat_pct) !== Number(latestPbf)));
    const preview = N.calculateNutritionTarget(p, curGoal, { inbodyBmr: bmrOverride });
    const methodNames = {
      inbody: tr("setup.methodInbody"),
      katch_mcardle: tr("setup.methodKatch"),
      mifflin_st_jeor: tr("setup.methodMifflin"),
    };
    const subText = bmrOverride && latestDate
      ? tr("setup.subInbodyDate", { bmr: bmrOverride, date: formatDateLabel(latestDate) })
      : bmrOverride
        ? tr("setup.subInbody", { bmr: bmrOverride })
        : tr("setup.subAuto");

    return `
      <div class="card">
        <div class="flex-between" style="margin-bottom:10px;gap:8px;align-items:flex-start">
          <div style="min-width:0;flex:1">
            <h3 class="section-title">${esc(tr("setup.title"))}</h3>
            <p class="section-sub">${esc(subText)}</p>
          </div>
          ${
            hasInbody
              ? `<button type="button" class="btn ${inbodyDiffers ? "btn-primary" : "btn-secondary"} btn-sm" id="ns-sync-inbody-btn" style="flex-shrink:0">${esc(tr("setup.syncInbodyBtn"))}</button>`
              : ""
          }
        </div>
        ${
          inbodyDiffers && latestDate
            ? `<div class="small" style="color:var(--amber, #f59e0b);margin:-4px 0 8px">${esc(tr("setup.syncInbodyOutdated", { date: formatDateLabel(latestDate) }))}</div>`
            : ""
        }
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">${esc(tr("setup.weight"))}</label><input type="text" inputmode="none" readonly id="ns-weight" class="text-input numpad-field" value="${p.weight_kg ?? 74}"/></div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.height"))}</label><input type="text" inputmode="none" readonly id="ns-height" class="text-input numpad-field" value="${p.height_cm ?? 171}"/></div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.age"))}</label><input type="text" inputmode="none" readonly id="ns-age" class="text-input numpad-field" value="${p.age ?? 30}"/></div>
          <div class="form-group">
            <label class="form-label">${esc(tr("setup.gender"))}</label>
            <select id="ns-gender" class="select-input">
              <option value="male" ${p.gender !== "female" ? "selected" : ""}>${esc(tr("setup.male"))}</option>
              <option value="female" ${p.gender === "female" ? "selected" : ""}>${esc(tr("setup.female"))}</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.pbf"))}</label><input type="text" inputmode="none" readonly id="ns-pbf" class="text-input numpad-field" placeholder="17.2" value="${p.body_fat_pct ?? ""}"/></div>
          <div class="form-group" style="grid-column:1/-1">
            <label class="form-label">${esc(tr("setup.activity"))}</label>
            <select id="ns-activity" class="select-input">
              ${N.ACTIVITY_LEVELS.map((lv) => `<option value="${lv.value}" ${Number(p.activity_level) === lv.value ? "selected" : ""}>${esc(N.getActivityLabel(lv))}</option>`).join("")}
            </select>
          </div>
        </div>
        <label class="flex-row small" style="gap:8px;margin-top:8px;cursor:pointer">
          <input type="checkbox" id="ns-reduce-rest" ${nut.reduceOnRest ? "checked" : ""}/>
          <span>${tr("setup.reduceRest")}</span>
        </label>
      </div>

      <div class="section-header" style="margin-top:4px">
        <div>
          <h3 class="section-title">${esc(tr("setup.goalTitle"))}</h3>
          <p class="section-sub">${esc(tr("setup.goalSub"))}</p>
        </div>
      </div>
      <div class="goal-cards-grid">
        ${Object.values(N.GOALS)
          .map(
            (g) => `
          <button type="button" class="goal-card ${curGoal === g.id ? "active" : ""}" data-pick-goal="${g.id}" style="--goal-color:${g.color}">
            <div class="flex-between" style="width:100%">
              <strong class="small">${esc(N.getGoalLabel(g.id))}</strong>
              ${suggested === g.id ? `<span class="badge badge-accent" style="font-size:9px">${esc(tr("setup.inbodySuggested"))}</span>` : ""}
            </div>
            <span class="small muted">${esc(N.getGoalDesc(g.id))}</span>
            <span class="small dim" style="margin-top:4px">P: ${g.proteinRange[0]}–${g.proteinRange[1]} g/kg • Fat: ${Math.round(g.fatPct * 100)}%</span>
          </button>
        `
          )
          .join("")}
      </div>

      <div class="card setup-preview-card" id="ns-preview">
        <div class="flex-between" style="margin-bottom:10px">
          <strong class="small">${esc(tr("setup.previewTitle"))}</strong>
          <span class="badge">${esc(methodNames[preview.bmr_method] || preview.bmr_method)}</span>
        </div>
        <div class="mini-stat-grid-${isEcoEnabled(state) ? "4" : "3"}">
          <div class="mini-stat"><div class="mini-stat-label">BMR</div><div class="mini-stat-val">${preview.bmr_kcal}</div></div>
          <div class="mini-stat"><div class="mini-stat-label">TDEE</div><div class="mini-stat-val">${preview.tdee_kcal}</div></div>
          <div class="mini-stat"><div class="mini-stat-label">${esc(tr("setup.targetLabel"))}</div><div class="mini-stat-val" style="color:var(--accent)">${preview.daily_calorie_target}</div></div>
          ${isEcoEnabled(state) ? `<div class="mini-stat"><div class="mini-stat-label">${esc(tr("setup.ecoGreen"))}</div><div class="mini-stat-val" style="color:#22c55e">&lt; ${preview.co2e_green_target_kg}</div></div>` : ""}
        </div>
        <div class="macro-pill-row" style="margin-top:10px">
          <span class="macro-pill p">Protein <strong>${preview.protein_g}g</strong></span>
          <span class="macro-pill c">Carbs <strong>${preview.carbs_g}g</strong></span>
          <span class="macro-pill f">Fat <strong>${preview.fat_g}g</strong></span>
        </div>
        <button type="button" class="btn btn-primary btn-block" id="ns-save-btn" style="margin-top:12px">${esc(tr("setup.saveBtn"))}</button>
      </div>

      ${(() => {
        const bwLogs = [...(state.bodyWeightLogs || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const measLogs = [...(state.bodyMeasurements || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const latestBw = bwLogs[0] ? `${bwLogs[0].weight} kg` : (p.weight_kg ? `${p.weight_kg} kg` : "—");
        const latestWaist = measLogs[0] && measLogs[0].waist ? `${measLogs[0].waist} cm` : "—";
        return `
          <div class="card compact-plan-card" style="margin-top:12px">
            <div class="flex-between" style="gap:10px;align-items:center">
              <div style="min-width:0;flex:1">
                <strong class="small">📏 ${esc(isVi() ? "Cân nặng & Số đo cơ thể" : "Weight & Body Measurements")}</strong>
                <div class="small muted" style="margin-top:3px">
                  ${esc(isVi() ? "Cân nặng:" : "Weight:")} <strong>${esc(latestBw)}</strong> • ${esc(isVi() ? "Eo:" : "Waist:")} <strong>${esc(latestWaist)}</strong>
                </div>
              </div>
              <div class="flex-row" style="gap:6px;flex-shrink:0">
                <button type="button" class="btn btn-secondary btn-sm" id="ns-open-measure">${esc(isVi() ? "+ Đo" : "+ Measure")}</button>
                <button type="button" class="btn btn-ghost btn-sm" id="ns-open-report">${esc(isVi() ? "Biểu đồ →" : "Charts →")}</button>
              </div>
            </div>
          </div>
        `;
      })()}
    `;
  }

  function bindSetupEvents(container, ctx) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    let selectedGoal = (nut.target && nut.target.goal) || "recomp";

    const readProfile = () => ({
      weight_kg: Number(container.querySelector("#ns-weight").value) || 70,
      height_cm: Number(container.querySelector("#ns-height").value) || 170,
      age: Number(container.querySelector("#ns-age").value) || 30,
      gender: container.querySelector("#ns-gender").value,
      body_fat_pct: container.querySelector("#ns-pbf").value === "" ? null : Number(container.querySelector("#ns-pbf").value),
      activity_level: Number(container.querySelector("#ns-activity").value) || 1.55,
    });

    const updatePreview = () => {
      const p = readProfile();
      const bmrOverride = nut.latestInbodySummary?.bmr_kcal || null;
      const t = N.calculateNutritionTarget(p, selectedGoal, { inbodyBmr: bmrOverride });
      const prevEl = container.querySelector("#ns-preview");
      const vals = prevEl.querySelectorAll(".mini-stat-val");
      if (vals.length >= 3) {
        vals[0].textContent = t.bmr_kcal;
        vals[1].textContent = t.tdee_kcal;
        vals[2].textContent = t.daily_calorie_target;
      }
      prevEl.querySelector(".macro-pill.p strong").textContent = `${t.protein_g}g`;
      prevEl.querySelector(".macro-pill.c strong").textContent = `${t.carbs_g}g`;
      prevEl.querySelector(".macro-pill.f strong").textContent = `${t.fat_g}g`;
    };

    ["#ns-weight", "#ns-height", "#ns-age", "#ns-gender", "#ns-pbf", "#ns-activity"].forEach((sel) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener("input", updatePreview);
      if (el) el.addEventListener("change", updatePreview);
    });

    if (typeof ctx.openNumpad === "function") {
      const bindNum = (sel, opts) => {
        const el = container.querySelector(sel);
        if (!el) return;
        el.onclick = () =>
          ctx.openNumpad({
            label: opts.label,
            value: el.value || opts.fallback || "",
            unitSuffix: opts.unit || "",
            allowDecimal: Boolean(opts.decimal),
            step: opts.step || 1,
            inputEl: el,
            onDone: (n) => {
              const raw = String(n == null ? "" : n).trim();
              if (raw === "" && opts.optional) {
                el.value = "";
              } else {
                const v = Number(raw);
                if (isFinite(v)) {
                  const clamped = Math.max(opts.min, Math.min(opts.max, v));
                  el.value = opts.decimal ? String(Math.round(clamped * 10) / 10) : String(Math.round(clamped));
                }
              }
              updatePreview();
            },
          });
      };
      bindNum("#ns-weight", { label: tr("setup.weight"), unit: "kg", decimal: true, step: 0.5, min: 25, max: 300, fallback: "70" });
      bindNum("#ns-height", { label: tr("setup.height"), unit: "cm", decimal: false, step: 1, min: 100, max: 250, fallback: "170" });
      bindNum("#ns-age", { label: tr("setup.age"), unit: "", decimal: false, step: 1, min: 10, max: 110, fallback: "30" });
      bindNum("#ns-pbf", { label: tr("setup.pbf"), unit: "%", decimal: true, step: 0.5, min: 3, max: 65, optional: true, fallback: "17" });
    }

    container.querySelectorAll("[data-pick-goal]").forEach((btn) => {
      btn.onclick = () => {
        selectedGoal = btn.dataset.pickGoal;
        container.querySelectorAll("[data-pick-goal]").forEach((x) => x.classList.toggle("active", x === btn));
        updatePreview();
      };
    });

    const setupScanBtn = container.querySelector("#setup-scan-btn");
    if (setupScanBtn) {
      setupScanBtn.onclick = () =>
        openInBodyScanModal(ctx, () => renderNutritionView(container, ctx));
    }

    const syncInbodyBtn = container.querySelector("#ns-sync-inbody-btn");
    if (syncInbodyBtn) {
      syncInbodyBtn.onclick = () => {
        const latest = getLatestInBodyScan(state);
        const sum = nut.latestInbodySummary;
        const w = latest?.metrics?.weight_kg ?? sum?.weight_kg ?? null;
        const pbf = latest?.metrics?.pbf_pct ?? sum?.pbf_pct ?? null;
        const bmr = latest?.metrics?.bmr_kcal ?? sum?.bmr_kcal ?? null;
        const dateStr = latest?.scan_date || sum?.scan_date || "";

        if (w != null) nut.profile.weight_kg = w;
        if (pbf != null) nut.profile.body_fat_pct = pbf;
        if (latest && I && typeof I.analyzeInBodyScan === "function") {
          const prevAlerts = Array.isArray(nut.latestInbodySummary?.active_alerts) ? nut.latestInbodySummary.active_alerts : [];
          const appliedMap = new Map(prevAlerts.map((a) => [a.id, a.applied !== false]));
          const fresh = I.analyzeInBodyScan(latest, nut.profile || {});
          fresh.alerts = (fresh.alerts || []).map((a) => ({
            ...a,
            applied: appliedMap.has(a.id) ? appliedMap.get(a.id) : true,
          }));
          nut.latestInbodySummary = I.buildLatestSummary(latest, fresh, latest.id);
        }
        nut.target = N.calculateNutritionTarget(nut.profile, selectedGoal, { inbodyBmr: bmr });
        ctx.save();
        if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveUserNutritionDoc === "function") {
          window.FitFirebaseSync.saveUserNutritionDoc({
            profile: nut.profile,
            nutrition_target: nut.target,
            ...(nut.latestInbodySummary ? { latest_inbody_summary: nut.latestInbodySummary } : {}),
          });
        }
        ctx.toast(
          tr("setup.syncInbodyDone", {
            w: w ?? nut.profile.weight_kg,
            pbf: pbf ?? nut.profile.body_fat_pct ?? "—",
            date: dateStr ? formatDateLabel(dateStr) : "—",
          })
        );
        renderNutritionView(container, ctx);
      };
    }

    container.querySelector("#ns-save-btn").onclick = () => {
      const profile = readProfile();
      const latest = getLatestInBodyScan(state);
      const bmrOverride = latest?.metrics?.bmr_kcal || nut.latestInbodySummary?.bmr_kcal || null;
      nut.profile = profile;
      nut.reduceOnRest = container.querySelector("#ns-reduce-rest").checked;
      nut.target = N.calculateNutritionTarget(profile, selectedGoal, { inbodyBmr: bmrOverride });
      ctx.save();
      if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveUserNutritionDoc === "function") {
        window.FitFirebaseSync.saveUserNutritionDoc({
          profile: nut.profile,
          nutrition_target: nut.target,
        });
      }
      ctx.toast(tr("nut.toastSavedTarget", { kcal: nut.target.daily_calorie_target }));
      if (typeof ctx.onSetupSaved === "function") {
        ctx.onSetupSaved();
      } else {
        uiState.subTab = "dashboard";
        renderNutritionView(container, ctx);
      }
    };

    const measureBtn = container.querySelector("#ns-open-measure");
    if (measureBtn && typeof ctx.openBodyMeasurements === "function") {
      measureBtn.onclick = () => ctx.openBodyMeasurements(() => renderNutritionView(container, ctx));
    }
    const reportBtn = container.querySelector("#ns-open-report");
    if (reportBtn && typeof ctx.openReportOverview === "function") {
      reportBtn.onclick = () => ctx.openReportOverview();
    }
  }

  // -------------------------------------------------------------------------
  // SUB-VIEW 3: InBody Progress & Actionable Insights
  // -------------------------------------------------------------------------
  function renderInBodyProgressHtml(state) {
    const nut = ensureNutritionState(state);
    const scans = [...(state.inbodyScans || [])].sort((a, b) => String(b.scan_date).localeCompare(String(a.scan_date)));
    const latest = scans[0] || null;
    const prev = scans[1] || null;
    const delta = latest && prev ? I.computeScanDelta(latest, prev) : null;
    const summary = nut.latestInbodySummary;
    // Re-hydrate bilingual alert fields & newer segmental/delta rules for saved scans
    if (
      summary &&
      Array.isArray(summary.active_alerts) &&
      Array.isArray(state.inbodyScans) &&
      state.inbodyScans.length
    ) {
      const srcIdx = scans.findIndex((s) => s && s.id === summary.scan_id);
      const srcScan = srcIdx >= 0 ? scans[srcIdx] : scans[0];
      const srcPrev = srcIdx >= 0 ? scans[srcIdx + 1] || null : scans[1] || null;
      const needsHydrate = summary.active_alerts.some((a) => a && (!a.title_en || !Array.isArray(a.suggested_exercise_ids)));
      if (needsHydrate && srcScan && I && typeof I.analyzeInBodyScan === "function") {
        const appliedMap = new Map(summary.active_alerts.map((a) => [a.id, a.applied !== false]));
        const fresh = I.analyzeInBodyScan(srcScan, nut.profile || {}, srcPrev);
        summary.active_alerts = (fresh.alerts || []).map((a) => ({
          ...a,
          applied: appliedMap.has(a.id) ? appliedMap.get(a.id) : true,
        }));
      }
    }

    const fmtDelta = (val, unit, lowerBetter = false) => {
      if (val == null) return "";
      const sign = val > 0 ? "+" : "";
      const good = lowerBetter ? val < 0 : val > 0;
      const cls = val === 0 ? "dim" : good ? "delta-good" : "delta-warn";
      return `<span class="delta-badge ${cls}">${sign}${val}${unit}</span>`;
    };

    const alertsHtml =
      summary && Array.isArray(summary.active_alerts) && summary.active_alerts.length
        ? summary.active_alerts
            .map(
              (a, idx) => `
            <div class="card inbody-alert-card sev-${esc(a.severity || "medium")}">
              <div class="flex-between" style="gap:8px;align-items:flex-start">
                <div style="min-width:0;flex:1">
                  <strong class="small" style="display:block">${esc(alertField(a, "title"))}</strong>
                  ${alertField(a, "note_badge") ? `<span class="badge badge-accent" style="font-size:9.5px;margin-top:4px;display:inline-flex">${esc(alertField(a, "note_badge"))}</span>` : ""}
                </div>
                <button type="button" class="btn ${a.applied !== false ? "btn-primary" : "btn-secondary"} btn-sm" data-toggle-alert="${idx}" style="flex-shrink:0">
                  ${esc(a.applied !== false ? tr("ib.applied") : tr("ib.apply"))}
                </button>
              </div>
              <p class="small muted" style="margin:6px 0 4px">${esc(alertField(a, "message"))}</p>
              <div class="small" style="margin-bottom:6px"><strong>${esc(tr("ib.rule"))}</strong> ${esc(alertField(a, "rule_text"))}</div>
              ${renderSuggestedChipsHtml(a)}
            </div>
          `
            )
            .join("")
        : `<div class="card-flat small muted">${esc(tr("ib.noAlerts"))}</div>`;

    return `
      <div class="card">
        <div class="flex-between" style="gap:8px;flex-wrap:wrap">
          <div>
            <h3 class="section-title">${esc(tr("ib.title"))}</h3>
            <p class="section-sub">${esc(tr("ib.sub"))}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="ib-open-scan">${esc(tr("ib.scanNew"))}</button>
        </div>
      </div>

      ${
        latest
          ? `
        <div class="mini-stat-grid-4">
          <div class="mini-stat">
            <div class="mini-stat-label">${esc(tr("ib.score"))}</div>
            <div class="mini-stat-val" style="color:var(--accent)">${latest.metrics.score ?? "—"}</div>
            ${delta ? fmtDelta(delta.score, "") : ""}
          </div>
          <div class="mini-stat">
            <div class="mini-stat-label">${esc(tr("ib.weight"))}</div>
            <div class="mini-stat-val">${latest.metrics.weight_kg ?? "—"}</div>
            ${delta ? fmtDelta(delta.weight_kg, " kg", true) : ""}
          </div>
          <div class="mini-stat">
            <div class="mini-stat-label">${esc(tr("ib.smm"))}</div>
            <div class="mini-stat-val">${latest.metrics.smm_kg ?? "—"}</div>
            ${delta ? fmtDelta(delta.smm_kg, " kg", false) : ""}
          </div>
          <div class="mini-stat">
            <div class="mini-stat-label">${esc(tr("ib.pbf"))}</div>
            <div class="mini-stat-val">${latest.metrics.pbf_pct ?? "—"}%</div>
            ${delta ? fmtDelta(delta.pbf_pct, "%", true) : ""}
          </div>
        </div>

        <div class="card">
          <div class="flex-between" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
            <strong class="small">${esc(tr("ib.trendTitle"))}</strong>
            <div class="segmented">
              <button type="button" data-ib-metric="weight_kg" class="${uiState.chartMetric === "weight_kg" ? "active" : ""}">${esc(tr("ib.weight"))}</button>
              <button type="button" data-ib-metric="smm_kg" class="${uiState.chartMetric === "smm_kg" ? "active" : ""}">${esc(tr("ib.smm"))}</button>
              <button type="button" data-ib-metric="pbf_pct" class="${uiState.chartMetric === "pbf_pct" ? "active" : ""}">${esc(tr("ib.pbf"))}</button>
            </div>
          </div>
          ${renderInBodyTrendSvg(scans, uiState.chartMetric)}
        </div>

        <div class="card">
          <div class="flex-between" style="margin-bottom:8px">
            <strong class="small">${esc(tr("ib.segTitle", { date: latest.scan_date }))}</strong>
            ${latest.drive_file_id ? `<a href="${esc(Drive.getDriveFileUrl(latest.drive_file_id))}" target="_blank" rel="noopener" class="inline-rest-link">${esc(tr("ib.viewDrive"))}</a>` : ""}
          </div>
          <div class="segmental-grid">
            <div class="seg-item"><span class="small dim">${esc(tr("ib.arms"))}</span><strong>${latest.segmental_lean.left_arm ?? "—"} / ${latest.segmental_lean.right_arm ?? "—"} kg</strong>${latest.segmental_lean_pct?.left_arm != null || latest.segmental_lean_pct?.right_arm != null ? `<span class="small dim">${latest.segmental_lean_pct?.left_arm ?? "—"}% / ${latest.segmental_lean_pct?.right_arm ?? "—"}%</span>` : ""}</div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.legs"))}</span><strong>${latest.segmental_lean.left_leg ?? "—"} / ${latest.segmental_lean.right_leg ?? "—"} kg</strong>${latest.segmental_lean_pct?.left_leg != null || latest.segmental_lean_pct?.right_leg != null ? `<span class="small dim">${latest.segmental_lean_pct?.left_leg ?? "—"}% / ${latest.segmental_lean_pct?.right_leg ?? "—"}%</span>` : ""}</div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.trunk"))}</span><strong>${latest.segmental_lean.trunk ?? "—"} kg</strong>${latest.segmental_lean_pct?.trunk != null ? `<span class="small dim">${latest.segmental_lean_pct.trunk}%</span>` : ""}</div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.trunkFat"))}</span><strong>${latest.segmental_fat.trunk ?? "—"} kg • Lv ${latest.metrics.visceral_fat_level ?? "—"}</strong>${latest.segmental_fat_pct?.trunk != null ? `<span class="small dim">${latest.segmental_fat_pct.trunk}%</span>` : ""}</div>
          </div>
        </div>
      `
          : `
        <div class="card empty-state">
          <div style="font-size:32px;margin-bottom:8px">🩺</div>
          <strong>${esc(tr("ib.emptyTitle"))}</strong>
          <p class="small muted">${esc(tr("ib.emptyDesc"))}</p>
          <button type="button" class="btn btn-secondary btn-sm" id="ib-load-demo">${esc(tr("ib.loadDemo"))}</button>
        </div>
      `
      }

      <div id="inbody-alerts-section" class="section-header" style="margin-top:4px;gap:8px;flex-wrap:wrap">
        <div style="min-width:0;flex:1">
          <h3 class="section-title">${esc(tr("ib.alertsTitle"))}</h3>
          <p class="section-sub">${esc(tr("ib.alertsSub"))}</p>
        </div>
        ${latest ? `<button type="button" class="btn btn-secondary btn-sm" id="ib-ai-coach-btn" style="flex-shrink:0">${esc(tr("ib.coachBtn"))}</button>` : ""}
      </div>
      ${
        nut.aiCoachPlan && nut.aiCoachPlan.summary
          ? `
        <div class="card inbody-coach-card" style="margin-bottom:10px">
          <strong class="small" style="display:block">${esc(tr("ib.coachTitle"))}</strong>
          <p class="small muted" style="margin:4px 0">${esc(nut.aiCoachPlan.summary)}</p>
          ${nut.aiCoachPlan.focus_plan ? `<div class="small" style="margin-bottom:6px">🎯 ${esc(nut.aiCoachPlan.focus_plan)}</div>` : ""}
          ${(nut.aiCoachPlan.recommendations || [])
            .map(
              (r) => `
            <div class="coach-rec-row">
              <div style="min-width:0;flex:1">
                <strong class="small">${esc(r.exercise_name || r.exercise_id)}</strong>
                ${r.sets_reps ? `<span class="badge" style="font-size:9px;margin-left:4px">${esc(r.sets_reps)}</span>` : ""}
                <div class="small dim">${r.session_name ? `${esc(r.session_name)} • ` : ""}${esc(r.reason || "")}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-ib-ex-id="${esc(r.exercise_id)}" data-ib-ex-name="${esc(r.exercise_name || r.exercise_id)}" style="flex-shrink:0">${esc(tr("ib.addToSession"))}</button>
            </div>`
            )
            .join("")}
        </div>`
          : ""
      }
      ${alertsHtml}
    `;
  }

  function openGeminiKeyGuideModal(ctx, onReady) {
    ctx.openModal(
      `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">✨ ${esc(tr("ai.setupTitle"))}</h3>
            <p class="small muted" style="margin:2px 0 0">${esc(tr("ai.setupSub"))}</p>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="card-flat small" style="line-height:1.6;margin-bottom:10px">
            <div>${esc(tr("ai.step1"))}</div>
            <div>${esc(tr("ai.step2"))}</div>
            <div>${esc(tr("ai.step3"))}</div>
          </div>
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" class="btn btn-secondary btn-sm btn-block" style="margin-bottom:10px;text-decoration:none">${esc(tr("ai.openStudio"))}</a>
          <div class="form-group">
            <input type="password" id="ai-guide-key-input" class="text-input" placeholder="${esc(tr("ai.keyPlaceholder"))}" autocomplete="off"/>
          </div>
          <button type="button" class="btn btn-primary btn-block" id="ai-guide-save-btn">${esc(tr("ai.saveAndContinue"))}</button>
        </div>
      `,
      (root) => {
        const inp = root.querySelector("#ai-guide-key-input");
        root.querySelector("#ai-guide-save-btn").onclick = () => {
          const val = (inp.value || "").trim();
          if (!val) {
            ctx.toast(isVi() ? "Vui lòng dán mã Gemini API key" : "Please paste your Gemini API key");
            return;
          }
          Gemini.setApiKey(val);
          ctx.closeModal();
          if (typeof onReady === "function") onReady();
        };
      }
    );
  }

  function renderInBodyHeroPillHtml(state) {
    if (!state || !state.nutrition) return "";
    const summary = state.nutrition.latestInbodySummary;
    const rawAlerts = summary && Array.isArray(summary.active_alerts) ? summary.active_alerts : [];
    const activeAlerts = rawAlerts.filter((a) => a && a.applied !== false);
    if (!activeAlerts.length) return "";
    const alertNames = activeAlerts
      .map((a) => {
        const raw = alertField(a, "title") || "";
        return raw.replace(/\s*\(.*?\)\s*/g, "").trim();
      })
      .filter(Boolean)
      .slice(0, 2)
      .join(" · ");
    return `
      <button type="button" class="nut-home-alert-pill" id="home-open-inbody-alerts" style="margin-top:10px">
        <span>🩺</span>
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><strong>${esc(isVi() ? `${activeAlerts.length} lưu ý InBody:` : `${activeAlerts.length} InBody tip${activeAlerts.length > 1 ? "s" : ""}:`)}</strong> ${esc(alertNames)}</span>
        <span style="opacity:0.7;flex-shrink:0">→</span>
      </button>
    `;
  }

  function renderBodyGoalCardHtml(state) {
    const nut = ensureNutritionState(state);
    const p = nut.profile || {};
    const curGoal = (nut.target && nut.target.goal) || "recomp";
    const latestScan = getLatestInBodyScan(state);
    const bmrOverride = latestScan?.metrics?.bmr_kcal || nut.latestInbodySummary?.bmr_kcal || null;
    const t = nut.target || N.calculateNutritionTarget(p, curGoal, { inbodyBmr: bmrOverride });
    const suggested = nut.latestInbodySummary?.suggested_goal || null;
    const goalInfo = N.GOALS[curGoal] || N.GOALS.recomp;

    return `
      <div class="card body-goal-card">
        <div class="flex-between" style="gap:8px;align-items:flex-start;margin-bottom:10px">
          <div style="min-width:0;flex:1">
            <h3 class="section-title" style="margin:0">🎯 ${esc(isVi() ? "Chế độ tập & Mục tiêu cơ thể" : "Training Goal & Body Mode")}</h3>
            <p class="section-sub" style="margin:2px 0 0">${esc(N.getGoalDesc(curGoal))}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="bg-edit-profile" style="flex-shrink:0">✎ ${esc(isVi() ? "Chỉ số" : "Metrics")}</button>
        </div>
        <div class="goal-quick-grid">
          ${Object.values(N.GOALS)
            .map(
              (g) => `
            <button type="button" class="goal-quick-pill ${curGoal === g.id ? "active" : ""}" data-quick-goal="${g.id}" style="--goal-color:${g.color}">
              <strong>${esc(N.getGoalLabel(g.id))}</strong>
              ${suggested === g.id ? `<span class="goal-rec-dot" title="${esc(tr("setup.inbodySuggested"))}">★</span>` : ""}
            </button>`
            )
            .join("")}
        </div>
        <div class="flex-between small muted" style="margin-top:10px;padding-top:8px;border-top:1px solid var(--border);gap:8px;flex-wrap:wrap">
          <span>${esc(isVi() ? "Mục tiêu:" : "Target:")} <strong style="color:${goalInfo.color}">${t.daily_calorie_target} kcal</strong> • P <strong>${t.protein_g}g</strong></span>
          <span>${p.weight_kg ?? 74} kg • ${p.height_cm ?? 171} cm${p.body_fat_pct != null ? ` • ${p.body_fat_pct}% fat` : ""}</span>
        </div>
      </div>
    `;
  }

  function openGoalSetupModal(ctx, onDone) {
    const state = ctx.getState();
    ensureNutritionState(state);
    ctx.openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">🎯 ${esc(isVi() ? "Chỉ số cơ thể & Mục tiêu" : "Body Metrics & Goal")}</h3>
          <p class="small muted" style="margin:2px 0 0">${esc(isVi() ? "Điều chỉnh cân nặng, chiều cao & chế độ tăng cơ / siết cơ" : "Adjust body metrics & Cutting / Recomp / Lean Bulk targets")}</p>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" id="goal-setup-modal-body" style="gap:12px">
        ${renderSetupHtml(state)}
      </div>
      `,
      (root) => {
        const host = root.querySelector("#goal-setup-modal-body");
        if (typeof ctx.enhanceSelects === "function") ctx.enhanceSelects(host);
        bindSetupEvents(host, {
          ...ctx,
          onSetupSaved: () => {
            ctx.closeModal();
            if (typeof onDone === "function") onDone();
          },
        });
      }
    );
  }

  function renderInBodyStandalone(container, ctx, onRefresh) {
    const state = ctx.getState();
    ensureNutritionState(state);
    container.innerHTML = `${renderBodyGoalCardHtml(state)}${renderInBodyProgressHtml(state)}`;
    const refresh = typeof onRefresh === "function" ? onRefresh : () => renderInBodyStandalone(container, ctx);

    // Quick 1-tap Cutting / Recomp / Maintenance / Lean Bulk switcher
    container.querySelectorAll("[data-quick-goal]").forEach((btn) => {
      btn.onclick = () => {
        const goalId = btn.dataset.quickGoal;
        const nut = ensureNutritionState(state);
        const latest = getLatestInBodyScan(state);
        const bmrOverride = latest?.metrics?.bmr_kcal || nut.latestInbodySummary?.bmr_kcal || null;
        nut.target = N.calculateNutritionTarget(nut.profile || {}, goalId, { inbodyBmr: bmrOverride });
        ctx.save();
        if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveUserNutritionDoc === "function") {
          window.FitFirebaseSync.saveUserNutritionDoc({ profile: nut.profile, nutrition_target: nut.target });
        }
        ctx.toast(
          isVi()
            ? `Đã chuyển chế độ: ${N.getGoalLabel(goalId)} (${nut.target.daily_calorie_target} kcal • P ${nut.target.protein_g}g)`
            : `Switched goal: ${N.getGoalLabel(goalId)} (${nut.target.daily_calorie_target} kcal • P ${nut.target.protein_g}g)`
        );
        refresh();
      };
    });
    const editProfBtn = container.querySelector("#bg-edit-profile");
    if (editProfBtn) {
      editProfBtn.onclick = () => openGoalSetupModal(ctx, refresh);
    }

    bindInBodyProgressEvents(container, ctx, refresh);
    if (typeof ctx.enhanceSelects === "function") ctx.enhanceSelects(container);
  }

  function bindInBodyProgressEvents(container, ctx, onRefresh) {
    const state = ctx.getState();
    const doRefresh = typeof onRefresh === "function" ? onRefresh : () => renderNutritionView(container, ctx);
    const scanBtn = container.querySelector("#ib-open-scan");
    if (scanBtn) {
      scanBtn.onclick = () => openInBodyScanModal(ctx, doRefresh);
    }

    const demoBtn = container.querySelector("#ib-load-demo");
    if (demoBtn) {
      demoBtn.onclick = () => {
        const demo = I.normalizeScanRecord({
          scan_date: "2026-12-26",
          inbody_score: 85,
          weight_kg: 74.2,
          smm_kg: 35.3,
          body_fat_mass_kg: 12.8,
          pbf_pct: 17.2,
          bmr_kcal: 1696,
          visceral_fat_level: 4,
          whr: 0.84,
          recommended_calorie_intake: 2673,
          weight_control: { target_weight_kg: 72.2, fat_control_kg: -2.0, muscle_control_kg: 0.0 },
          segmental_lean: { left_arm: 3.44, right_arm: 3.48, trunk: 27.2, left_leg: 9.61, right_leg: 9.13 },
          segmental_fat: { left_arm: 0.6, right_arm: 0.6, trunk: 6.6, left_leg: 2.0, right_leg: 1.9 },
        });
        openInBodyReviewModal(ctx, demo, null, doRefresh);
      };
    }

    container.querySelectorAll("[data-ib-metric]").forEach((b) => {
      b.onclick = () => {
        uiState.chartMetric = b.dataset.ibMetric;
        doRefresh();
      };
    });

    bindSuggestedChips(container, ctx);

    if (uiState.scrollToAlerts) {
      uiState.scrollToAlerts = false;
      const sec = container.querySelector("#inbody-alerts-section");
      if (sec) {
        setTimeout(() => {
          sec.scrollIntoView({ behavior: "smooth", block: "start" });
          sec.classList.add("inbody-alerts-pulse");
          setTimeout(() => sec.classList.remove("inbody-alerts-pulse"), 1600);
        }, 60);
      }
    }

    const coachBtn = container.querySelector("#ib-ai-coach-btn");
    if (coachBtn) {
      coachBtn.onclick = async () => {
        if (!Gemini.getApiKey()) {
          ctx.toast(isVi() ? "AI Coach hoạt động tự động trên bản deploy (đã cấu hình sẵn qua GitHub)." : "AI Coach runs automatically on the deployed build (configured via GitHub).");
          return;
        }
        const latest = getLatestInBodyScan(state);
        if (!latest) return;
        const sorted = [...(state.inbodyScans || [])].sort((a, b) => String(b.scan_date).localeCompare(String(a.scan_date)));
        const prev = sorted[1] || null;
        const nut = ensureNutritionState(state);
        const analysis = I.analyzeInBodyScan(latest, nut.profile || {}, prev);
        coachBtn.disabled = true;
        coachBtn.textContent = tr("ib.coachRunning");
        try {
          const plan = await Gemini.suggestExercisesWithAI({
            scan: latest,
            analysis,
            availableExercises: typeof ctx.getAllExercises === "function" ? ctx.getAllExercises() : [],
            sessions: typeof ctx.getSessions === "function" ? ctx.getSessions() : [],
            lang: isVi() ? "vi" : "en",
          });
          nut.aiCoachPlan = plan;
          ctx.save();
          doRefresh();
        } catch (err) {
          coachBtn.disabled = false;
          coachBtn.textContent = tr("ib.coachBtn");
          ctx.toast(err.message || "AI Coach error");
        }
      };
    }

    container.querySelectorAll("[data-toggle-alert]").forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.toggleAlert);
        const alerts = state.nutrition?.latestInbodySummary?.active_alerts;
        if (!alerts || !alerts[idx]) return;
        alerts[idx].applied = alerts[idx].applied === false ? true : false;
        ctx.save();
        if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveUserNutritionDoc === "function") {
          window.FitFirebaseSync.saveUserNutritionDoc({ latest_inbody_summary: state.nutrition.latestInbodySummary });
        }
        doRefresh();
        ctx.toast(alerts[idx].applied ? tr("ib.toastApplied") : tr("ib.toastHidden"));
      };
    });
  }

  // =========================================================================
  // MODAL: InBody Scan
  // =========================================================================
  function openInBodyScanModal(ctx, onDone) {
    let compressed = null;
    let statusMsg = "";

    const renderBody = (root) => {
      const hasSync = window.FitFirebaseSync && window.FitFirebaseSync.getStatus().user;
      const bodyEl = root.querySelector("#ib-scan-body");

      bodyEl.innerHTML = `
        <div class="form-group">
          <label class="form-label">${esc(tr("ib.step1"))}</label>
          <input type="file" id="ib-file-library" accept="image/*" style="display:none"/>
          <input type="file" id="ib-file-camera" accept="image/*" capture="environment" style="display:none"/>
          <div class="inbody-dropzone" id="ib-dropzone" role="button" tabindex="0">
            ${
              compressed
                ? `<img src="${compressed.dataUrl}" class="inbody-preview-img" alt="InBody preview"/>
                   <div class="small accent-text" style="margin-top:6px">${esc(tr("ib.photoReady"))}</div>`
                : `<span style="font-size:28px">📄</span><strong class="small">${esc(tr("ib.dropHint"))}</strong><span class="small dim">${esc(tr("ib.dropSub"))}</span>`
            }
          </div>
          <div class="ib-photo-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="ib-pick-library">🖼️ ${esc(tr("ib.choosePhoto"))}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="ib-take-photo">📷 ${esc(tr("ib.takePhoto"))}</button>
          </div>
        </div>
        ${
          hasSync
            ? `<label class="flex-row small" style="gap:8px;cursor:pointer">
                 <input type="checkbox" id="ib-upload-drive" checked/>
                 <span>${esc(tr("ib.saveDrive"))}</span>
               </label>`
            : ""
        }
        ${statusMsg ? `<div class="small muted">${esc(statusMsg)}</div>` : ""}
        <button type="button" class="btn btn-primary btn-block" id="ib-analyze-btn" ${compressed ? "" : "disabled"}>${esc(tr("ib.analyzeBtn"))}</button>
        <div class="flex-row" style="gap:8px;margin-top:4px">
          <button type="button" class="btn btn-secondary btn-sm" id="ib-manual-btn" style="flex:1">✎ ${isVi() ? "Nhập tay chỉ số" : "Enter Manually"}</button>
          <button type="button" class="btn btn-secondary btn-sm" id="ib-demo-btn" style="flex:1">📊 ${isVi() ? "Dùng phiếu mẫu" : "Sample Scan"}</button>
        </div>

        <details class="ib-advanced-details">
          <summary class="small muted">${esc(tr("ib.advancedTitle"))}</summary>
          <div class="ib-advanced-body">
            <div class="ib-json-box">
              <div class="small bold">${esc(tr("ib.jsonSectionTitle"))}</div>
              <div class="small muted">${esc(tr("ib.jsonIntro"))}</div>
              <button type="button" class="btn btn-secondary btn-sm" id="ib-copy-prompt">${esc(tr("ib.copyPrompt"))}</button>
              <textarea id="ib-json-in" class="text-input" rows="5" placeholder='{"scan_date":"2026-12-26","weight_kg":74.2,...}'></textarea>
              <button type="button" class="btn btn-secondary btn-sm btn-block" id="ib-parse-json-btn">${esc(tr("ib.parseBtn"))}</button>
            </div>
          </div>
        </details>
      `;

      const handleFile = async (file) => {
        if (!file) return;
        try {
          statusMsg = tr("ib.preparing");
          renderBody(root);
          compressed = await Drive.compressImage(file);
          statusMsg = "";
          renderBody(root);
        } catch (err) {
          statusMsg = err.message || "Error";
          renderBody(root);
        }
      };

      const manualBtn = bodyEl.querySelector("#ib-manual-btn");
      if (manualBtn) {
        manualBtn.onclick = () => {
          const st = ctx.getState();
          const prof = (st.nutrition && st.nutrition.profile) || {};
          const blank = I.normalizeScanRecord({
            scan_date: Storage.todayIsoDate(),
            weight_kg: prof.weight_kg || null,
            pbf_pct: prof.body_fat_pct || null,
          });
          ctx.closeModal();
          openInBodyReviewModal(ctx, blank, null, onDone);
        };
      }

      const libInput = bodyEl.querySelector("#ib-file-library");
      const camInput = bodyEl.querySelector("#ib-file-camera");
      if (libInput) libInput.onchange = (e) => handleFile(e.target.files[0]);
      if (camInput) camInput.onchange = (e) => handleFile(e.target.files[0]);

      const dropzone = bodyEl.querySelector("#ib-dropzone");
      if (dropzone && libInput) dropzone.onclick = () => libInput.click();
      const pickLib = bodyEl.querySelector("#ib-pick-library");
      if (pickLib && libInput) pickLib.onclick = () => libInput.click();
      const takePic = bodyEl.querySelector("#ib-take-photo");
      if (takePic && camInput) takePic.onclick = () => camInput.click();

      const keyInput = bodyEl.querySelector("#ib-api-key");
      if (keyInput) {
        keyInput.onchange = () => {
          Gemini.setApiKey(keyInput.value.trim());
          renderBody(root);
        };
      }

      const analyzeBtn = bodyEl.querySelector("#ib-analyze-btn");
      if (analyzeBtn) analyzeBtn.onclick = async () => {
        if (!compressed) return;
        const overrideKey = keyInput ? keyInput.value.trim() : "";
        if (keyInput) Gemini.setApiKey(overrideKey);
        const driveCheckbox = bodyEl.querySelector("#ib-upload-drive");
        const wantDrive = Boolean(driveCheckbox && driveCheckbox.checked);
        const btn = bodyEl.querySelector("#ib-analyze-btn");
        btn.disabled = true;
        btn.textContent = tr("ib.analyzing");

        let driveFileId = null;
        try {
          if (wantDrive && window.FitFirebaseSync && window.FitFirebaseSync.getStatus().user) {
            try {
              let token = await window.FitFirebaseSync.requestDriveToken();
              const fname = `inbody-${Storage.todayIsoDate()}.jpg`;
              let up;
              try {
                up = await Drive.uploadInBodyScan(compressed.blob, fname, token);
              } catch (firstErr) {
                // Retry once with explicit consent only if token was revoked or missing drive.file scope
                if (firstErr && (firstErr.status === 401 || firstErr.status === 403)) {
                  token = await window.FitFirebaseSync.requestDriveToken({ forceConsent: true });
                  up = await Drive.uploadInBodyScan(compressed.blob, fname, token);
                } else {
                  throw firstErr;
                }
              }
              driveFileId = up.fileId;
              ctx.toast(tr("ib.toastDriveSaved"));
            } catch (dErr) {
              ctx.toast(tr("ib.toastDriveSkipped"));
            }
          }
          const parsed = await Gemini.extractInBodyFromImage(
            compressed.base64,
            compressed.mimeType,
            overrideKey || null
          );
          ctx.closeModal();
          openInBodyReviewModal(ctx, parsed, driveFileId, onDone);
        } catch (err) {
          btn.disabled = false;
          btn.textContent = tr("ib.analyzeBtn");
          ctx.toast(err.message || tr("ib.toastScanError"));
        }
      };

      bodyEl.querySelector("#ib-demo-btn").onclick = () => {
        const demo = I.normalizeScanRecord({
          scan_date: "2026-12-26",
          inbody_score: 85,
          weight_kg: 74.2,
          smm_kg: 35.3,
          body_fat_mass_kg: 12.8,
          pbf_pct: 17.2,
          bmr_kcal: 1696,
          visceral_fat_level: 4,
          whr: 0.84,
          recommended_calorie_intake: 2673,
          weight_control: { target_weight_kg: 72.2, fat_control_kg: -2.0, muscle_control_kg: 0.0 },
          segmental_lean: { left_arm: 3.44, right_arm: 3.48, trunk: 27.2, left_leg: 9.61, right_leg: 9.13 },
          segmental_fat: { left_arm: 0.6, right_arm: 0.6, trunk: 6.6, left_leg: 2.0, right_leg: 1.9 },
        });
        ctx.closeModal();
        openInBodyReviewModal(ctx, demo, null, onDone);
      };

      bodyEl.querySelector("#ib-copy-prompt").onclick = async () => {
        try {
          await navigator.clipboard.writeText(Gemini.getCopyablePrompt());
          ctx.toast(tr("ib.copiedPrompt"));
        } catch {
          ctx.toast("Copy failed");
        }
      };

      bodyEl.querySelector("#ib-parse-json-btn").onclick = () => {
        try {
          const raw = bodyEl.querySelector("#ib-json-in").value;
          const parsed = Gemini.parseManualJson(raw);
          ctx.closeModal();
          openInBodyReviewModal(ctx, parsed, null, onDone);
        } catch (err) {
          ctx.toast(err.message);
        }
      };
    };

    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(tr("ib.scanModalTitle"))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="gap:12px">
        <div id="ib-scan-body" style="display:flex;flex-direction:column;gap:12px"></div>
      </div>
      `,
      (root) => {
        renderBody(root);
      }
    );
  }

  // =========================================================================
  // MODAL: InBody Review Form
  // =========================================================================
  function openInBodyReviewModal(ctx, scan, driveFileId, onDone) {
    const state = ctx.getState();
    const nut = ensureNutritionState(state);
    const m = scan.metrics || {};
    const wc = scan.weight_control || {};
    const sl = scan.segmental_lean || {};
    const sf = scan.segmental_fat || {};

    const numField = (id, label, val, step = "0.1") => {
      const isNull = val === null || val === undefined || val === "";
      return `
        <div class="form-group">
          <label class="form-label">${esc(label)}${isNull ? ' <span style="color:var(--danger)">*</span>' : ""}</label>
          <input type="number" step="${step}" id="${id}" class="text-input ${isNull ? "inbody-null" : ""}" value="${isNull ? "" : val}" placeholder="${esc(tr("ib.manualPh"))}"/>
        </div>
      `;
    };

    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(tr("ib.reviewTitle"))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="card-flat small muted">${tr("ib.reviewHint")}</div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">${esc(tr("ib.scanDate"))}</label><input type="date" id="ibr-date" class="text-input" value="${esc(scan.scan_date || Storage.todayIsoDate())}"/></div>
          ${numField("ibr-score", tr("ib.score"), m.score, "1")}
          ${numField("ibr-weight", tr("setup.weight"), m.weight_kg)}
          ${numField("ibr-smm", `${tr("ib.smm")} (kg)`, m.smm_kg)}
          ${numField("ibr-bfm", tr("ib.bfm"), m.body_fat_mass_kg)}
          ${numField("ibr-pbf", tr("ib.pbf"), m.pbf_pct)}
          ${numField("ibr-bmr", tr("ib.bmr"), m.bmr_kcal, "1")}
          ${numField("ibr-vf", tr("ib.vf"), m.visceral_fat_level, "1")}
        </div>
        <div class="small bold muted" style="margin-top:4px">${esc(tr("ib.wcSection"))}</div>
        <div class="form-grid-3">
          ${numField("ibr-wc-target", tr("ib.wcTarget"), wc.target_weight_kg)}
          ${numField("ibr-wc-fat", tr("ib.wcFat"), wc.fat_control_kg)}
          ${numField("ibr-wc-mus", tr("ib.wcMus"), wc.muscle_control_kg)}
        </div>
        <div class="small bold muted" style="margin-top:4px">${esc(tr("ib.slSection"))}</div>
        <div class="form-grid-3">
          ${numField("ibr-sl-la", tr("ib.leftArm"), sl.left_arm, "0.01")}
          ${numField("ibr-sl-ra", tr("ib.rightArm"), sl.right_arm, "0.01")}
          ${numField("ibr-sl-tr", tr("ib.trunkLbl"), sl.trunk, "0.1")}
          ${numField("ibr-sl-ll", tr("ib.leftLeg"), sl.left_leg, "0.01")}
          ${numField("ibr-sl-rl", tr("ib.rightLeg"), sl.right_leg, "0.01")}
        </div>
        <div class="small bold muted" style="margin-top:4px">${esc(tr("ib.sfSection"))}</div>
        <div class="form-grid-3">
          ${numField("ibr-sf-la", tr("ib.leftArm"), sf.left_arm, "0.1")}
          ${numField("ibr-sf-ra", tr("ib.rightArm"), sf.right_arm, "0.1")}
          ${numField("ibr-sf-tr", tr("ib.trunkLbl"), sf.trunk, "0.1")}
          ${numField("ibr-sf-ll", tr("ib.leftLeg"), sf.left_leg, "0.1")}
          ${numField("ibr-sf-rl", tr("ib.rightLeg"), sf.right_leg, "0.1")}
        </div>
        ${(() => {
          const stPrev = ctx.getState();
          const nutPrev = ensureNutritionState(stPrev);
          const recGoal = I.recommendGoalFromInBody(wc);
          const existingGoal = nutPrev.target && nutPrev.target.goal;
          const diffGoal = Boolean(existingGoal && existingGoal !== recGoal);
          const checkedAttr = diffGoal ? "" : "checked";
          return `
            <label class="card-flat flex-row small" style="gap:8px;margin-top:6px;cursor:pointer;align-items:flex-start">
              <input type="checkbox" id="ibr-apply-goal" ${checkedAttr} style="margin-top:2px"/>
              <span>
                ${
                  diffGoal
                    ? isVi()
                      ? `Chuyển mục tiêu dinh dưỡng sang gợi ý InBody (<strong>${esc(N.getGoalLabel(recGoal))}</strong>) — bỏ chọn để giữ nguyên <strong>${esc(N.getGoalLabel(existingGoal))}</strong>`
                      : `Switch nutrition goal to InBody recommendation (<strong>${esc(N.getGoalLabel(recGoal))}</strong>) — leave unchecked to keep <strong>${esc(N.getGoalLabel(existingGoal))}</strong>`
                    : isVi()
                      ? `Áp dụng mục tiêu dinh dưỡng từ InBody (<strong>${esc(N.getGoalLabel(recGoal))}</strong>)`
                      : `Apply InBody nutrition goal (<strong>${esc(N.getGoalLabel(recGoal))}</strong>)`
                }
              </span>
            </label>
          `;
        })()}
        <button type="button" class="btn btn-primary btn-block" id="ibr-save-apply" style="margin-top:8px">${esc(tr("ib.saveApply"))}</button>
      </div>
      `,
      (root) => {
        root.querySelectorAll(".inbody-null").forEach((inp) => {
          inp.oninput = () => inp.classList.toggle("inbody-null", inp.value.trim() === "");
        });
        root.querySelector("#ibr-save-apply").onclick = async () => {
          const val = (id) => {
            const raw = root.querySelector(`#${id}`).value.trim();
            return raw === "" ? null : Number(raw);
          };
          const finalScan = I.normalizeScanRecord(
            {
              id: scan.id || Storage.uid("inbody"),
              scan_date: root.querySelector("#ibr-date").value || Storage.todayIsoDate(),
              metrics: {
                score: val("ibr-score"),
                weight_kg: val("ibr-weight"),
                smm_kg: val("ibr-smm"),
                body_fat_mass_kg: val("ibr-bfm"),
                pbf_pct: val("ibr-pbf"),
                bmr_kcal: val("ibr-bmr"),
                visceral_fat_level: val("ibr-vf"),
                whr: m.whr ?? null,
                recommended_calorie_intake: m.recommended_calorie_intake ?? null,
              },
              weight_control: {
                target_weight_kg: val("ibr-wc-target"),
                fat_control_kg: val("ibr-wc-fat"),
                muscle_control_kg: val("ibr-wc-mus"),
              },
              segmental_lean: {
                left_arm: val("ibr-sl-la"),
                right_arm: val("ibr-sl-ra"),
                trunk: val("ibr-sl-tr"),
                left_leg: val("ibr-sl-ll"),
                right_leg: val("ibr-sl-rl"),
              },
              segmental_fat: {
                left_arm: val("ibr-sf-la"),
                right_arm: val("ibr-sf-ra"),
                trunk: val("ibr-sf-tr"),
                left_leg: val("ibr-sf-ll"),
                right_leg: val("ibr-sf-rl"),
              },
            },
            driveFileId || scan.drive_file_id || null
          );

          if (finalScan.metrics.weight_kg) {
            nut.profile.weight_kg = finalScan.metrics.weight_kg;
          }
          if (finalScan.metrics.pbf_pct != null) {
            nut.profile.body_fat_pct = finalScan.metrics.pbf_pct;
          }

          const sortedPrev = [...(state.inbodyScans || [])].sort((a, b) => String(b.scan_date).localeCompare(String(a.scan_date)));
          const prevScan = sortedPrev.find((s) => s && s.id !== finalScan.id) || null;
          const analysis = I.analyzeInBodyScan(finalScan, nut.profile || {}, prevScan);
          finalScan.ai_insights = analysis.alerts;
          const summary = I.buildLatestSummary(finalScan, analysis, finalScan.id);
          const applyGoalChk = root.querySelector("#ibr-apply-goal");
          const shouldApplySuggestedGoal = !nut.target || Boolean(applyGoalChk && applyGoalChk.checked);
          const activeGoalId = shouldApplySuggestedGoal ? analysis.suggested_goal : nut.target.goal;
          const newTarget = shouldApplySuggestedGoal
            ? N.calculateNutritionTarget(nut.profile, activeGoalId, {
                inbodyBmr: finalScan.metrics.bmr_kcal,
              })
            : nut.target;

          state.inbodyScans.unshift(finalScan);
          nut.latestInbodySummary = summary;
          if (shouldApplySuggestedGoal) nut.target = newTarget;
          if (finalScan.metrics.weight_kg && Array.isArray(state.weightLog)) {
            state.weightLog.unshift({
              id: Storage.uid("wt"),
              date: finalScan.scan_date,
              weight: finalScan.metrics.weight_kg,
              note: `InBody (${finalScan.metrics.pbf_pct ?? "?"}% fat)`,
            });
          }
          ctx.save();

          if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveInBodyBatch === "function") {
            await window.FitFirebaseSync.saveInBodyBatch({
              scanId: finalScan.id,
              scanDoc: finalScan,
              profile: nut.profile,
              nutritionTarget: nut.target,
              latestSummary: summary,
            });
          }

          ctx.closeModal();
          uiState.subTab = "inbody";
          if (onDone) onDone();
          ctx.toast(
            shouldApplySuggestedGoal
              ? tr("ib.toastSaved", {
                  goal: N.getGoalLabel(activeGoalId),
                  kcal: newTarget.daily_calorie_target,
                  count: analysis.alerts.length,
                })
              : isVi()
                ? `Đã lưu InBody • Giữ mục tiêu ${N.getGoalLabel(activeGoalId)} (${nut.target.daily_calorie_target} kcal) • ${analysis.alerts.length} lưu ý`
                : `Saved InBody • Kept ${N.getGoalLabel(activeGoalId)} (${nut.target.daily_calorie_target} kcal) • ${analysis.alerts.length} alert(s)`
          );
        };
      }
    );
  }

  // =========================================================================
  // MODAL: AI Meal Quick-Log (Text / Photo -> Gemini Flash -> Meal Slot)
  // =========================================================================
  function openAiQuickLogModal(ctx, dateStr, onDone) {
    let imgData = null;
    let estimate = null;
    const slots = N.MEAL_SLOTS || [];
    let selectedSlot = guessCurrentMealSlotId();

    ctx.openModal(
      `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${esc(tr("nut.aiQuickLogTitle"))}</h3>
            <p class="small muted" style="margin:2px 0 0">${esc(tr("nut.aiQuickLogSub"))}</p>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label">${isVi() ? "Bữa ăn" : "Meal"}</label>
            <select id="aql-slot" class="select-input">
              ${slots.map((s) => `<option value="${s.id}" ${s.id === selectedSlot ? "selected" : ""}>${s.icon} ${esc(N.getMealSlotLabel(s))}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <textarea id="aql-text" rows="2" class="text-input" placeholder="${esc(tr("nut.aiQuickLogPlaceholder"))}"></textarea>
          </div>
          <div class="flex-row" style="gap:8px;margin-bottom:10px;flex-wrap:wrap">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer">
              🖼️ ${esc(tr("nut.aiQuickLogPhoto"))}
              <input type="file" id="aql-photo" accept="image/*" style="display:none"/>
            </label>
            <button type="button" class="btn btn-primary btn-sm" id="aql-estimate-btn" style="flex:1">${esc(tr("nut.aiQuickLogAnalyze"))}</button>
          </div>
          <div id="aql-photo-preview"></div>
          <div id="aql-result"></div>
        </div>
      `,
      (root) => {
        if (typeof ctx.enhanceSelects === "function") ctx.enhanceSelects(root);
        const slotSel = root.querySelector("#aql-slot");
        const photoInput = root.querySelector("#aql-photo");
        const photoPreview = root.querySelector("#aql-photo-preview");
        const resultEl = root.querySelector("#aql-result");
        const estBtn = root.querySelector("#aql-estimate-btn");

        slotSel.onchange = () => {
          selectedSlot = slotSel.value;
          const addBtn = root.querySelector("#aql-confirm-add");
          if (addBtn) {
            const slotObj = slots.find((s) => s.id === selectedSlot);
            addBtn.textContent = tr("nut.aiQuickLogAdd", { slot: slotObj ? N.getMealSlotLabel(slotObj) : selectedSlot });
          }
        };

        photoInput.onchange = async () => {
          const file = photoInput.files && photoInput.files[0];
          if (!file) return;
          try {
            imgData = await Drive.compressImage(file, { maxWidth: 960, quality: 0.75 });
            photoPreview.innerHTML = `<img src="${imgData.dataUrl}" alt="Meal photo" style="width:100%;max-height:160px;object-fit:cover;border-radius:10px;margin-bottom:10px"/>`;
          } catch (err) {
            ctx.toast(err.message || "Photo error");
          }
        };

        estBtn.onclick = async () => {
          if (!Gemini.getApiKey()) {
            ctx.toast(isVi() ? "AI Quick-Log hoạt động tự động trên bản deploy (đã cấu hình sẵn qua GitHub)." : "AI Quick-Log runs automatically on the deployed build (configured via GitHub).");
            return;
          }
          const txt = root.querySelector("#aql-text").value.trim();
          if (!txt && !imgData) {
            ctx.toast(isVi() ? "Hãy nhập tên món hoặc chọn ảnh" : "Enter a dish or add a photo");
            return;
          }
          estBtn.disabled = true;
          estBtn.textContent = tr("nut.aiQuickLogAnalyzing");
          try {
            estimate = await Gemini.estimateMealWithAI({
              text: txt,
              imageBase64: imgData ? imgData.base64 : null,
              mimeType: imgData ? imgData.mimeType : "image/jpeg",
              lang: isVi() ? "vi" : "en",
            });
            const slotObj = slots.find((s) => s.id === selectedSlot);
            resultEl.innerHTML = `
              <div class="card-flat" style="margin-top:8px">
                <div class="flex-between" style="gap:8px">
                  <strong class="small">${esc(isVi() ? estimate.name : estimate.name_en)}</strong>
                  <span class="badge">${esc(estimate.serving_label)} (~${estimate.estimated_weight_g}g)</span>
                </div>
                <div class="small muted" style="margin:4px 0">${estimate.kcal} kcal • P ${estimate.p}g • C ${estimate.c}g • F ${estimate.f}g • ${estimate.co2e} kg CO₂e</div>
                ${estimate.note ? `<div class="small dim" style="margin-bottom:6px">${esc(estimate.note)}</div>` : ""}
                <label class="flex-row small" style="gap:8px;margin:8px 0;cursor:pointer">
                  <input type="checkbox" id="aql-save-custom" checked/>
                  <span>${esc(tr("nut.aiQuickLogSaveFood"))}</span>
                </label>
                <button type="button" class="btn btn-primary btn-block" id="aql-confirm-add">
                  ${esc(tr("nut.aiQuickLogAdd", { slot: slotObj ? N.getMealSlotLabel(slotObj) : selectedSlot }))}
                </button>
              </div>
            `;
            root.querySelector("#aql-confirm-add").onclick = () => {
              const state = ctx.getState();
              const nut = ensureNutritionState(state);
              const log = getOrCreateDailyLog(ctx, dateStr);
              const factor = 100 / Math.max(1, estimate.estimated_weight_g);
              const foodObj = {
                id: Storage.uid("food"),
                name: estimate.name,
                name_en: estimate.name_en,
                aliases: [estimate.name.toLowerCase(), estimate.name_en.toLowerCase()],
                category: estimate.category || "carb",
                per_100g: {
                  kcal: Math.round(estimate.kcal * factor),
                  p: Math.round(estimate.p * factor * 10) / 10,
                  c: Math.round(estimate.c * factor * 10) / 10,
                  f: Math.round(estimate.f * factor * 10) / 10,
                  fiber: Math.round(estimate.fiber * factor * 10) / 10,
                  co2e: Math.round(estimate.co2e * factor * 100) / 100,
                },
                is_custom: true,
                created_by: "user",
              };
              const mealItem = {
                item_id: Storage.uid("meal"),
                food_id: foodObj.id,
                name: isVi() ? estimate.name : estimate.name_en,
                weight_g: estimate.estimated_weight_g,
                kcal: estimate.kcal,
                p: estimate.p,
                c: estimate.c,
                f: estimate.f,
                co2e: estimate.co2e,
              };
              if (!Array.isArray(log.meals[selectedSlot])) log.meals[selectedSlot] = [];
              log.meals[selectedSlot].push(mealItem);
              if (root.querySelector("#aql-save-custom").checked) {
                nut.customFoods.unshift(foodObj);
                if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveCustomFood === "function") {
                  window.FitFirebaseSync.saveCustomFood(foodObj);
                }
              }
              persistDailyLog(ctx, dateStr, log);
              ctx.closeModal();
              if (onDone) onDone();
              const sObj = slots.find((s) => s.id === selectedSlot);
              ctx.toast(
                tr("nut.aiQuickLogAdded", {
                  name: mealItem.name,
                  kcal: mealItem.kcal,
                  slot: sObj ? N.getMealSlotLabel(sObj) : selectedSlot,
                })
              );
            };
          } catch (err) {
            ctx.toast(err.message || "AI Quick-Log error");
          } finally {
            estBtn.disabled = false;
            estBtn.textContent = tr("nut.aiQuickLogAnalyze");
          }
        };
      }
    );
  }

  window.FitNutritionUI = {
    renderNutritionView,
    renderInBodyStandalone,
    renderInBodyHeroPillHtml,
    renderHomeWidgetHtml,
    renderEcoReportCardHtml,
    renderWorkoutAlertsBannerHtml,
    openInBodyScanModal,
    openInBodyAlertsSheet,
    openAiQuickLogModal,
    openAddFoodModal,
    openGoalSetupModal,
    guessCurrentMealSlotId,
    setSubTab: (t, opts = {}) => {
      uiState.subTab = t;
      uiState.scrollToAlerts = Boolean(opts && opts.scrollToAlerts);
    },
  };
})();
