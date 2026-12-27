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
  };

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

  function formatDateLabel(isoDate) {
    const today = Storage.todayIsoDate();
    if (isoDate === today) return tr("nut.today", { d: isoDate.slice(5) });
    if (isoDate === shiftDate(today, -1)) return tr("nut.yesterday", { d: isoDate.slice(5) });
    if (isoDate === shiftDate(today, 1)) return tr("nut.tomorrow", { d: isoDate.slice(5) });
    return isoDate;
  }

  function ensureNutritionState(state) {
    if (!state.nutrition) {
      state.nutrition = {
        profile: { weight_kg: 74, height_cm: 171, age: 30, gender: "male", body_fat_pct: null, activity_level: 1.55 },
        target: null,
        reduceOnRest: false,
        customFoods: [],
        dailyLogs: {},
        latestInbodySummary: null,
      };
    }
    if (!Array.isArray(state.nutrition.customFoods)) state.nutrition.customFoods = [];
    if (!state.nutrition.dailyLogs) state.nutrition.dailyLogs = {};
    if (!Array.isArray(state.inbodyScans)) state.inbodyScans = [];
    if (!state.nutrition.target) {
      const bmrOverride = state.nutrition.latestInbodySummary?.bmr_kcal || null;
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
    log.workout_sync = N.evaluateWorkoutSync(sessions, { reduceOnRest: Boolean(nut.reduceOnRest) });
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
    const alertCount = (nut.latestInbodySummary?.active_alerts || []).filter((a) => a.applied !== false).length;

    return `
      <div class="card nutrition-home-widget">
        <div class="flex-between" style="margin-bottom:8px">
          <div>
            <div class="flex-row" style="gap:6px;align-items:center">
              <strong class="small">${esc(tr("home.nutTitle"))}</strong>
              <span class="eco-pill eco-${eco.status}">${esc(eco.short)} • ${log.totals.co2e_kg.toFixed(2)} kg</span>
            </div>
            <div class="small dim">${esc(goalLabel)}${log.workout_sync.extra_kcal !== 0 ? ` • ${esc(log.workout_sync.workout_title)} (${log.workout_sync.extra_kcal > 0 ? "+" : ""}${log.workout_sync.extra_kcal} kcal Carb)` : ""}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="home-open-nutrition">${esc(tr("home.nutOpen"))}</button>
        </div>
        <div class="macro-mini-grid">
          <div class="macro-mini-bar">
            <div class="flex-between small"><span>${esc(tr("home.nutCal"))}</span><strong>${log.totals.calories}/${effective.daily_calorie_target}</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:var(--accent)"></div></div>
          </div>
          <div class="macro-mini-bar">
            <div class="flex-between small"><span>Protein</span><strong>${log.totals.protein_g}/${effective.protein_g}g</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.round((log.totals.protein_g / Math.max(1, effective.protein_g)) * 100))}%;background:#38bdf8"></div></div>
          </div>
          <div class="macro-mini-bar">
            <div class="flex-between small"><span>Carbs</span><strong>${log.totals.carbs_g}/${effective.carbs_g}g</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.round((log.totals.carbs_g / Math.max(1, effective.carbs_g)) * 100))}%;background:#eab308"></div></div>
          </div>
        </div>
        ${alertCount > 0 ? `<div class="small" style="margin-top:8px;color:var(--orange)">⚠️ ${esc(tr("home.nutAlerts", { count: alertCount }))}</div>` : ""}
      </div>
    `;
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
  // MAIN NUTRITION VIEW
  // =========================================================================
  function renderNutritionView(container, ctx) {
    refreshFoodsCache(ctx);
    const state = ctx.getState();
    ensureNutritionState(state);

    const subNav = `
      <div class="segmented seg-full nutrition-subnav" role="tablist">
        <button type="button" data-nut-sub="dashboard" class="${uiState.subTab === "dashboard" ? "active" : ""}">${esc(tr("nut.tabToday"))}</button>
        <button type="button" data-nut-sub="setup" class="${uiState.subTab === "setup" ? "active" : ""}">${esc(tr("nut.tabGoal"))}</button>
        <button type="button" data-nut-sub="inbody" class="${uiState.subTab === "inbody" ? "active" : ""}">${esc(tr("nut.tabInBody"))}</button>
      </div>
    `;

    let bodyHtml = "";
    if (uiState.subTab === "setup") {
      bodyHtml = renderSetupHtml(state);
    } else if (uiState.subTab === "inbody") {
      bodyHtml = renderInBodyProgressHtml(state);
    } else {
      bodyHtml = renderDashboardHtml(ctx);
    }

    container.innerHTML = `<section class="view-section nutrition-section">${subNav}${bodyHtml}</section>`;

    container.querySelectorAll("[data-nut-sub]").forEach((btn) => {
      btn.onclick = () => {
        uiState.subTab = btn.dataset.nutSub;
        renderNutritionView(container, ctx);
      };
    });

    if (uiState.subTab === "setup") {
      bindSetupEvents(container, ctx);
    } else if (uiState.subTab === "inbody") {
      bindInBodyProgressEvents(container, ctx);
    } else {
      bindDashboardEvents(container, ctx);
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

    const syncBanner =
      log.workout_sync.extra_kcal !== 0
        ? `<div class="workout-sync-banner ${log.workout_sync.extra_kcal > 0 ? "is-boost" : "is-rest"}">
            <span>${log.workout_sync.extra_kcal > 0 ? "🔥" : "🛌"}</span>
            <div style="flex:1;min-width:0">
              <strong class="small">${esc(log.workout_sync.workout_title)}</strong>
              <span class="small"> → ${log.workout_sync.extra_kcal > 0 ? "+" : ""}${log.workout_sync.extra_kcal} kcal Carbs (${log.workout_sync.extra_carbs_g > 0 ? "+" : ""}${log.workout_sync.extra_carbs_g}g)</span>
            </div>
          </div>`
        : `<div class="workout-sync-banner is-neutral">
            <span>📅</span>
            <span class="small">${esc(log.workout_sync.workout_title)} • ${esc(tr("nut.targetBase", { goal: goalLabel }))}</span>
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
              const swaps = foodObj ? N.findSmartSwaps(foodObj, it.weight_g, foods, 1) : [];
              const swap = swaps[0];
              const itemEco = N.getEcoStatus(it.co2e);
              const dispName = loggedItemName(it, foodMap);
              return `
                <div class="meal-item-row">
                  <div style="min-width:0;flex:1">
                    <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
                      <strong class="small">${esc(dispName)}</strong>
                      <span class="small dim">${it.weight_g}g</span>
                      <span class="eco-dot eco-${itemEco.status}" title="${it.co2e} kg CO₂e"></span>
                    </div>
                    <div class="small muted">${it.kcal} kcal • P ${it.p}g • C ${it.c}g • F ${it.f}g • <span style="color:${itemEco.color}">${Number(it.co2e).toFixed(2)} kg CO₂e</span></div>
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
          <div class="flex-between" style="margin-bottom:8px;gap:8px;flex-wrap:wrap">
            <div>
              <strong class="small">${slot.icon} ${esc(slotLabel)}</strong>
              <span class="small dim" style="margin-left:6px">${slotKcal} kcal${slotCo2 > 0 ? ` • ${slotCo2} kg CO₂e` : ""}</span>
            </div>
            <div class="flex-row" style="gap:6px">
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
            <div class="flex-between" style="margin-bottom:6px">
              <span class="badge" style="color:${goalInfo.color};border-color:${goalInfo.color}44">${esc(goalLabel)}</span>
              <button type="button" class="inline-rest-link" id="nut-quick-scan">📸 ${esc(tr("nut.quickScan"))}</button>
            </div>
            ${macroBar("Protein", totals.protein_g, effective.protein_g, "#38bdf8")}
            ${macroBar("Carbs", totals.carbs_g, effective.carbs_g, "#eab308")}
            ${macroBar("Fat", totals.fat_g, effective.fat_g, "#f97316")}
          </div>
        </div>
      </div>

      <div class="card eco-score-card eco-border-${eco.status}">
        <div class="flex-between" style="gap:8px;flex-wrap:wrap">
          <div>
            <div class="small dim bold">${esc(tr("nut.ecoHeader"))}</div>
            <div class="flex-row" style="gap:8px;align-items:baseline;margin-top:2px">
              <strong style="font-size:22px">${totals.co2e_kg.toFixed(2)} <span class="small muted">kg CO₂e</span></strong>
              <span class="eco-pill eco-${eco.status}">${esc(eco.label)}</span>
            </div>
          </div>
          <div class="eco-equiv">
            <span style="font-size:18px">🛵</span>
            <span class="small muted">${esc(tr("nut.ecoEquiv", { km: totals.motorbike_km }))}</span>
          </div>
        </div>
        <div class="eco-meter">
          <div class="eco-meter-fill eco-bg-${eco.status}" style="width:${ecoPct}%"></div>
          <span class="eco-tick" style="left:40%" title="3.0 kg">3.0</span>
          <span class="eco-tick" style="left:73%" title="5.5 kg">5.5</span>
        </div>
        <div class="small dim" style="margin-top:14px">${esc(tr("nut.ecoLegend"))}</div>
      </div>

      <div class="section-header" style="margin-top:4px">
        <div>
          <h3 class="section-title">${esc(tr("nut.mealLogTitle"))}</h3>
          <p class="section-sub">${esc(tr("nut.mealLogSub"))}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="nut-new-custom-food">${esc(tr("nut.newCustomFood"))}</button>
      </div>
      ${mealsHtml}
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
    const customBtn = container.querySelector("#nut-new-custom-food");
    if (customBtn) customBtn.onclick = () => openCustomFoodModal(ctx, () => renderNutritionView(container, ctx));

    container.querySelectorAll("[data-add-meal]").forEach((btn) => {
      btn.onclick = () => openAddFoodModal(ctx, btn.dataset.addMeal, dateStr, () => renderNutritionView(container, ctx));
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
  // MODAL: Add Food (Instant Cache Search + Live Smart Swap)
  // -------------------------------------------------------------------------
  function openAddFoodModal(ctx, slotId, dateStr, onDone) {
    const state = ctx.getState();
    const slot = N.MEAL_SLOTS.find((s) => s.id === slotId) || N.MEAL_SLOTS[0];
    const slotLabel = N.getMealSlotLabel(slot);
    const foods = getAllFoods(state);
    let selectedFood = null;
    let weightG = 150;
    let searchQ = "";
    let cat = "all";

    const buildSwapBoxHtml = (swaps) => {
      if (!swaps.length) return "";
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
                      <span class="eco-dot eco-${eco.status}"></span>
                      ${f.is_custom ? `<span class="badge" style="font-size:9px">${esc(tr("nut.customBadge"))}</span>` : ""}
                    </div>
                    <div class="small dim">${f.per_100g.kcal} kcal • P ${f.per_100g.p} • C ${f.per_100g.c} • F ${f.per_100g.f} • ${f.per_100g.co2e} kg CO₂e/100g</div>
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
          renderContent(root);
        };
      });

      if (!selectedFood) {
        previewEl.innerHTML = `<div class="small muted" style="text-align:center">${esc(tr("nut.pickFoodHint"))}</div>`;
        return;
      }

      const calc = N.calculateFoodItem(selectedFood, weightG);
      const eco = N.getEcoStatus(calc.co2e);
      const swaps = N.findSmartSwaps(selectedFood, weightG, foods, 2);

      previewEl.innerHTML = `
        <div class="af-selected-box">
          <div class="flex-between" style="gap:8px;margin-bottom:8px">
            <div>
              <strong class="small">${esc(foodDisplayName(selectedFood))}</strong>
              <div class="small muted">${calc.kcal} kcal • P ${calc.p}g • C ${calc.c}g • F ${calc.f}g</div>
            </div>
            <span class="eco-pill eco-${eco.status}">${calc.co2e.toFixed(2)} kg CO₂e</span>
          </div>
          <div class="flex-row" style="gap:8px;align-items:center">
            <label class="small bold" for="af-weight-in">${esc(tr("nut.weightLabel"))}</label>
            <input type="number" id="af-weight-in" class="text-input" style="width:96px;padding:7px 10px" min="1" max="5000" step="5" value="${weightG}"/>
            <button type="button" class="btn btn-primary btn-sm" id="af-confirm-add" style="flex:1">${esc(tr("nut.addToSlot", { slot: slotLabel }))}</button>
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
      wtIn.oninput = () => {
        weightG = Math.max(1, Number(wtIn.value) || 0);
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
            bindSwapButtons();
          } else {
            swapBox.remove();
          }
        } else if (html) {
          const newBox = document.createElement("div");
          newBox.className = "af-swap-box";
          newBox.innerHTML = html;
          previewEl.querySelector(".af-selected-box").appendChild(newBox);
          bindSwapButtons();
        }
      };
      wtIn.onchange = () => renderContent(root);
      bindSwapButtons();

      previewEl.querySelector("#af-confirm-add").onclick = () => {
        const finalCalc = N.calculateFoodItem(selectedFood, Number(wtIn.value) || weightG);
        const log = getOrCreateDailyLog(ctx, dateStr);
        log.meals[slotId].push({ item_id: Storage.uid("meal"), ...finalCalc });
        persistDailyLog(ctx, dateStr, log);
        ctx.closeModal();
        if (onDone) onDone();
        ctx.toast(tr("nut.toastAdded", { w: finalCalc.weight_g, name: foodDisplayName(selectedFood) }));
      };
    };

    const cats = Object.values((Seed && Seed.FOOD_CATEGORIES) || {});
    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${slot.icon} ${esc(tr("nut.addToSlot", { slot: slotLabel }))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <input type="search" id="af-search" class="text-input" placeholder="${esc(tr("nut.searchPlaceholder"))}"/>
        <div class="chip-scroll">
          <button type="button" class="filter-chip active" data-af-cat="all">${esc(tr("nut.allCats"))}</button>
          ${cats.map((c) => `<button type="button" class="filter-chip" data-af-cat="${esc(c.id)}">${esc(catLabel(c))}</button>`).join("")}
        </div>
        <div id="af-list" class="food-pick-list"></div>
        <div id="af-preview"></div>
      </div>
      `,
      (root) => {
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
    const suggested = nut.latestInbodySummary?.suggested_goal || null;
    const bmrOverride = nut.latestInbodySummary?.bmr_kcal || null;
    const preview = N.calculateNutritionTarget(p, curGoal, { inbodyBmr: bmrOverride });
    const methodNames = {
      inbody: tr("setup.methodInbody"),
      katch_mcardle: tr("setup.methodKatch"),
      mifflin_st_jeor: tr("setup.methodMifflin"),
    };

    return `
      <div class="card">
        <div class="flex-between" style="margin-bottom:10px">
          <div>
            <h3 class="section-title">${esc(tr("setup.title"))}</h3>
            <p class="section-sub">${esc(bmrOverride ? tr("setup.subInbody", { bmr: bmrOverride }) : tr("setup.subAuto"))}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="setup-scan-btn">📸 ${esc(tr("nut.quickScan"))}</button>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">${esc(tr("setup.weight"))}</label><input type="number" step="0.1" id="ns-weight" class="text-input" value="${p.weight_kg ?? 74}"/></div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.height"))}</label><input type="number" id="ns-height" class="text-input" value="${p.height_cm ?? 171}"/></div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.age"))}</label><input type="number" id="ns-age" class="text-input" value="${p.age ?? 30}"/></div>
          <div class="form-group">
            <label class="form-label">${esc(tr("setup.gender"))}</label>
            <select id="ns-gender" class="select-input">
              <option value="male" ${p.gender !== "female" ? "selected" : ""}>${esc(tr("setup.male"))}</option>
              <option value="female" ${p.gender === "female" ? "selected" : ""}>${esc(tr("setup.female"))}</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">${esc(tr("setup.pbf"))}</label><input type="number" step="0.1" id="ns-pbf" class="text-input" placeholder="17.2" value="${p.body_fat_pct ?? ""}"/></div>
          <div class="form-group">
            <label class="form-label">${esc(tr("setup.activity"))}</label>
            <select id="ns-activity" class="select-input">
              ${N.ACTIVITY_LEVELS.map((lv) => `<option value="${lv.value}" ${Number(p.activity_level) === lv.value ? "selected" : ""}>${esc(N.getActivityLabel(lv))} (${lv.short})</option>`).join("")}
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
        <div class="mini-stat-grid-4">
          <div class="mini-stat"><div class="mini-stat-label">BMR</div><div class="mini-stat-val">${preview.bmr_kcal}</div></div>
          <div class="mini-stat"><div class="mini-stat-label">TDEE</div><div class="mini-stat-val">${preview.tdee_kcal}</div></div>
          <div class="mini-stat"><div class="mini-stat-label">${esc(tr("setup.targetLabel"))}</div><div class="mini-stat-val" style="color:var(--accent)">${preview.daily_calorie_target}</div></div>
          <div class="mini-stat"><div class="mini-stat-label">${esc(tr("setup.ecoGreen"))}</div><div class="mini-stat-val" style="color:#22c55e">&lt; ${preview.co2e_green_target_kg}</div></div>
        </div>
        <div class="macro-pill-row" style="margin-top:10px">
          <span class="macro-pill p">Protein <strong>${preview.protein_g}g</strong></span>
          <span class="macro-pill c">Carbs <strong>${preview.carbs_g}g</strong></span>
          <span class="macro-pill f">Fat <strong>${preview.fat_g}g</strong></span>
        </div>
        <button type="button" class="btn btn-primary btn-block" id="ns-save-btn" style="margin-top:12px">${esc(tr("setup.saveBtn"))}</button>
      </div>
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

    container.querySelectorAll("[data-pick-goal]").forEach((btn) => {
      btn.onclick = () => {
        selectedGoal = btn.dataset.pickGoal;
        container.querySelectorAll("[data-pick-goal]").forEach((x) => x.classList.toggle("active", x === btn));
        updatePreview();
      };
    });

    container.querySelector("#setup-scan-btn").onclick = () =>
      openInBodyScanModal(ctx, () => renderNutritionView(container, ctx));

    container.querySelector("#ns-save-btn").onclick = () => {
      const profile = readProfile();
      const bmrOverride = nut.latestInbodySummary?.bmr_kcal || null;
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
      uiState.subTab = "dashboard";
      renderNutritionView(container, ctx);
    };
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
              <div class="flex-between" style="gap:8px;flex-wrap:wrap">
                <div class="flex-row" style="gap:6px;align-items:center">
                  <strong class="small">${esc(alertField(a, "title"))}</strong>
                  ${alertField(a, "note_badge") ? `<span class="badge badge-accent" style="font-size:9.5px">${esc(alertField(a, "note_badge"))}</span>` : ""}
                </div>
                <button type="button" class="btn ${a.applied !== false ? "btn-primary" : "btn-secondary"} btn-sm" data-toggle-alert="${idx}">
                  ${esc(a.applied !== false ? tr("ib.applied") : tr("ib.apply"))}
                </button>
              </div>
              <p class="small muted" style="margin:6px 0 4px">${esc(alertField(a, "message"))}</p>
              <div class="small" style="margin-bottom:6px"><strong>${esc(tr("ib.rule"))}</strong> ${esc(alertField(a, "rule_text"))}</div>
              <div class="inbody-ex-chips">
                ${(a.suggested_exercises || []).map((ex) => `<span class="chip-mini">${esc(ex)}</span>`).join("")}
              </div>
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
            <div class="seg-item"><span class="small dim">${esc(tr("ib.arms"))}</span><strong>${latest.segmental_lean.left_arm ?? "—"} / ${latest.segmental_lean.right_arm ?? "—"} kg</strong></div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.legs"))}</span><strong>${latest.segmental_lean.left_leg ?? "—"} / ${latest.segmental_lean.right_leg ?? "—"} kg</strong></div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.trunk"))}</span><strong>${latest.segmental_lean.trunk ?? "—"} kg</strong></div>
            <div class="seg-item"><span class="small dim">${esc(tr("ib.trunkFat"))}</span><strong>${latest.segmental_fat.trunk ?? "—"} kg • Lv ${latest.metrics.visceral_fat_level ?? "—"}</strong></div>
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

      <div class="section-header" style="margin-top:4px">
        <div>
          <h3 class="section-title">${esc(tr("ib.alertsTitle"))}</h3>
          <p class="section-sub">${esc(tr("ib.alertsSub"))}</p>
        </div>
      </div>
      ${alertsHtml}
    `;
  }

  function bindInBodyProgressEvents(container, ctx) {
    const state = ctx.getState();
    container.querySelector("#ib-open-scan").onclick = () =>
      openInBodyScanModal(ctx, () => renderNutritionView(container, ctx));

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
        openInBodyReviewModal(ctx, demo, null, () => renderNutritionView(container, ctx));
      };
    }

    container.querySelectorAll("[data-ib-metric]").forEach((b) => {
      b.onclick = () => {
        uiState.chartMetric = b.dataset.ibMetric;
        renderNutritionView(container, ctx);
      };
    });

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
        renderNutritionView(container, ctx);
        ctx.toast(alerts[idx].applied ? tr("ib.toastApplied") : tr("ib.toastHidden"));
      };
    });
  }

  // =========================================================================
  // MODAL: InBody Scan
  // =========================================================================
  function openInBodyScanModal(ctx, onDone) {
    let tab = "photo";
    let compressed = null;
    let statusMsg = "";

    const renderBody = (root) => {
      const apiKey = Gemini ? Gemini.getApiKey() : "";
      const hasSync = window.FitFirebaseSync && window.FitFirebaseSync.getStatus().user;

      root.querySelector("#ib-scan-body").innerHTML =
        tab === "photo"
          ? `
            <div class="form-group">
              <label class="form-label">${esc(tr("ib.step1"))}</label>
              <label class="inbody-dropzone">
                <input type="file" id="ib-file-in" accept="image/*" capture="environment" style="display:none"/>
                ${
                  compressed
                    ? `<img src="${compressed.dataUrl}" class="inbody-preview-img" alt="InBody preview"/>
                       <div class="small accent-text" style="margin-top:6px">${esc(tr("ib.compressed", { kb: Math.round(compressed.sizeBytes / 1024), w: compressed.width, h: compressed.height }))}</div>`
                    : `<span style="font-size:28px">📷</span><strong class="small">${esc(tr("ib.dropHint"))}</strong><span class="small dim">${esc(tr("ib.dropSub"))}</span>`
                }
              </label>
            </div>
            <div class="form-group">
              <label class="form-label">${esc(tr("ib.step2"))}</label>
              <input type="password" id="ib-api-key" class="text-input" placeholder="${esc(tr("ib.apiPh"))}" value="${esc(apiKey)}"/>
            </div>
            <label class="flex-row small" style="gap:8px;cursor:pointer">
              <input type="checkbox" id="ib-upload-drive" ${hasSync ? "checked" : ""}/>
              <span>${tr("ib.saveDrive")}</span>
            </label>
            ${statusMsg ? `<div class="small muted">${esc(statusMsg)}</div>` : ""}
            <button type="button" class="btn btn-primary btn-block" id="ib-analyze-btn" ${compressed ? "" : "disabled"}>${esc(tr("ib.analyzeBtn"))}</button>
            <button type="button" class="btn btn-ghost btn-sm btn-block" id="ib-demo-btn">${esc(tr("ib.demoLink"))}</button>
          `
          : `
            <div class="card-flat small muted">${tr("ib.jsonIntro")}</div>
            <button type="button" class="btn btn-secondary btn-sm" id="ib-copy-prompt">${esc(tr("ib.copyPrompt"))}</button>
            <div class="form-group">
              <label class="form-label">${esc(tr("ib.pasteLabel"))}</label>
              <textarea id="ib-json-in" class="text-input" rows="8" placeholder='{"scan_date":"2026-12-26","inbody_score":85,"weight_kg":74.2,...}'></textarea>
            </div>
            <button type="button" class="btn btn-primary btn-block" id="ib-parse-json-btn">${esc(tr("ib.parseBtn"))}</button>
          `;

      if (tab === "photo") {
        root.querySelector("#ib-file-in").onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            statusMsg = tr("ib.compressing");
            renderBody(root);
            compressed = await Drive.compressImage(file);
            statusMsg = "";
            renderBody(root);
          } catch (err) {
            statusMsg = err.message || "Error";
            renderBody(root);
          }
        };
        root.querySelector("#ib-analyze-btn").onclick = async () => {
          if (!compressed) return;
          const keyVal = root.querySelector("#ib-api-key").value.trim();
          Gemini.setApiKey(keyVal);
          const wantDrive = root.querySelector("#ib-upload-drive").checked;
          const btn = root.querySelector("#ib-analyze-btn");
          btn.disabled = true;
          btn.textContent = tr("ib.analyzing");

          let driveFileId = null;
          try {
            if (wantDrive && window.FitFirebaseSync && window.FitFirebaseSync.getStatus().user) {
              try {
                const token = await window.FitFirebaseSync.requestDriveToken();
                const up = await Drive.uploadInBodyScan(
                  compressed.blob,
                  `inbody-${Storage.todayIsoDate()}.jpg`,
                  token
                );
                driveFileId = up.fileId;
                ctx.toast("Uploaded to Google Drive!");
              } catch (dErr) {
                ctx.toast("Drive skipped: " + (dErr.message || "permission error"));
              }
            }
            const parsed = await Gemini.extractInBodyFromImage(compressed.base64, compressed.mimeType, keyVal);
            ctx.closeModal();
            openInBodyReviewModal(ctx, parsed, driveFileId, onDone);
          } catch (err) {
            btn.disabled = false;
            btn.textContent = tr("ib.analyzeBtn");
            ctx.toast(err.message || "Gemini Vision error");
          }
        };
        root.querySelector("#ib-demo-btn").onclick = () => {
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
      } else {
        root.querySelector("#ib-copy-prompt").onclick = async () => {
          try {
            await navigator.clipboard.writeText(Gemini.getCopyablePrompt());
            ctx.toast(tr("ib.copiedPrompt"));
          } catch {
            ctx.toast("Copy failed");
          }
        };
        root.querySelector("#ib-parse-json-btn").onclick = () => {
          try {
            const raw = root.querySelector("#ib-json-in").value;
            const parsed = Gemini.parseManualJson(raw);
            ctx.closeModal();
            openInBodyReviewModal(ctx, parsed, null, onDone);
          } catch (err) {
            ctx.toast(err.message);
          }
        };
      }
    };

    ctx.openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(tr("ib.scanModalTitle"))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="gap:12px">
        <div class="segmented seg-full">
          <button type="button" data-ib-tab="photo" class="active">${esc(tr("ib.tabPhoto"))}</button>
          <button type="button" data-ib-tab="json">${esc(tr("ib.tabJson"))}</button>
        </div>
        <div id="ib-scan-body" style="display:flex;flex-direction:column;gap:10px"></div>
      </div>
      `,
      (root) => {
        root.querySelectorAll("[data-ib-tab]").forEach((b) => {
          b.onclick = () => {
            tab = b.dataset.ibTab;
            root.querySelectorAll("[data-ib-tab]").forEach((x) => x.classList.toggle("active", x === b));
            renderBody(root);
          };
        });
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

          const analysis = I.analyzeInBodyScan(finalScan, nut.profile);
          finalScan.ai_insights = analysis.alerts;
          const summary = I.buildLatestSummary(finalScan, analysis, finalScan.id);
          const newTarget = N.calculateNutritionTarget(nut.profile, analysis.suggested_goal, {
            inbodyBmr: finalScan.metrics.bmr_kcal,
          });

          state.inbodyScans.unshift(finalScan);
          nut.latestInbodySummary = summary;
          nut.target = newTarget;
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
              nutritionTarget: newTarget,
              latestSummary: summary,
            });
          }

          ctx.closeModal();
          uiState.subTab = "inbody";
          if (onDone) onDone();
          ctx.toast(
            tr("ib.toastSaved", {
              goal: N.getGoalLabel(analysis.suggested_goal),
              kcal: newTarget.daily_calorie_target,
              count: analysis.alerts.length,
            })
          );
        };
      }
    );
  }

  window.FitNutritionUI = {
    renderNutritionView,
    renderHomeWidgetHtml,
    renderWorkoutAlertsBannerHtml,
    openInBodyScanModal,
    setSubTab: (t) => {
      uiState.subTab = t;
    },
  };
})();
