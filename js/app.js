// Fit Me — Main Application Controller
(function () {
  const Storage = window.FitStorage;
  const Defaults = window.FitDefaults;
  const Illu = window.ExerciseIllustrations;
  const BodyMap = window.BodyMap;
  const Audio = window.FitAudio;

  const FOCUS_AREAS = [
    "Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms",
    "Core", "Quads", "Hamstrings", "Glutes", "Calves", "Full Body",
  ];
  const EQUIPMENT_LIST = [
    "Bodyweight", "Barbell", "Dumbbell", "Cable", "Machine",
    "Kettlebell", "Pull-up Bar", "Rings", "Resistance Band",
    "Bench", "Smith Machine", "Other",
  ];
  const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAYS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WEEK_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Display & calculate Mon -> Sun while keeping stored 0..6 keys compatible
  const SESSION_COLORS = ["#f97316", "#38bdf8", "#a855f7", "#22c55e", "#a3e635", "#f43f5e", "#eab308", "#06b6d4"];
  const SUPERSET_COLORS = ["#38bdf8", "#a855f7", "#f43f5e", "#eab308", "#06b6d4", "#22c55e"];

  function getSupersetColor(group) {
    if (!group) return "#38bdf8";
    const idx = Math.max(0, group.charCodeAt(0) - 65);
    return SUPERSET_COLORS[idx % SUPERSET_COLORS.length];
  }

  function nextSupersetLabel(exercises) {
    const used = new Set(exercises.map((e) => e.supersetGroup).filter(Boolean));
    for (let i = 0; i < 26; i++) {
      const lbl = String.fromCharCode(65 + i);
      if (!used.has(lbl)) return lbl;
    }
    return "SS";
  }

  // Persistent app state
  let state = Storage.loadState();

  // Ephemeral UI state
  let ui = {
    tab: "plan", // plan | training | exercises | report
    trainingDiscipline: "all", // all | gym | calisthenics | running | hybrid
    exSearch: "",
    exCategory: "all", // all | gym | calisthenics | custom
    exArea: "All",
    exAreas: [],
    exEquips: [],
    exAreaPanelOpen: false,
    exEquipPanelOpen: false,
    exCountType: "all", // all | reps | timer
    exLimit: 40,
    exFiltersOpen: false,
    tabStack: [],
    reportPeriod: "total", // week | month | year | total | custom
    reportPreset: "",
    reportFrom: "",
    reportTo: "",
    reportTab: "overview", // overview | history
    historySearch: "",
    expandedHistoryId: null,
    selectedMuscle: null,
    activeWorkout: null, // { sessionId, sessionName, startTime, restBetweenExSec, entries: [...] }
    workoutMinimized: false,
    woExpandedEx: {},
    woExpandedPhase: {},
    woExpandedNote: {},
    woCompactReorder: false,
    guided: null,
    workoutTickHandle: null,
    restTimer: null, // { remaining, total, handle, upNext, isBetweenEx }
    setTimer: null, // { exIdx, setIdx, remaining, handle }
    exDetailTab: "guide", // guide | records
    deferredInstallPrompt: null,
  };

  // Multi-focus helpers (#10)
  function getSessionFocusAreas(sess) {
    if (!sess) return ["Full Body"];
    if (Array.isArray(sess.focusAreas) && sess.focusAreas.length) return sess.focusAreas;
    const raw = String(sess.focus || "").trim();
    if (!raw) return ["Full Body"];
    const lower = raw.toLowerCase();
    if (lower === "upper body") return ["Chest", "Back", "Shoulders", "Biceps", "Triceps"];
    if (lower === "lower body") return ["Quads", "Hamstrings", "Glutes", "Calves"];
    const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
    return parts.length ? parts : ["Full Body"];
  }

  function getCombinedDrillsForFocus(areas, phaseKey) {
    if (Defaults.getCombinedDrillsForFocus) {
      return Defaults.getCombinedDrillsForFocus(areas, phaseKey);
    }
    const list = Array.isArray(areas) && areas.length ? areas : ["Full Body"];
    const seen = new Set();
    const out = [];
    list.forEach((a) => {
      const src = phaseKey === "warmup" ? Defaults.getWarmupForFocus(a) : Defaults.getStretchesForFocus(a);
      (src || []).forEach((d) => {
        if (!seen.has(d.name)) {
          seen.add(d.name);
          out.push(JSON.parse(JSON.stringify(d)));
        }
      });
    });
    return out.slice(0, phaseKey === "warmup" ? 6 : 5);
  }

  // Smart ranking & suggestion engine for adding exercises to a session (#5, #13)
  function rankExercisesForSession(exercises, sessionFocusAreas, existingEntries = []) {
    const expanded = (sessionFocusAreas || []).flatMap((a) => {
      const l = String(a).toLowerCase();
      if (l === "upper body") return ["Chest", "Back", "Shoulders", "Biceps", "Triceps"];
      if (l === "lower body") return ["Quads", "Hamstrings", "Glutes", "Calves"];
      return [a];
    });
    const specific = expanded.filter((a) => a && a !== "Full Body");
    const hasFullBody = specific.length === 0;
    const focusSet = new Set(specific.length ? specific : ["Full Body"]);
    const usedIds = new Set(existingEntries.map((e) => e.exerciseId));
    const areaCounts = {};
    const equipCounts = {};
    const patternSet = new Set();
    existingEntries.forEach((en) => {
      const ex = getExerciseById(en.exerciseId);
      if (!ex) return;
      areaCounts[ex.focusArea] = (areaCounts[ex.focusArea] || 0) + 1;
      equipCounts[ex.equipment] = (equipCounts[ex.equipment] || 0) + 1;
      if (ex.pattern) patternSet.add(ex.pattern);
    });

    return exercises
      .map((ex) => {
        let score = 0;
        let reason = "";
        let tagType = "rec";
        const isAdded = usedIds.has(ex.id);
        const primaryMatch = hasFullBody || focusSet.has(ex.focusArea);
        const secondaryMatch = !primaryMatch && Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.some((m) => focusSet.has(m));
        const curAreaCount = areaCounts[ex.focusArea] || 0;

        if (primaryMatch) {
          score += 100;
          if (!hasFullBody && curAreaCount === 0) {
            score += 55;
            reason = `Covers ${ex.focusArea}`;
          } else if (!hasFullBody && curAreaCount === 1) {
            score += 20;
            reason = `More ${ex.focusArea}`;
          } else {
            reason = ex.focusArea;
          }
        } else if (secondaryMatch) {
          score += 42;
          reason = "Synergy";
          tagType = "synergy";
        } else if (ex.focusArea === "Core" && existingEntries.length >= 2 && !areaCounts.Core) {
          score += 28;
          reason = "Core finisher";
          tagType = "synergy";
        }

        if (ex.pattern && !patternSet.has(ex.pattern)) score += 16;
        if (["Barbell", "Dumbbell", "Bodyweight", "Pull-up Bar"].includes(ex.equipment)) score += 10;
        if (equipCounts[ex.equipment] >= 3) score -= 8;
        if (ex.difficulty === "Beginner" || ex.difficulty === "Intermediate") score += 4;
        // Boost foundational multi-joint compounds so "Recommended" doesn't fall back to alphabetical curls
        const compoundPatterns = new Set([
          "squat", "bench_press", "deadlift", "rdl", "pull_up", "row",
          "overhead_press", "lunge", "dip", "push_up", "hip_thrust", "lat_pulldown",
        ]);
        if (compoundPatterns.has(ex.pattern)) score += 24;
        if (Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length >= 2) score += 10;
        if (/^barbell back squat$|^barbell bench press$|^conventional barbell deadlift$|^pull-up$|^overhead press|^barbell bent-over row$|^bulgarian split squat/i.test(ex.name)) {
          score += 14;
        }
        if (isAdded) {
          score -= 120;
          reason = "Added";
          tagType = "added";
        }
        return { ex, score, reason, tagType, primaryMatch, secondaryMatch, isAdded };
      })
      .sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name));
  }

  function scoreExerciseSearchMatch(ex, rawQuery) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (!q) return 1;
    const name = String(ex.name || "").toLowerCase();
    const focus = String(ex.focusArea || "").toLowerCase();
    const equip = String(ex.equipment || "").toLowerCase();
    const cat = String(ex.category || "").toLowerCase();
    const notes = String(ex.notes || "").toLowerCase();
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wordRe = new RegExp(`(^|[\\s\\-/(])${escaped}`, "i");
    if (name === q) return 100;
    if (name.startsWith(q)) return 90;
    if (wordRe.test(name)) return 75;
    if (isRunningEx(ex) && /^(run|jog|sprint|cardio|treadmill|pace|walk)/i.test(q)) return 65;
    if (wordRe.test(focus) || wordRe.test(equip) || wordRe.test(cat)) return 45;
    if (name.includes(q)) return 25;
    const extra = `${ex.category === "warmup" ? "warm up warm-up" : ""} ${ex.category === "stretch" ? "stretch stretching cooldown cool-down" : ""} ${isRunningEx(ex) ? "cardio running run pace" : ""}`;
    if (`${focus} ${equip} ${cat} ${notes} ${extra}`.toLowerCase().includes(q)) return 10;
    return 0;
  }

  // Browser / Mobile Hardware Back Button Guard (#9)
  let currentModalOnClose = null;
  let lastBackHandledAt = 0;
  function pushBackGuard() {
    try {
      if (!window.history || !window.history.pushState) return;
      if (window.history.state && window.history.state.fitmeGuard === "active") return;
      window.history.pushState({ fitmeGuard: "active" }, "");
    } catch {}
  }

  function handleBackNavigation() {
    const now = Date.now();
    if (now - lastBackHandledAt < 80) return;
    lastBackHandledAt = now;

    // 0. Hands-free runners (interval, single-set, guided warm-up / stretch), then overlays
    const givExit = document.querySelector("#guided-interval-root #giv-exit");
    if (givExit) {
      givExit.click();
      return;
    }
    const shfExit = document.querySelector("#set-hf-root #shf-exit");
    if (shfExit) {
      shfExit.click();
      return;
    }
    if (ui.guided) {
      closeGuided(true);
      return;
    }
    if (document.getElementById("sb-replace-root")) {
      document.getElementById("sb-replace-root").remove();
      return;
    }
    if (document.getElementById("dur-root")) {
      closeDurationPicker();
      return;
    }
    // 1. Custom select popover
    if (activeSelectMenu) {
      closeCustomSelect();
      return;
    }
    // 2. Rest overlay (keep workout, just skip? No — better minimize workout overlay)
    // 3. Mobile numpad
    const numpadRoot = document.getElementById("numpad-root");
    if (numpadRoot && !numpadRoot.classList.contains("hidden")) {
      closeNumpad();
      return;
    }
    // 4. Open modal / sheet
    const modalRoot = document.getElementById("modal-root");
    if (modalRoot && !modalRoot.classList.contains("hidden")) {
      const cb = currentModalOnClose;
      currentModalOnClose = null;
      closeModal();
      if (cb) cb();
      return;
    }
    // 5. Full-screen live workout overlay -> minimize instead of exiting!
    if (ui.activeWorkout && !ui.workoutMinimized) {
      ui.workoutMinimized = true;
      renderWorkoutOverlay();
      updateActiveBanner();
      return;
    }
    // 6. Report sub-tab History -> back to Overview
    if (ui.tab === "report" && ui.reportTab === "history") {
      ui.reportTab = "overview";
      render();
      return;
    }
    // 7. Non-home tab -> go back to the previously visited tab (not always Plan)
    if (ui.tabStack.length) {
      const prev = ui.tabStack.pop();
      switchTab(prev, { fromPop: true });
      return;
    }
    if (ui.tab !== "plan") {
      switchTab("plan", { fromPop: true });
      return;
    }
    // 8. Nothing left to go back to: never exit silently, ask first
    askExitApp();
  }

  let exitingApp = false;
  function askExitApp() {
    showConfirmModal({
      title: "Exit Fit Me?",
      message: "Are you sure you want to close the app?",
      confirmText: "Exit",
      cancelText: "Stay",
      danger: true,
      onConfirm: () => {
        exitingApp = true;
        try {
          window.history.back();
        } catch {}
        setTimeout(() => {
          try {
            window.close();
          } catch {}
        }, 300);
      },
    });
  }

  function hasAnyOverlayOrSubpage() {
    const modalRoot = document.getElementById("modal-root");
    const numpadRoot = document.getElementById("numpad-root");
    return Boolean(
      activeSelectMenu ||
        (numpadRoot && !numpadRoot.classList.contains("hidden")) ||
        (modalRoot && !modalRoot.classList.contains("hidden")) ||
        (ui.activeWorkout && !ui.workoutMinimized) ||
        (ui.tab === "report" && ui.reportTab === "history") ||
        ui.tab !== "plan"
    );
  }

  function persistActiveWorkout() {
    state.activeWorkout = ui.activeWorkout || null;
    save();
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function save() {
    Storage.saveState(state);
    if (window.FitFirebaseSync) {
      window.FitFirebaseSync.schedulePush();
    }
  }

  function mobilityExercises() {
    const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const warmups = (Defaults.ALL_WARMUPS || []).map((d) => ({
      ...d,
      id: `warmup-${slug(d.name)}`,
      category: "warmup",
      countType: "timer",
      difficulty: "Mobility",
      secondaryMuscles: [],
      notes: d.tip || "",
      isMobility: true,
    }));
    const stretches = (Defaults.ALL_STRETCHES || []).map((d) => ({
      ...d,
      id: `stretch-${slug(d.name)}`,
      category: "stretch",
      countType: "timer",
      difficulty: "Mobility",
      secondaryMuscles: [],
      notes: d.tip || "",
      isMobility: true,
    }));
    return [...warmups, ...stretches];
  }

  function allExercisesWithMobility() {
    return [...allExercises(), ...mobilityExercises()];
  }

  function allExercises() {
    return [...state.customExercises, ...(window.EXERCISES_DATA || [])];
  }

  function getExerciseById(id) {
    return allExercises().find((e) => e.id === id) || mobilityExercises().find((e) => e.id === id) || null;
  }

  function getSessionById(id) {
    return state.sessions.find((s) => s.id === id) || null;
  }

  function getActivePlan() {
    return state.plans.find((p) => p.id === state.settings.activePlanId) || state.plans[0];
  }

  function toast(msg) {
    const root = document.getElementById("toast-root");
    // Keep at most 1 toast visible so rapid taps never stack over UI cards
    root.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent =
      window.FitI18n && window.FitI18n.isVi() ? window.FitI18n.translateText(String(msg || "")) : msg;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 2200);
  }

  const THEME_MODE_KEY = "fit_me_theme_mode";
  function getThemeMode() {
    try {
      const m = localStorage.getItem(THEME_MODE_KEY);
      if (m === "auto" || m === "light" || m === "dark") return m;
    } catch {}
    return "auto";
  }

  function resolveThemeByTime() {
    const h = new Date().getHours();
    return h >= 6 && h < 18 ? "light" : "dark";
  }

  function setThemeMode(mode) {
    try {
      localStorage.setItem(THEME_MODE_KEY, mode);
    } catch {}
    // Always keep state.settings.theme strictly 'light' | 'dark' for Firestore rules compatibility
    state.settings.theme = mode === "auto" ? resolveThemeByTime() : mode;
    save();
    applyTheme();
  }

  function applyTheme() {
    const mode = getThemeMode();
    if (mode === "auto") {
      state.settings.theme = resolveThemeByTime();
    }
    const theme = state.settings.theme || "dark";
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#f3f6fb" : "#0b0f17";
    const toggleBtn = document.getElementById("btn-theme-toggle");
    if (toggleBtn) {
      toggleBtn.title = mode === "auto" ? `Theme: Auto (${theme})` : `Theme: ${mode === "light" ? "Light" : "Dark"}`;
    }
    const icon = document.getElementById("theme-icon");
    if (icon) {
      if (mode === "auto") {
        // Half-contrast sun/moon auto theme icon (distinct from a clock)
        icon.innerHTML = '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/><line x1="12" y1="3" x2="12" y2="21"/>';
      } else {
        icon.innerHTML =
          theme === "light"
            ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
            : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
      }
    }
  }

  // Date helpers (Mon-start week: Mon -> Sun)
  function startOfWeekSun(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = (d.getDay() + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
    d.setDate(d.getDate() - diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function isSameLocalDay(a, b) {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  function estimateSessionMin(session) {
    if (!session || !session.exercises.length) return 0;
    const sets = session.exercises.reduce((sum, e) => sum + (Number(e.sets) || 3), 0);
    return Math.max(10, Math.round(sets * 2.6));
  }

  // Exercise history lookup
  function getExerciseHistoryRecords(exerciseId) {
    const records = [];
    const sorted = [...state.workoutHistory].sort((a, b) => new Date(b.date) - new Date(a.date));
    for (const wo of sorted) {
      const entry = (wo.entries || []).find((en) => en.exerciseId === exerciseId);
      if (!entry) continue;
      const doneSets = (entry.sets || []).filter((s) => s.completed);
      if (!doneSets.length) continue;
      const maxWeight = Math.max(0, ...doneSets.map((s) => Number(s.weight) || 0));
      const maxReps = Math.max(0, ...doneSets.map((s) => Number(s.reps) || 0));
      const maxSec = Math.max(0, ...doneSets.map((s) => Number(s.durationSec) || 0));
      const volume = doneSets.reduce((sum, s) => sum + (s.reps ? (Number(s.weight) || 0) * s.reps : 0), 0);
      records.push({
        workoutId: wo.id,
        sessionName: wo.sessionName,
        date: wo.date,
        sets: doneSets,
        maxWeight,
        maxReps,
        maxSec,
        volume,
      });
    }
    return records;
  }

  // Last completed sets for progressive-overload pre-fill (prefers matching sessionId)
  function getLastSetsForExercise(exerciseId, preferredSessionId = null) {
    const sorted = [...state.workoutHistory].sort((a, b) => new Date(b.date) - new Date(a.date));
    let fallback = null;
    for (const wo of sorted) {
      const entry = (wo.entries || []).find((en) => en.exerciseId === exerciseId);
      if (!entry) continue;
      const done = (entry.sets || []).filter((s) => s.completed);
      if (!done.length) continue;
      if (preferredSessionId && wo.sessionId === preferredSessionId) return done;
      if (!fallback) fallback = done;
    }
    return fallback;
  }

  // Running, walking & treadmill helpers (kph / incline % / pace min:km)
  const RUNNING_DEFAULTS = {
    "treadmill-incline-walk": { speedKph: 5, inclinePct: 10, sec: 1200 },
    "treadmill-easy-walk": { speedKph: 4, inclinePct: 1, sec: 900 },
    "treadmill-jogging": { speedKph: 8, inclinePct: 1, sec: 1200 },
    "treadmill-tempo-run": { speedKph: 10.5, inclinePct: 1, sec: 900 },
    "treadmill-sprint-intervals": { speedKph: 14, inclinePct: 1, sec: 30 },
    "outdoor-brisk-walk": { speedKph: 5.5, sec: 1800 },
    "outdoor-easy-run": { speedKph: 8.5, sec: 1500 },
    "easy-recovery-run": { speedKph: 8.5, sec: 1500 },
    "tempo-run": { speedKph: 11, sec: 1200 },
    "running-strides": { speedKph: 15, sec: 20 },
    "hill-sprints": { speedKph: 12, sec: 20 },
  };
  function isTreadmillEx(ex) {
    if (!ex) return false;
    return /treadmill/i.test(`${ex.id || ""} ${ex.name || ""}`);
  }
  function isRunningEx(ex) {
    if (!ex) return false;
    if (ex.isRunning || ex.category === "cardio") return true;
    if (isTreadmillEx(ex)) return true;
    return Boolean(RUNNING_DEFAULTS[ex.id]);
  }
  function getRunningDefaults(ex) {
    return (ex && RUNNING_DEFAULTS[ex.id]) || { speedKph: 6, inclinePct: isTreadmillEx(ex) ? 1 : 0, sec: 900 };
  }
  function formatPaceFromKph(kph) {
    const v = Number(kph);
    if (!isFinite(v) || v <= 0) return "—";
    const totalSec = Math.round(3600 / v);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}/km`;
  }
  function calcEntryDistanceKm(sets) {
    if (!Array.isArray(sets)) return 0;
    return sets.reduce((sum, st) => {
      const spd = Number(st.speedKph);
      const sec = Number(st.durationSec);
      if (spd > 0 && sec > 0) return sum + (spd * sec) / 3600;
      return sum;
    }, 0);
  }
  function formatKm(km) {
    const v = Number(km) || 0;
    return `${v < 10 ? v.toFixed(2) : v.toFixed(1)} km`;
  }
  function estimate1RM(weightKg, reps) {
    const w = Number(weightKg) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    return r === 1 ? w : w * (1 + r / 30);
  }
  function isCalisthenicsEx(ex) {
    return Boolean(ex && ex.category === "calisthenics" && !isRunningEx(ex));
  }
  function getUserBodyweightKg() {
    if (Array.isArray(state.weightLog) && state.weightLog.length) {
      const latest = [...state.weightLog].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      if (latest && Number(latest.weight) > 20) return Number(latest.weight);
    }
    const profW = state.nutrition && state.nutrition.profile && Number(state.nutrition.profile.weight_kg);
    return profW > 20 ? profW : 70;
  }
  function getExerciseUnit(exerciseId) {
    if (
      exerciseId &&
      state.exerciseUnits &&
      (state.exerciseUnits[exerciseId] === "kg" || state.exerciseUnits[exerciseId] === "lb")
    ) {
      return state.exerciseUnits[exerciseId];
    }
    return (state.settings && state.settings.unit) || "kg";
  }

  function toggleExerciseUnit(exerciseId) {
    if (!exerciseId) return (state.settings && state.settings.unit) || "kg";
    if (!state.exerciseUnits || typeof state.exerciseUnits !== "object") state.exerciseUnits = {};
    const cur = getExerciseUnit(exerciseId);
    const next = cur === "kg" ? "lb" : "kg";
    if (next === ((state.settings && state.settings.unit) || "kg")) {
      delete state.exerciseUnits[exerciseId];
    } else {
      state.exerciseUnits[exerciseId] = next;
    }
    save();
    return next;
  }

  function getActiveTimerResumeHandlers() {
    if (!ui._resumeHandlers) ui._resumeHandlers = new Set();
    return ui._resumeHandlers;
  }

  function notifyIfEnabled(title, body, opts = {}) {
    if (state.settings && state.settings.notificationsEnabled === false) return;
    if (Audio && typeof Audio.showNotification === "function") {
      Audio.showNotification(title, body, opts);
    }
  }

  function getEffectiveLoadKg(ex, weightKg) {
    const w = Number(weightKg) || 0;
    if (isCalisthenicsEx(ex)) {
      return Math.max(0, Math.round((getUserBodyweightKg() + w) * 10) / 10);
    }
    return Math.max(0, w);
  }
  function formatCalisWeightInput(weightKg, unit) {
    const v = Storage.fromKg(weightKg || 0, unit);
    if (Math.abs(v) < 0.05) return "BW";
    return v > 0 ? `+${v}` : String(v);
  }
  function getExerciseRecords(exerciseId) {
    const ex = getExerciseById(exerciseId);
    const isCalis = isCalisthenicsEx(ex);
    let bestWeightKg = 0;
    let best1RM = 0;
    let bestReps = 0;
    let bestSpeedKph = 0;
    let bestSec = 0;
    const points = [];
    const sorted = state.workoutHistory
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    for (const wo of sorted) {
      for (const en of wo.entries || []) {
        if (en.exerciseId !== exerciseId) continue;
        let maxW = 0, maxR = 0, maxSpd = 0, maxSec = 0, max1rm = 0;
        for (const st of en.sets || []) {
          if (st.completed === false || st.tag === "W") continue;
          const rawW = Number(st.weight) || 0;
          const effW = isCalis ? getEffectiveLoadKg(ex, rawW) : rawW;
          const r = Number(st.reps) || 0;
          const spd = Number(st.speedKph) || 0;
          const sec = Number(st.durationSec) || 0;
          if (effW > maxW) maxW = effW;
          if (r > maxR) maxR = r;
          if (spd > maxSpd) maxSpd = spd;
          if (sec > maxSec) maxSec = sec;
          const rm = estimate1RM(effW, r);
          if (rm > max1rm) max1rm = rm;
        }
        if (maxW > bestWeightKg) bestWeightKg = maxW;
        if (max1rm > best1RM) best1RM = max1rm;
        if (maxR > bestReps) bestReps = maxR;
        if (maxSpd > bestSpeedKph) bestSpeedKph = maxSpd;
        if (maxSec > bestSec) bestSec = maxSec;
        if (maxW > 0 || maxR > 0 || maxSpd > 0 || maxSec > 0) {
          points.push({ date: wo.date, weight: maxW, reps: maxR, oneRM: max1rm, speedKph: maxSpd, sec: maxSec });
        }
      }
    }
    return { bestWeightKg, best1RM, bestReps, bestSpeedKph, bestSec, points };
  }
  function getExerciseLastNote(exerciseId) {
    const sorted = state.workoutHistory
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    for (const wo of sorted) {
      for (const en of wo.entries || []) {
        if (en.exerciseId === exerciseId && en.note && String(en.note).trim()) {
          return String(en.note).trim();
        }
      }
    }
    return "";
  }
  function getProgressionHint(ex, entry, unit) {
    if (!ex || !entry || !Array.isArray(entry.sets)) return "";
    const isRun = isRunningEx(ex);
    const prevSets = entry.sets.map((s) => s.prev).filter(Boolean);
    if (!prevSets.length) return "";
    if (isRun) {
      const topSpd = Math.max(...prevSets.map((p) => Number(p.speedKph) || 0));
      if (topSpd > 0) return `Next: try ${(topSpd + 0.5).toFixed(1)} kph (+0.5)`;
      return "";
    }
    if (ex.countType === "timer") {
      const topSec = Math.max(...prevSets.map((p) => Number(p.durationSec) || 0));
      if (topSec > 0) return `Next: try ${Storage.formatSecs(topSec + 5)} (+5s)`;
      return "";
    }
    const topWt = Math.max(...prevSets.map((p) => Number(p.weight) || 0));
    const topRep = Math.max(...prevSets.map((p) => Number(p.reps) || 0));
    if (topWt > 0) {
      const stepKg = unit === "lb" ? Storage.toKg(5, "lb") : 2.5;
      return `Next: try ${Storage.formatWeight(topWt + stepKg, unit)} or ${topRep + 1} reps`;
    }
    if (topRep > 0) return `Next: try ${topRep + 1} reps (+1)`;
    return "";
  }
  function computeWeeklyStreak(workouts) {
    if (!workouts || !workouts.length) return 0;
    const weekKeys = new Set(
      workouts.map((w) => {
        const ws = startOfWeekSun(new Date(w.date));
        return `${ws.getFullYear()}-${ws.getMonth()}-${ws.getDate()}`;
      })
    );
    let streak = 0;
    const cursor = startOfWeekSun(new Date());
    const curKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (!weekKeys.has(curKey)) {
      cursor.setDate(cursor.getDate() - 7);
    }
    while (true) {
      const k = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      if (!weekKeys.has(k)) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 7);
    }
    return streak;
  }
  function renderExerciseProgressSvg(points, unit, mode) {
    if (!points || points.length < 2) return "";
    const vals = points.map((p) =>
      mode === "speed" ? p.speedKph : mode === "timer" ? p.sec : mode === "weight" ? Storage.fromKg(p.weight, unit) : p.reps
    );
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);
    const W = 320;
    const H = 110;
    const padX = 14;
    const padY = 14;
    const xStep = (W - padX * 2) / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => {
      const x = padX + i * xStep;
      const y = H - padY - ((v - minV) / span) * (H - padY * 2);
      return [x, y];
    });
    const dLine = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const dArea = `${dLine} L${pts[pts.length - 1][0].toFixed(1)},${(H - padY).toFixed(1)} L${pts[0][0].toFixed(1)},${(H - padY).toFixed(1)} Z`;
    const lblUnit = mode === "speed" ? "kph" : mode === "timer" ? "s" : mode === "weight" ? unit : "reps";
    return `
      <div class="progress-chart-box">
        <div class="flex-between small muted" style="margin-bottom:4px">
          <span>Progress (${vals.length} sessions)</span>
          <strong style="color:var(--accent)">Peak: ${maxV} ${lblUnit}</strong>
        </div>
        <svg viewBox="0 0 ${W} ${H}" class="progress-chart-svg" preserveAspectRatio="none">
          <path d="${dArea}" fill="rgba(163, 230, 53, 0.14)"/>
          <path d="${dLine}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          ${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--accent)"/>`).join("")}
        </svg>
        <div class="flex-between small dim" style="font-size:10px">
          <span>${new Date(points[0].date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
          <span>${new Date(points[points.length - 1].date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
        </div>
      </div>
    `;
  }
  function openPaceCalculatorModal(currentKph, onApply) {
    let kph = Math.max(0.5, Math.min(40, Number(currentKph) || 8));
    const draw = () => {
      const totalSec = Math.round(3600 / kph);
      const pm = Math.floor(totalSec / 60);
      const ps = totalSec % 60;
      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">Speed ⇄ Pace</h3>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">Speed (kph)</label>
              <input type="text" inputmode="none" readonly class="text-input numpad-field" id="pc-kph" value="${kph}" style="text-align:center;font-weight:800"/>
            </div>
            <div class="form-group">
              <label class="form-label">Pace (min/km)</label>
              <div class="flex-row" style="gap:4px;align-items:center">
                <input type="text" inputmode="none" readonly class="text-input numpad-field" id="pc-pm" value="${pm}" style="text-align:center;font-weight:800"/>
                <span class="bold">:</span>
                <input type="text" inputmode="none" readonly class="text-input numpad-field" id="pc-ps" value="${String(ps).padStart(2, "0")}" style="text-align:center;font-weight:800"/>
              </div>
            </div>
          </div>
          <div class="flex-row flex-wrap" style="gap:6px">
            <span class="small muted">Presets:</span>
            ${[[5, "Walk 5 kph"], [8.5, "Easy 7:03"], [10, "6:00/km"], [12, "5:00/km"], [15, "4:00/km"]]
              .map(([v, lbl]) => `<button type="button" class="focus-select-chip ${Math.abs(kph - v) < 0.1 ? "active" : ""}" data-pc-pre="${v}">${lbl}</button>`)
              .join("")}
          </div>
          <button type="button" class="btn btn-primary btn-block" id="pc-apply">Apply ${kph} kph (${formatPaceFromKph(kph)})</button>
        </div>
        `,
        (root) => {
          const kIn = root.querySelector("#pc-kph");
          const mIn = root.querySelector("#pc-pm");
          const sIn = root.querySelector("#pc-ps");
          if (kIn) kIn.onclick = () => openNumpad({ label: "Speed (kph)", value: String(kph), unitSuffix: "kph", allowDecimal: true, step: 0.5, inputEl: kIn, onDone: (n) => { kph = Math.max(0.5, Math.min(40, Number(n) || kph)); draw(); } });
          if (mIn) mIn.onclick = () => openNumpad({ label: "Pace Minutes", value: String(pm), unitSuffix: "min", allowDecimal: false, step: 1, inputEl: mIn, onDone: (n) => { const sec = Math.max(1, Math.round(Number(n) || 0)) * 60 + ps; kph = Math.max(0.5, Math.min(40, Math.round((3600 / sec) * 10) / 10)); draw(); } });
          if (sIn) sIn.onclick = () => openNumpad({ label: "Pace Seconds", value: String(ps), unitSuffix: "sec", allowDecimal: false, step: 5, inputEl: sIn, onDone: (n) => { const sec = Math.max(1, pm * 60 + Math.min(59, Math.max(0, Math.round(Number(n) || 0)))); kph = Math.max(0.5, Math.min(40, Math.round((3600 / sec) * 10) / 10)); draw(); } });
          root.querySelectorAll("[data-pc-pre]").forEach((b) => {
            b.onclick = () => { kph = Number(b.dataset.pcPre); draw(); };
          });
          const ap = root.querySelector("#pc-apply");
          if (ap) ap.onclick = () => { closeModal(); if (onApply) onApply(kph); };
        }
      );
    };
    draw();
  }
  function openIntervalTimerModal(workSec = 30, restSec = 60, rounds = 6, onApplyTotal, meta = {}) {
    let wS = workSec;
    let rS = restSec;
    let rN = rounds;
    const drawSetup = () => {
      const totalPlanned = (wS + rS) * rN;
      openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Hands-Free Interval</h3>
            <p class="small muted" style="margin:2px 0 0">${esc(meta.title || "Running Interval")}${meta.sub ? ` • ${esc(meta.sub)}` : ""}</p>
          </div>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:12px">
          <div class="flex-row flex-wrap" style="gap:6px">
            <span class="small muted">Presets:</span>
            ${[[20, 10, 8, "Tabata 20/10"], [30, 60, 6, "30/60 × 6"], [60, 60, 5, "1m/1m × 5"], [120, 60, 4, "2m/1m × 4"]]
              .map(([w, r, n, lbl]) => `<button type="button" class="focus-select-chip ${wS === w && rS === r && rN === n ? "active" : ""}" data-iv-pre="${w}:${r}:${n}">${lbl}</button>`)
              .join("")}
          </div>
          <div class="form-row-2" style="grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
            <div class="form-group" style="margin:0"><label class="form-label">Work (s)</label><input type="text" inputmode="none" readonly class="text-input numpad-field" id="iv-w" value="${wS}" style="text-align:center"/></div>
            <div class="form-group" style="margin:0"><label class="form-label">Rest (s)</label><input type="text" inputmode="none" readonly class="text-input numpad-field" id="iv-r" value="${rS}" style="text-align:center"/></div>
            <div class="form-group" style="margin:0"><label class="form-label">Rounds</label><input type="text" inputmode="none" readonly class="text-input numpad-field" id="iv-n" value="${rN}" style="text-align:center"/></div>
          </div>
          <div class="small muted" style="text-align:center">Total planned: <strong style="color:var(--accent)">${Storage.formatSecs(totalPlanned)}</strong></div>
          <button type="button" class="btn btn-primary btn-block" id="iv-start-guided">▶ Start Hands-Free</button>
          <button type="button" class="btn btn-secondary btn-block" id="iv-log">Log Total (${Storage.formatSecs(totalPlanned)}) Without Timer</button>
        </div>
        `,
        (root) => {
          root.querySelectorAll("[data-iv-pre]").forEach((b) => {
            b.onclick = () => {
              const [w, r, n] = b.dataset.ivPre.split(":").map(Number);
              wS = w; rS = r; rN = n;
              drawSetup();
            };
          });
          const wIn = root.querySelector("#iv-w");
          if (wIn) wIn.onclick = () => openNumpad({ label: "Work Seconds", value: String(wS), unitSuffix: "s", allowDecimal: false, step: 5, inputEl: wIn, onDone: (n) => { wS = Math.max(5, Math.round(Number(n) || 30)); drawSetup(); } });
          const rIn = root.querySelector("#iv-r");
          if (rIn) rIn.onclick = () => openNumpad({ label: "Rest Seconds", value: String(rS), unitSuffix: "s", allowDecimal: false, step: 5, inputEl: rIn, onDone: (n) => { rS = Math.max(0, Math.round(Number(n) || 0)); drawSetup(); } });
          const nIn = root.querySelector("#iv-n");
          if (nIn) nIn.onclick = () => openNumpad({ label: "Rounds", value: String(rN), unitSuffix: "rds", allowDecimal: false, step: 1, inputEl: nIn, onDone: (n) => { rN = Math.max(1, Math.min(30, Math.round(Number(n) || 6))); drawSetup(); } });
          const lg = root.querySelector("#iv-log");
          if (lg) lg.onclick = () => { closeModal(); if (onApplyTotal) onApplyTotal(totalPlanned); };
          const st = root.querySelector("#iv-start-guided");
          if (st) st.onclick = () => {
            closeModal();
            launchGuidedInterval(wS, rS, rN, onApplyTotal, meta);
          };
        }
      );
    };
    drawSetup();
  }

  function launchGuidedInterval(wS, rS, rN, onApplyTotal, meta = {}) {
    const steps = [{ kind: "prep", secs: 5, round: 1, label: "GET READY" }];
    for (let r = 1; r <= rN; r++) {
      steps.push({ kind: "work", secs: wS, round: r, label: "WORK" });
      if (rS > 0 && r < rN) {
        steps.push({ kind: "rest", secs: rS, round: r, label: "REST" });
      }
    }
    const allSecs = steps.reduce((a, x) => a + x.secs, 0);
    const totalWorkRest = (wS + rS) * rN - rS;
    let idx = 0;
    let remaining = steps[0].secs;
    let stepEndsAt = Date.now() + remaining * 1000;
    let paused = false;
    let handle = null;
    let wake = null;
    const reqWake = () => {
      try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((wl) => (wake = wl)).catch(() => {}); } catch {}
    };
    reqWake();
    pushBackGuard();
    if (Audio && typeof Audio.startKeepAlive === "function") {
      Audio.startKeepAlive({ title: meta.title || "Hands-Free Interval", artist: "Fit Me", duration: steps[0].secs, position: 0 });
    }

    const cleanup = () => {
      if (handle) { clearInterval(handle); handle = null; }
      getActiveTimerResumeHandlers().delete(syncWallClock);
      try { if (wake) wake.release(); } catch {}
      const old = document.getElementById("guided-interval-root");
      if (old) old.remove();
      syncBodyScrollLock();
    };

    const draw = () => {
      let root = document.getElementById("guided-interval-root");
      if (!root) {
        root = document.createElement("div");
        root.id = "guided-interval-root";
        root.className = "guided-root";
        document.body.appendChild(root);
      }
      const step = steps[idx];
      const circ = 2 * Math.PI * 98;
      const frac = Math.max(0, Math.min(1, remaining / Math.max(1, step.secs)));
      const doneSecs = steps.slice(0, idx).reduce((a, x) => a + x.secs, 0) + (step.secs - remaining);
      const nextStep = steps[idx + 1];
      const gx = meta.exercise || null;
      root.innerHTML = `
        <div class="guided-sheet mode-${step.kind}">
          <div class="guided-top">
            <button type="button" class="btn btn-ghost btn-sm" id="giv-exit">✕ Exit</button>
            <div class="guided-progress-label">Round ${step.round}/${rN}</div>
            <div class="guided-total">${esc(Storage.formatSecs(Math.max(0, allSecs - doneSecs)))} left</div>
          </div>
          <div class="guided-bar"><span style="width:${Math.min(100, (doneSecs / Math.max(1, allSecs)) * 100).toFixed(1)}%"></span></div>
          <div class="guided-center">
            <div class="guided-kicker">${esc(step.label)}</div>
            <div class="rest-ring-wrap">
              <svg viewBox="0 0 224 224" class="rest-ring-svg">
                <circle cx="112" cy="112" r="98" class="rest-ring-bg"/>
                <circle cx="112" cy="112" r="98" class="rest-ring-fg" id="giv-ring-fg" style="stroke-dasharray:${circ.toFixed(1)};stroke-dashoffset:${(circ * (1 - frac)).toFixed(1)}"/>
              </svg>
              <div class="rest-ring-center">
                <div class="rest-time-big" id="giv-time">${Storage.formatClock(remaining)}</div>
                <div class="rest-time-sub">${step.kind === "work" ? "of " + esc(Storage.formatSecs(step.secs)) : esc(Storage.formatSecs(step.secs)) + (step.kind === "prep" ? " start" : " recovery")}</div>
              </div>
            </div>
            ${
              gx
                ? `<button type="button" class="guided-drill" id="giv-open-guide" style="width:100%;text-align:left;cursor:pointer;border:none">
                    <div class="guided-thumb">${Illu.renderThumb(gx)}</div>
                    <div class="guided-drill-info">
                      <strong>${esc(meta.title || gx.name)}</strong>
                      <div class="small muted">${esc(meta.sub || `${Storage.formatSecs(wS)} work / ${Storage.formatSecs(rS)} rest`)}</div>
                      <div class="small" style="color:var(--accent);margin-top:2px">Tap for full guide (?)</div>
                    </div>
                  </button>`
                : `<div class="guided-drill">
                    <div class="guided-drill-info" style="text-align:center;width:100%">
                      <strong>${esc(meta.title || "Running Interval")}</strong>
                      <div class="small muted">${esc(meta.sub || `${Storage.formatSecs(wS)} work / ${Storage.formatSecs(rS)} rest`)}</div>
                    </div>
                  </div>`
            }
            ${nextStep ? `<div class="guided-next small muted">Next: <strong>${esc(nextStep.label)} (${Storage.formatSecs(nextStep.secs)})</strong></div>` : `<div class="guided-next small muted">Final interval — finish strong!</div>`}
          </div>
          <div class="guided-controls">
            <button type="button" class="btn btn-secondary guided-ctl" id="giv-prev" ${idx === 0 ? "disabled" : ""}>← Prev</button>
            <button type="button" class="btn btn-primary guided-ctl guided-main" id="giv-pause">${paused ? "▶ Resume" : "⏸ Pause"}</button>
            <button type="button" class="btn btn-secondary guided-ctl" id="giv-next">${idx >= steps.length - 1 ? "Done ✓" : "Next →"}</button>
          </div>
        </div>
      `;
      root.querySelector("#giv-exit").onclick = cleanup;
      const gBtn = root.querySelector("#giv-open-guide");
      if (gBtn && gx) {
        gBtn.onclick = () => {
          paused = true;
          draw();
          openExerciseDetail(gx.id);
        };
      }
      root.querySelector("#giv-pause").onclick = () => {
        paused = !paused;
        if (!paused) stepEndsAt = Date.now() + remaining * 1000;
        draw();
      };
      root.querySelector("#giv-prev").onclick = () => advance(-1);
      root.querySelector("#giv-next").onclick = () => advance(1);
    };

    const advance = (dir, carryOverMs = 0) => {
      const curStep = steps[idx];
      if (dir > 0 && curStep && curStep.kind === "work" && typeof meta.onRoundDone === "function") {
        meta.onRoundDone(curStep.round - 1);
      }
      const next = idx + dir;
      if (next >= steps.length) {
        cleanup();
        if (state.settings.soundEnabled) Audio.playTimerDone();
        notifyIfEnabled("Fit Me", `${meta.title || "Hands-Free"} complete!`, { tag: "fitme-timer-done", renotify: true });
        if (onApplyTotal) onApplyTotal(totalWorkRest);
        else renderWorkoutOverlay();
        return true;
      }
      idx = Math.max(0, next);
      stepEndsAt = Date.now() + steps[idx].secs * 1000 - carryOverMs;
      remaining = Math.max(0, Math.ceil((stepEndsAt - Date.now()) / 1000));
      if (state.settings.soundEnabled && carryOverMs < 1500) {
        if (steps[idx].kind === "work") Audio.playGo();
        else Audio.playBeep();
      }
      if (carryOverMs < 1500) draw();
      return false;
    };

    let lastTickSec = remaining;
    const syncWallClock = () => {
      if (paused) return;
      if (document.visibilityState === "visible") reqWake();
      const now = Date.now();
      let step = steps[idx];
      while (stepEndsAt <= now) {
        const overshoot = now - stepEndsAt;
        const finished = advance(1, overshoot);
        if (finished) return;
        step = steps[idx];
      }
      const nextRem = Math.max(0, Math.ceil((stepEndsAt - now) / 1000));
      const changed = nextRem !== lastTickSec;
      remaining = nextRem;
      lastTickSec = nextRem;
      if (changed && remaining > 0 && state.settings.soundEnabled) {
        if (remaining <= 5) Audio.playCountdownTick(remaining);
        else if (typeof Audio.playRunTick === "function") Audio.playRunTick(step.kind === "work");
      }
      if (Audio && typeof Audio.updateMediaSession === "function") {
        Audio.updateMediaSession({
          title: `${step.label} ${Storage.formatClock(remaining)} — ${meta.title || "Interval"}`,
          artist: `Fit Me • Round ${step.round}/${rN}`,
          duration: step.secs,
          position: Math.max(0, step.secs - remaining),
        });
      }
      const t = document.getElementById("giv-time");
      if (t) t.textContent = Storage.formatClock(remaining);
      const ring = document.getElementById("giv-ring-fg");
      if (ring) {
        const circ = 2 * Math.PI * 98;
        const frac = Math.max(0, Math.min(1, remaining / Math.max(1, step.secs)));
        ring.style.strokeDashoffset = String(circ * (1 - frac));
      }
    };

    getActiveTimerResumeHandlers().add(syncWallClock);
    if (state.settings.soundEnabled) {
      if (steps[0].kind === "prep" && steps[0].secs <= 5) Audio.playCountdownTick(steps[0].secs);
      else Audio.playBeep();
    }
    draw();
    handle = setInterval(syncWallClock, 500);
  }

  function formatPrevSet(prev, unit) {
    if (!prev) return "—";
    if (prev.speedKph != null) {
      const inc = prev.inclinePct != null ? ` ${prev.inclinePct}%` : "";
      return `${prev.speedKph} kph${inc}`;
    }
    if (prev.durationSec != null) return Storage.formatSecs(prev.durationSec);
    const wt = prev.weight > 0 ? Storage.fromKg(prev.weight, unit) : "BW";
    return `${wt}×${prev.reps ?? 0}`;
  }

  // Modal helpers + unified centered in-app confirm/prompt dialogs
  function syncBodyScrollLock() {
    const modalOpen = !document.getElementById("modal-root").classList.contains("hidden");
    const woOpen = ui.activeWorkout && !ui.workoutMinimized;
    document.body.classList.toggle("modal-open", Boolean(modalOpen || woOpen));
  }

  // Custom Dropdown Popover Enhancer (replaces sharp native OS <select> menus)
  let activeSelectMenu = null;
  function closeCustomSelect() {
    if (activeSelectMenu) {
      activeSelectMenu.menu.remove();
      activeSelectMenu.trigger.setAttribute("aria-expanded", "false");
      activeSelectMenu = null;
    }
  }

  document.addEventListener("click", (e) => {
    if (activeSelectMenu && !activeSelectMenu.menu.contains(e.target) && !activeSelectMenu.trigger.contains(e.target)) {
      closeCustomSelect();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCustomSelect();
  });
  window.addEventListener("resize", closeCustomSelect);
  window.addEventListener(
    "scroll",
    (e) => {
      if (activeSelectMenu && !activeSelectMenu.menu.contains(e.target)) {
        closeCustomSelect();
      }
    },
    true
  );

  function enhanceSelects(scope) {
    if (!scope) return;
    scope.querySelectorAll("select.select-input").forEach((sel) => {
      if (sel.dataset.enhanced === "1") return;
      sel.dataset.enhanced = "1";

      const wrap = document.createElement("div");
      wrap.className = "cselect-wrap";
      if (sel.style.flex) {
        wrap.style.flex = sel.style.flex === "1" ? "1 1 0%" : sel.style.flex;
        wrap.style.minWidth = "0";
        wrap.style.width = "auto";
      }
      if (sel.style.minWidth) wrap.style.minWidth = sel.style.minWidth;

      sel.style.display = "none";
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "cselect-trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");

      const updateLabel = () => {
        const opt = sel.options[sel.selectedIndex];
        trigger.innerHTML = `<span class="cselect-label">${esc(opt ? opt.textContent : "")}</span>
          <svg class="cselect-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      };
      updateLabel();
      wrap.appendChild(trigger);

      trigger.onclick = (e) => {
        e.stopPropagation();
        if (activeSelectMenu && activeSelectMenu.trigger === trigger) {
          closeCustomSelect();
          return;
        }
        closeCustomSelect();

        const menu = document.createElement("div");
        menu.className = "cselect-menu";
        menu.setAttribute("role", "listbox");

        Array.from(sel.options).forEach((opt, i) => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = `cselect-option ${i === sel.selectedIndex ? "selected" : ""}`;
          item.setAttribute("role", "option");
          item.innerHTML = `<span>${esc(opt.textContent)}</span>${i === sel.selectedIndex ? "<span>✓</span>" : ""}`;
          item.onclick = () => {
            sel.selectedIndex = i;
            sel.value = opt.value;
            updateLabel();
            closeCustomSelect();
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          };
          menu.appendChild(item);
        });

        document.body.appendChild(menu);
        const rect = trigger.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 12;
        const spaceAbove = rect.top - 12;
        menu.style.width = `${Math.max(rect.width, 160)}px`;
        menu.style.left = `${Math.min(Math.max(10, rect.left), window.innerWidth - Math.max(rect.width, 160) - 10)}px`;
        if (spaceBelow < 180 && spaceAbove > spaceBelow) {
          menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
          menu.style.maxHeight = `${Math.min(260, spaceAbove)}px`;
        } else {
          menu.style.top = `${rect.bottom + 6}px`;
          menu.style.maxHeight = `${Math.min(260, spaceBelow)}px`;
        }

        trigger.setAttribute("aria-expanded", "true");
        activeSelectMenu = { menu, trigger };
      };
    });
  }

  // Modal for Warm-Up / Stretching Drill Guide (Visual + Prep + Steps + Tips)
  function openDrillGuideModal(rawDrill, phaseKey = "warmup", onClose = null) {
    const drill = Defaults.enrichDrill(rawDrill, phaseKey);
    const isWarmup = phaseKey === "warmup";
    const fakeEx = {
      name: drill.name,
      focusArea: drill.focusArea || "Full Body",
      equipment: drill.equipment || "Bodyweight",
      pattern: drill.pattern || (isWarmup ? "lateral_raise" : "hyperextension"),
    };

    openModal(
      `
      <div class="modal-header">
        <div>
          <span class="phase-kicker" style="color:${isWarmup ? "#f59e0b" : "#22d3ee"}">${isWarmup ? "WARM-UP GUIDE" : "STRETCHING GUIDE"}</span>
          <h3 class="modal-title">${esc(drill.name)}</h3>
        </div>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        ${Illu.renderDualGuide(fakeEx)}
        <div class="flex-row flex-wrap">
          <span class="badge ${isWarmup ? "badge-orange" : "badge-sky"}">${Storage.formatSecs(drill.durationSec || 40)} hold / flow</span>
          <span class="badge badge-accent">${esc(drill.focusArea || "Mobility")}</span>
          <span class="badge">${esc(drill.equipment || "Bodyweight")}</span>
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--accent);margin-bottom:5px">Preparation</div>
          <p style="margin:0;font-size:13.5px;line-height:1.48">${esc(drill.preparation)}</p>
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--sky);margin-bottom:6px">Execution</div>
          <ol class="guide-list">
            ${(Array.isArray(drill.execution) ? drill.execution : [drill.execution]).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join("")}
          </ol>
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--orange);margin-bottom:6px">Key Tips</div>
          <ul class="guide-list">
            ${(Array.isArray(drill.keyTips) ? drill.keyTips : [drill.keyTips]).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join("")}
          </ul>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-primary btn-sm" data-close-modal>Got It</button>
      </div>
      `,
      (root) => {
        if (onClose) {
          root.querySelectorAll("[data-close-modal]").forEach((btn) => {
            btn.onclick = () => onClose();
          });
        }
      }
    );
  }

  function openModal(html, onBind, opts = {}) {
    closeCustomSelect();
    const root = document.getElementById("modal-root");
    root.classList.toggle("is-dialog", Boolean(opts.isDialog));
    const sheetCls = ["modal-sheet"];
    if (opts.isDialog) sheetCls.push("dialog-compact");
    if (opts.sheetClass) sheetCls.push(opts.sheetClass);
    root.innerHTML = `<div class="${sheetCls.join(" ")}">${html}</div>`;
    root.classList.remove("hidden");
    currentModalOnClose = opts.onClose || null;
    pushBackGuard();
    syncBodyScrollLock();
    root.onclick = (e) => {
      if (e.target === root) {
        const cb = currentModalOnClose;
        currentModalOnClose = null;
        closeModal();
        if (cb) cb();
      }
    };
    root.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.onclick = () => {
        const cb = currentModalOnClose;
        currentModalOnClose = null;
        closeModal();
        if (cb) cb();
      };
    });
    if (onBind) onBind(root);
    enhanceSelects(root);
    enhanceDurationInputs(root);
    if (window.FitI18n && window.FitI18n.isVi()) {
      window.FitI18n.applyDom(root);
    }
  }

  function closeModal() {
    closeCustomSelect();
    currentModalOnClose = null;
    const root = document.getElementById("modal-root");
    root.classList.add("hidden");
    root.classList.remove("is-dialog");
    root.innerHTML = "";
    syncBodyScrollLock();
  }

  function showConfirmModal({
    title = "Confirm",
    message = "",
    confirmText = "Confirm",
    cancelText = "Cancel",
    danger = false,
    icon = null,
    onConfirm,
  }) {
    openModal(
      `
      <div class="modal-body" style="text-align:center;padding:24px 20px 18px;gap:10px">
        <div class="dialog-icon ${danger ? "danger" : "accent"}">${icon || (danger ? "!" : "?")}</div>
        <h3 class="modal-title" style="font-size:18px">${esc(title)}</h3>
        ${message ? `<p class="small muted" style="margin:0;line-height:1.45">${esc(message)}</p>` : ""}
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid var(--border)">
        <button class="btn btn-secondary" data-close-modal>${esc(cancelText)}</button>
        <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="dlg-confirm-btn">${esc(confirmText)}</button>
      </div>
      `,
      (root) => {
        const okBtn = root.querySelector("#dlg-confirm-btn");
        okBtn.focus();
        okBtn.onclick = () => {
          closeModal();
          if (onConfirm) onConfirm();
        };
      },
      { isDialog: true }
    );
  }

  function showPromptModal({
    title = "Edit Value",
    message = "",
    label = "",
    value = "",
    placeholder = "",
    inputType = "number",
    step = "0.5",
    min = "0",
    max = "",
    presets = [],
    allowEmpty = false,
    confirmText = "Save",
    onConfirm,
  }) {
    const presetHtml = presets.length
      ? `<div class="preset-pills">${presets
          .map((p) => `<button type="button" class="btn btn-secondary btn-sm" data-preset="${esc(p.value)}">${esc(p.label)}</button>`)
          .join("")}</div>`
      : "";

    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(title)}</h3>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        ${message ? `<p class="small muted" style="margin:0">${esc(message)}</p>` : ""}
        <div class="form-group">
          ${label ? `<label class="form-label">${esc(label)}</label>` : ""}
          <input type="${esc(inputType)}" class="text-input" id="dlg-prompt-in" value="${esc(value)}"
            placeholder="${esc(placeholder)}" ${inputType === "number" ? `step="${esc(step)}" min="${esc(min)}" ${max !== "" ? `max="${esc(max)}"` : ""}` : ""} />
        </div>
        ${presetHtml}
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <button class="btn btn-secondary" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="dlg-prompt-ok">${esc(confirmText)}</button>
      </div>
      `,
      (root) => {
        const inp = root.querySelector("#dlg-prompt-in");
        const submit = () => {
          const raw = inp.value.trim();
          if (!raw && !allowEmpty) {
            toast("Please enter a value");
            return;
          }
          closeModal();
          if (onConfirm) onConfirm(raw);
        };
        inp.focus();
        inp.select();
        inp.onkeydown = (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          } else if (e.key === "Escape") {
            closeModal();
          }
        };
        root.querySelectorAll("[data-preset]").forEach((btn) => {
          btn.onclick = () => {
            inp.value = btn.dataset.preset;
            inp.focus();
          };
        });
        root.querySelector("#dlg-prompt-ok").onclick = submit;
      },
      { isDialog: true }
    );
  }

  // Barbell & Dumbbell Plate Calculator (kg & lb)
  const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25];
  const DB_PLATES_KG = [10, 5, 2.5, 1.25];
  const PLATES_LB = [45, 35, 25, 10, 5, 2.5];
  const DB_PLATES_LB = [10, 5, 2.5, 1.25];
  const TIMER_ICON_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/></svg>`;
  const CHEVRON_EDIT_SVG = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="opacity:0.72"><polyline points="6 9 12 15 18 9"/></svg>`;
  const HISTORY_ICON_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`;

  function getBarWeightInUnit(barKg, unit) {
    if (unit !== "lb") return barKg;
    if (barKg === 0) return 0;
    if (Math.abs(barKg - 20) < 0.2) return 45;
    if (Math.abs(barKg - 15) < 0.2) return 35;
    if (Math.abs(barKg - 10) < 0.2) return 25;
    return Storage.fromKg(barKg, "lb");
  }

  function plateClass(w) {
    if (w >= 45 || w === 25) return "p25kg";
    if (w === 35 || w === 20) return "p20";
    if (w === 15) return "p15";
    if (w === 10) return "p10";
    if (w === 5) return "p5";
    if (w === 2.5) return "p25";
    return "p125";
  }

  function calcPlatesPerSide(targetTotalKg, baseWeightKg, plateSet = PLATES_KG) {
    const perSide = Math.max(0, (targetTotalKg - baseWeightKg) / 2);
    let rem = Math.round(perSide * 100) / 100;
    const counts = {};
    const plates = [];
    for (const p of plateSet) {
      const n = Math.floor((rem + 0.001) / p);
      if (n > 0) {
        counts[p] = n;
        for (let i = 0; i < n; i++) plates.push(p);
        rem = Math.round((rem - n * p) * 100) / 100;
      } else {
        counts[p] = 0;
      }
    }
    return { counts, plates, remainder: rem, perSide };
  }

  function isBarbellLike(ex) {
    return ex && (ex.equipment === "Barbell" || ex.equipment === "Smith Machine");
  }

  function isDumbbellLike(ex) {
    return ex && ex.equipment === "Dumbbell";
  }

  function isKettlebellLike(ex) {
    return ex && ex.equipment === "Kettlebell";
  }

  function formatPlateHint(ex, entry, unit) {
    if (!ex || (!isBarbellLike(ex) && !isDumbbellLike(ex) && !isKettlebellLike(ex))) return "";
    const firstActive = entry.sets.find((s) => !s.completed) || entry.sets[0];
    const wKg = firstActive ? Number(firstActive.weight) || 0 : 0;
    if (isBarbellLike(ex)) {
      const barKg = ex.equipment === "Smith Machine" ? 0 : Number(state.settings.barbellWeightKg ?? 20);
      const isLb = unit === "lb";
      const barDisp = getBarWeightInUnit(barKg, unit);
      const targetDisp = isLb ? Storage.fromKg(wKg, "lb") : wKg;
      const plateSet = isLb ? PLATES_LB : PLATES_KG;
      const { plates, remainder } = calcPlatesPerSide(targetDisp, barDisp, plateSet);
      if (targetDisp <= barDisp) {
        return `Plates: Bar ${barDisp}${unit} only`;
      }
      const grouped = plateSet.map((p) => {
        const n = plates.filter((x) => x === p).length;
        return n ? `${n > 1 ? n + "×" : ""}${p}` : "";
      }).filter(Boolean).join(" + ");
      return `Plates/side (${barDisp}${unit} bar): ${grouped || "0"}${remainder > 0.1 ? ` (+${remainder})` : ""}`;
    }
    if (isKettlebellLike(ex)) {
      const val = Storage.fromKg(wKg, unit);
      return `Kettlebell: ${val} ${unit} bell`;
    }
    // Dumbbell: show per hand + total ×2
    const perHand = Storage.fromKg(wKg, unit);
    const total = Storage.fromKg(wKg * 2, unit);
    return `${perHand} ${unit}/hand • ${total} ${unit} total`;
  }

  function openKettlebellPickerModal(exIdx, setIdx = 0) {
    const wo = ui.activeWorkout;
    if (!wo) return;
    const entry = wo.entries[exIdx];
    const ex = getExerciseById(entry.exerciseId);
    const unit = getExerciseUnit(entry.exerciseId);
    const bellsKg = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40];
    let selectedKg = Number((entry.sets[setIdx] && entry.sets[setIdx].weight) || 12);
    let bellCount = 1;

    function draw() {
      const totalKg = selectedKg * bellCount;
      openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Kettlebell Selector</h3>
            <div class="small muted">${esc(ex ? ex.name : "")}</div>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="kpi-grid-2">
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">Per Bell</div>
              <div class="kpi-value" style="color:var(--accent)">${Storage.formatWeight(selectedKg, unit)}</div>
            </div>
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">Total (${bellCount} bell${bellCount > 1 ? "s" : ""})</div>
              <div class="kpi-value" style="color:var(--sky)">${Storage.formatWeight(totalKg, unit)}</div>
            </div>
          </div>
          <div class="segmented" style="align-self:center">
            <button type="button" data-kb-cnt="1" class="${bellCount === 1 ? "active" : ""}">1 Kettlebell</button>
            <button type="button" data-kb-cnt="2" class="${bellCount === 2 ? "active" : ""}">2 Kettlebells</button>
          </div>
          <div class="kb-grid">
            ${bellsKg
              .map(
                (kg) => `
              <button type="button" class="kb-bell-btn ${selectedKg === kg ? "active" : ""}" data-kb-wt="${kg}">
                <span>${kg} kg</span>
                <span style="font-size:10px;opacity:0.75">${Math.round(kg * 2.2)} lb</span>
              </button>`
              )
              .join("")}
          </div>
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn btn-secondary" id="kb-apply-one">Apply Set ${setIdx + 1}</button>
          <button class="btn btn-primary" id="kb-apply-all">Apply All Sets</button>
        </div>
        `,
        (root) => {
          root.querySelectorAll("[data-kb-cnt]").forEach((b) => {
            b.onclick = () => { bellCount = Number(b.dataset.kbCnt); draw(); };
          });
          root.querySelectorAll("[data-kb-wt]").forEach((b) => {
            b.onclick = () => { selectedKg = Number(b.dataset.kbWt); draw(); };
          });
          root.querySelector("#kb-apply-one").onclick = () => {
            const val = selectedKg * bellCount;
            if (entry.sets[setIdx]) entry.sets[setIdx].weight = val;
            persistActiveWorkout();
            closeModal();
            renderWorkoutOverlay({ focusExIdx: exIdx });
          };
          root.querySelector("#kb-apply-all").onclick = () => {
            const val = selectedKg * bellCount;
            entry.sets.forEach((s) => { if (!s.completed) s.weight = val; });
            persistActiveWorkout();
            closeModal();
            renderWorkoutOverlay({ focusExIdx: exIdx });
          };
        }
      );
    }
    draw();
  }

  // Duration picker (hours / minutes / seconds) -----------------------------------
  function closeDurationPicker() {
    const r = document.getElementById("dur-root");
    if (r) r.remove();
  }

  function openDurationPicker({ title = "Duration", hint = "", value = 60, max = 3600, min = 0, onApply, secondaryLabel = "", onApplySecondary = null }) {
    closeDurationPicker();
    let total = Math.max(min, Math.min(max, Math.round(Number(value) || 0)));
    const root = document.createElement("div");
    root.id = "dur-root";
    root.className = "dur-root";
    document.body.appendChild(root);
    pushBackGuard();
    const presets = [15, 30, 45, 60, 90, 120, 180, 300];
    const draw = () => {
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const sec = total % 60;
      const col = (key, val, lbl) => `
        <div class="dur-col">
          <button type="button" class="dur-step" data-dur-step="${key}:1" aria-label="More ${lbl}">▲</button>
          <div class="dur-val">${String(val).padStart(2, "0")}</div>
          <button type="button" class="dur-step" data-dur-step="${key}:-1" aria-label="Less ${lbl}">▼</button>
          <div class="dur-unit">${lbl}</div>
        </div>`;
      root.innerHTML = `
        <div class="dur-sheet">
          <h3 class="modal-title" style="margin:0">${esc(title)}</h3>
          ${hint ? `<p class="small muted" style="margin:0">${esc(hint)}</p>` : ""}
          <div class="dur-cols">${col("h", h, "hr")}<span class="dur-sep">:</span>${col("m", m, "min")}<span class="dur-sep">:</span>${col("s", sec, "sec")}</div>
          <div class="dur-total">${esc(Storage.formatSecs(total))}</div>
          <div class="dur-presets">
            ${presets.filter((x) => x <= max).map((x) => `<button type="button" class="filter-chip ${x === total ? "active" : ""}" data-dur-preset="${x}">${esc(Storage.formatSecs(x))}</button>`).join("")}
          </div>
          ${
            secondaryLabel && typeof onApplySecondary === "function"
              ? `<button type="button" class="btn btn-secondary btn-sm btn-block" data-dur-secondary>${esc(secondaryLabel)}</button>`
              : ""
          }
          <div class="dur-actions">
            <button type="button" class="btn btn-secondary" data-dur-cancel>Cancel</button>
            <button type="button" class="btn btn-primary" data-dur-ok>Apply</button>
          </div>
        </div>`;
      root.querySelectorAll("[data-dur-step]").forEach((b) => {
        b.onclick = () => {
          const [k, d] = b.dataset.durStep.split(":");
          const unitSec = k === "h" ? 3600 : k === "m" ? 60 : 5;
          const dir = Number(d);
          let next = total + dir * unitSec;
          if (k === "s") next = total + dir * 5 - ((total + dir * 5) % 5);
          total = Math.max(min, Math.min(max, next));
          draw();
        };
      });
      root.querySelectorAll("[data-dur-preset]").forEach((b) => {
        b.onclick = () => {
          total = Number(b.dataset.durPreset);
          draw();
        };
      });
      root.querySelector("[data-dur-cancel]").onclick = closeDurationPicker;
      root.querySelector("[data-dur-ok]").onclick = () => {
        const v = total;
        closeDurationPicker();
        if (onApply) onApply(v);
      };
      const secBtn = root.querySelector("[data-dur-secondary]");
      if (secBtn && typeof onApplySecondary === "function") {
        secBtn.onclick = () => {
          const v = total;
          closeDurationPicker();
          onApplySecondary(v);
        };
      }
    };
    root.onclick = (e) => {
      if (e.target === root) closeDurationPicker();
    };
    draw();
  }

  // Turn <input type="number" data-dur> (seconds) into a tappable "2m" button
  function enhanceDurationInputs(scope) {
    (scope || document).querySelectorAll("input[data-dur]:not([data-dur-ready])").forEach((inp) => {
      inp.dataset.durReady = "1";
      inp.style.display = "none";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dur-btn";
      const sync = () => (btn.textContent = Storage.formatSecs(Number(inp.value) || 0));
      sync();
      btn.onclick = () =>
        openDurationPicker({
          title: "Set time",
          value: Number(inp.value) || 0,
          min: Number(inp.min) || 0,
          max: Number(inp.max) || 3600,
          onApply: (sec) => {
            inp.value = String(sec);
            sync();
            inp.dispatchEvent(new Event("input", { bubbles: true }));
            inp.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
      inp.insertAdjacentElement("afterend", btn);
    });
  }

  // Custom Mobile Numeric Keypad (keeps normal keyboard for text/search/textarea inputs)
  let activeNumpad = null;
  function closeNumpad() {
    if (activeNumpad && activeNumpad.outsideHandler) {
      document.removeEventListener("pointerdown", activeNumpad.outsideHandler, true);
    }
    if (activeNumpad && activeNumpad.inputEl) {
      activeNumpad.inputEl.classList.remove("numpad-active-input");
    }
    activeNumpad = null;
    document.body.classList.remove("numpad-open");
    const root = document.getElementById("numpad-root");
    if (root) {
      root.classList.add("hidden");
      root.innerHTML = "";
    }
  }

  function openNumpad({
    label = "Enter value",
    value = "",
    unitSuffix = "",
    allowDecimal = true,
    allowNegative = false,
    step = 1,
    inputEl = null,
    equipButton = null, // { label, onClick }
    onChange,
    onDone,
  }) {
    if (activeNumpad && activeNumpad.outsideHandler) {
      document.removeEventListener("pointerdown", activeNumpad.outsideHandler, true);
    }
    if (activeNumpad && activeNumpad.inputEl) {
      activeNumpad.inputEl.classList.remove("numpad-active-input");
    }
    let buf = String(value == null ? "" : value);
    let fresh = true;
    activeNumpad = { inputEl, outsideHandler: null };
    document.body.classList.add("numpad-open");
    if (inputEl) {
      inputEl.classList.add("numpad-active-input");
      setTimeout(() => {
        try {
          inputEl.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch {}
      }, 30);
    }
    pushBackGuard();

    const root = document.getElementById("numpad-root");
    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
    const localizedLabel = isViMode && window.FitI18n ? window.FitI18n.translateText(label) : label;
    const localizedUnit = isViMode
      ? unitSuffix === "reps"
        ? "lần"
        : unitSuffix === "sets"
          ? "set"
          : unitSuffix
      : unitSuffix;
    const stepLabel = step % 1 === 0 ? String(step) : String(step);
    const isNegInit = String(buf).trim().startsWith("-") || Number(buf) < 0;
    const equipHtml = equipButton
      ? `<button type="button" class="numpad-equip-btn" id="np-equip-btn">◎ ${esc(isViMode && window.FitI18n ? window.FitI18n.translateText(equipButton.label) : equipButton.label)}</button>`
      : allowNegative
        ? `<div class="numpad-sign-seg" role="group" aria-label="${isViMode ? "Chế độ mức tạ" : "Weight mode"}">
            <button type="button" class="numpad-sign-btn ${!isNegInit ? "active is-plus" : ""}" data-np-sign="plus">${isViMode ? "+ Đeo tạ" : "+ Weighted"}</button>
            <button type="button" class="numpad-sign-btn ${isNegInit ? "active is-minus" : ""}" data-np-sign="minus">${isViMode ? "− Trợ lực" : "− Assisted"}</button>
          </div>`
        : "";

    root.innerHTML = `
      <div class="numpad-sheet">
        <div class="numpad-head">
          <div class="numpad-meta">
            <div class="numpad-label">${esc(localizedLabel)}</div>
            <div class="numpad-display" id="np-display">${esc(buf || "0")}${localizedUnit ? ` <span style="font-size:15px;color:var(--text-muted)">${esc(localizedUnit)}</span>` : ""}</div>
          </div>
          ${equipHtml}
        </div>
        <div class="numpad-grid">
          <button type="button" class="numpad-key" data-np="7">7</button>
          <button type="button" class="numpad-key" data-np="8">8</button>
          <button type="button" class="numpad-key" data-np="9">9</button>
          <button type="button" class="numpad-key fn-key" data-np="back" aria-label="Backspace">⌫</button>

          <button type="button" class="numpad-key" data-np="4">4</button>
          <button type="button" class="numpad-key" data-np="5">5</button>
          <button type="button" class="numpad-key" data-np="6">6</button>
          <button type="button" class="numpad-key step-key" data-np="minus">−${stepLabel}</button>

          <button type="button" class="numpad-key" data-np="1">1</button>
          <button type="button" class="numpad-key" data-np="2">2</button>
          <button type="button" class="numpad-key" data-np="3">3</button>
          <button type="button" class="numpad-key step-key" data-np="plus">+${stepLabel}</button>

          <button type="button" class="numpad-key fn-key" data-np="clear">C</button>
          <button type="button" class="numpad-key" data-np="0">0</button>
          <button type="button" class="numpad-key fn-key" data-np="${allowDecimal ? "." : "00"}">${allowDecimal ? "." : "00"}</button>
          <button type="button" class="numpad-key done-key" data-np="done">${isViMode ? "Xong" : "Done"}</button>
        </div>
      </div>
    `;
    root.classList.remove("hidden");

    const syncSignButtons = () => {
      if (!allowNegative) return;
      const neg = String(buf).trim().startsWith("-") || Number(buf) < 0;
      const pBtn = root.querySelector('[data-np-sign="plus"]');
      const mBtn = root.querySelector('[data-np-sign="minus"]');
      if (pBtn) pBtn.className = `numpad-sign-btn ${!neg ? "active is-plus" : ""}`;
      if (mBtn) mBtn.className = `numpad-sign-btn ${neg ? "active is-minus" : ""}`;
    };

    const syncDisplay = () => {
      const disp = root.querySelector("#np-display");
      if (disp) {
        disp.innerHTML = `${esc(buf || "0")}${localizedUnit ? ` <span style="font-size:15px;color:var(--text-muted)">${esc(localizedUnit)}</span>` : ""}`;
      }
      syncSignButtons();
      const num = Number(buf) || 0;
      if (inputEl) inputEl.value = buf === "" ? "0" : buf;
      if (onChange) onChange(num);
    };

    const outsideHandler = (e) => {
      if (!activeNumpad) return;
      if (root.contains(e.target)) return;
      if (inputEl && (e.target === inputEl || inputEl.contains(e.target))) return;
      if (onDone) onDone(Number(buf) || 0);
      closeNumpad();
    };
    activeNumpad.outsideHandler = outsideHandler;
    setTimeout(() => {
      if (activeNumpad && activeNumpad.outsideHandler === outsideHandler) {
        document.addEventListener("pointerdown", outsideHandler, true);
      }
    }, 0);

    root.onclick = (e) => {
      if (e.target === root) {
        if (onDone) onDone(Number(buf) || 0);
        closeNumpad();
      }
    };

    const eqBtn = root.querySelector("#np-equip-btn");
    if (eqBtn && equipButton) {
      eqBtn.onclick = () => {
        closeNumpad();
        equipButton.onClick();
      };
    }

    root.querySelectorAll("[data-np-sign]").forEach((btn) => {
      btn.onclick = () => {
        if (!allowNegative) return;
        fresh = false;
        const n = Math.abs(Number(buf) || 0);
        if (btn.dataset.npSign === "minus") {
          buf = n === 0 ? "-" : String(-n);
        } else {
          buf = n === 0 ? "0" : String(n);
        }
        syncDisplay();
      };
    });

    root.querySelectorAll("[data-np]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.np;
        if (key === "done") {
          if (onDone) onDone(Number(buf) || 0);
          closeNumpad();
          return;
        }
        if (key === "clear") {
          buf = "";
          fresh = false;
        } else if (key === "back") {
          fresh = false;
          buf = buf.slice(0, -1);
        } else if (key === "plus") {
          fresh = false;
          const next = Math.round(((Number(buf) || 0) + step) * 100) / 100;
          buf = String(next);
        } else if (key === "minus") {
          fresh = false;
          const rawNext = Math.round(((Number(buf) || 0) - step) * 100) / 100;
          const next = allowNegative ? rawNext : Math.max(0, rawNext);
          buf = String(next);
        } else if (key === ".") {
          if (fresh) { buf = "0."; fresh = false; }
          else if (!buf.includes(".")) buf = (buf || "0") + ".";
        } else {
          if (fresh) { buf = key; fresh = false; }
          else if (buf === "0") buf = key;
          else if (buf.length < 7) buf += key;
        }
        syncDisplay();
      };
    });
  }

  const DISCIPLINE_META = {
    gym: { id: "gym", icon: "🏋️", label: "Gym", short: "Gym", color: "#a3e635" },
    calisthenics: { id: "calisthenics", icon: "🤸", label: "Calisthenics", short: "Calis", color: "#06b6d4" },
    running: { id: "running", icon: "🏃", label: "Running", short: "Running", color: "#22c55e" },
    hybrid: { id: "hybrid", icon: "⚡", label: "Hybrid", short: "Hybrid", color: "#f97316" },
  };

  function getActiveGoalId() {
    return (state.nutrition && state.nutrition.target && state.nutrition.target.goal) || "recomp";
  }

  function getSessionDiscipline(sess) {
    if (!sess) return "gym";
    if (sess.discipline && DISCIPLINE_META[sess.discipline]) return sess.discipline;
    const list = Array.isArray(sess.exercises) ? sess.exercises : [];
    if (!list.length) return "gym";
    let runCnt = 0;
    let calisCnt = 0;
    let gymCnt = 0;
    list.forEach((cfg) => {
      const ex = getExerciseById(cfg.exerciseId);
      if (isRunningEx(ex)) runCnt += 1;
      else if (isCalisthenicsEx(ex)) calisCnt += 1;
      else gymCnt += 1;
    });
    if (runCnt > 0 && runCnt >= list.length * 0.45 && gymCnt === 0) return "running";
    if (runCnt > 0 && (gymCnt > 0 || calisCnt > 0)) {
      // Pure running workout with 1–2 core/ankle drills still counts as Running
      const nonRunCoreOrAnkle = list.filter((cfg) => {
        const ex = getExerciseById(cfg.exerciseId);
        return ex && !isRunningEx(ex) && ["Core", "Calves", "Back"].includes(ex.focusArea);
      }).length;
      if (runCnt + nonRunCoreOrAnkle === list.length && runCnt >= 1 && gymCnt <= 1) return "running";
      return "hybrid";
    }
    if (runCnt > 0) return "running";
    if (calisCnt > 0 && gymCnt > 0) {
      if (sess.isDefault) return "gym";
      if (calisCnt >= list.length * 0.7) return "calisthenics";
      if (gymCnt >= list.length * 0.6) return "gym";
      return "hybrid";
    }
    if (calisCnt > 0) return "calisthenics";
    return "gym";
  }

  // Per-Discipline Difficulty Advisor Modal (Gym, Calisthenics, Running + Active Goal)
  function openLevelAdvisorModal(onApply, opts = {}) {
    const prof = state.settings.fitnessProfile || { deadliftKg: "", pushups: "", pullups: "", run5kMin: "" };
    const goalId = getActiveGoalId();
    const goalLabel =
      window.FitNutritionEngine && typeof window.FitNutritionEngine.getGoalLabel === "function"
        ? window.FitNutritionEngine.getGoalLabel(goalId)
        : goalId;
    const applyLabel = opts.applyLabel || "Apply to All Sessions";

    function computeAndDraw(root) {
      const dl = Number(root.querySelector("#lv-dl").value) || 0;
      const pu = Number(root.querySelector("#lv-pu").value) || 0;
      const pullRaw = root.querySelector("#lv-pull").value.trim();
      const r5 = Number(root.querySelector("#lv-5k").value) || 0;
      const res = Defaults.suggestDifficulty({
        deadliftKg: dl,
        pushups: pu,
        pullups: pullRaw === "" ? null : Number(pullRaw),
        run5kMin: r5,
      });
      const colorMap = { easy: "#22c55e", medium: "#f59e0b", hard: "#f43f5e" };
      const lblMap = { easy: "Easy", medium: "Medium", hard: "Hard" };
      const pill = (icon, name, lv, detail) => `
        <div class="lv-disc-pill" style="border-color:${colorMap[lv]}44">
          <span class="small muted">${icon} ${name}</span>
          <strong style="color:${colorMap[lv]};font-size:15px">${lblMap[lv]}</strong>
          ${detail ? `<span class="small dim" style="font-size:10.5px">${esc(detail)}</span>` : ""}
        </div>
      `;
      const box = root.querySelector("#lv-result");
      box.innerHTML = `
        <div class="flex-between" style="width:100%;gap:6px;margin-bottom:4px">
          <span class="small muted bold">Recommended by Discipline</span>
          <span class="badge badge-accent" style="font-size:10.5px">🎯 ${esc(goalLabel)}</span>
        </div>
        <div class="lv-disc-grid">
          ${pill("🏋️", "Gym", res.levels.gym, res.details.gym)}
          ${pill("🤸", "Calis", res.levels.calisthenics, res.details.calisthenics)}
          ${pill("🏃", "Run", res.levels.running, res.details.running)}
        </div>
        <div class="small dim" style="margin-top:4px">Auto-scales sets, reps, rest &amp; run speeds per exercise for your Goal.</div>
      `;
      root.dataset.recLevel = res.level;
      root._advResult = res;
    }

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${esc(opts.title || "Workout Difficulty & Auto-Tune")}</h3>
          <div class="small muted">${esc(opts.subtitle || "Tailored per discipline + your active Goal")}</div>
        </div>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">🏋️ Deadlift (kg)</label>
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="lv-dl" placeholder="e.g., 80" value="${esc(prof.deadliftKg || "")}"/>
          </div>
          <div class="form-group">
            <label class="form-label">🏃 5K Run (min)</label>
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="lv-5k" placeholder="e.g., 25" value="${esc(prof.run5kMin || "")}"/>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">🤸 Max Push-Ups</label>
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="lv-pu" placeholder="e.g., 20" value="${esc(prof.pushups || "")}"/>
          </div>
          <div class="form-group">
            <label class="form-label">🤸 Max Pull-Ups</label>
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="lv-pull" placeholder="e.g., 6" value="${esc(prof.pullups ?? "")}"/>
          </div>
        </div>
        <div class="level-result-box" id="lv-result"></div>
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1.4fr;gap:8px">
        <button class="btn btn-secondary" data-close-modal>Close</button>
        <button class="btn btn-primary" id="lv-apply-btn">${esc(applyLabel)}</button>
      </div>
      `,
      (root) => {
        const dlIn = root.querySelector("#lv-dl");
        const r5In = root.querySelector("#lv-5k");
        const puIn = root.querySelector("#lv-pu");
        const pullIn = root.querySelector("#lv-pull");
        const update = () => {
          state.settings.fitnessProfile = {
            deadliftKg: dlIn.value.trim(),
            run5kMin: r5In.value.trim(),
            pushups: puIn.value.trim(),
            pullups: pullIn.value.trim(),
          };
          save();
          computeAndDraw(root);
        };
        dlIn.onclick = () => openNumpad({ label: "Deadlift Weight (kg)", value: dlIn.value, unitSuffix: "kg", allowDecimal: true, step: 5, inputEl: dlIn, onDone: (n) => { dlIn.value = n > 0 ? String(n) : ""; update(); } });
        r5In.onclick = () => openNumpad({ label: "5K Run Time (min)", value: r5In.value, unitSuffix: "min", allowDecimal: true, step: 1, inputEl: r5In, onDone: (n) => { r5In.value = n > 0 ? String(n) : ""; update(); } });
        puIn.onclick = () => openNumpad({ label: "Max Push-Ups", value: puIn.value, unitSuffix: "reps", allowDecimal: false, step: 1, inputEl: puIn, onDone: (n) => { puIn.value = n > 0 ? String(Math.round(n)) : ""; update(); } });
        pullIn.onclick = () => openNumpad({ label: "Max Pull-Ups", value: pullIn.value, unitSuffix: "reps", allowDecimal: false, step: 1, inputEl: pullIn, onDone: (n) => { pullIn.value = n >= 0 ? String(Math.round(n)) : ""; update(); } });
        computeAndDraw(root);
        if (typeof opts.onCancel === "function") {
          root.querySelectorAll("[data-close-modal]").forEach((btn) => {
            btn.onclick = (e) => {
              e.stopPropagation();
              opts.onCancel();
            };
          });
        }
        root.querySelector("#lv-apply-btn").onclick = () => {
          const level = root.dataset.recLevel || "medium";
          const adv = root._advResult || Defaults.suggestDifficulty(state.settings.fitnessProfile || {});
          if (typeof opts.onCancel !== "function") closeModal();
          if (onApply) onApply(level, adv);
        };
      }
    );
  }

  function isSessionCustomized(sess) {
    if (!sess) return false;
    if (sess.customized || !sess.isDefault) return true;
    return (sess.exercises || []).some(
      (cfg) =>
        Number(cfg.targetWeight) > 0 ||
        (Array.isArray(cfg.setWeights) && cfg.setWeights.some((w) => Number(w) > 0)) ||
        (Array.isArray(cfg.setReps) && cfg.setReps.length > 0)
    );
  }

  function handleSessionDifficultyChange(sess, nextDiff) {
    if (!sess || !nextDiff || (sess.difficulty || "medium") === nextDiff) return;
    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
    const diffLabel = nextDiff === "easy" ? "Easy" : nextDiff === "hard" ? "Hard" : "Medium";

    // Never silently overwrite custom sets/reps/weights on customized or user-created sessions!
    if (isSessionCustomized(sess)) {
      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">${esc(isViMode ? `Đổi độ khó sang ${diffLabel}?` : `Change Difficulty to ${diffLabel}?`)}</h3>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="small muted" style="line-height:1.5">
            ${
              isViMode
                ? `Buổi tập <strong>${esc(sess.name)}</strong> đã có số sets, reps hoặc mức tạ bạn tự chỉnh. Bạn muốn giữ nguyên cấu hình hiện tại hay tự động tính lại sets/reps theo mức <strong>${esc(diffLabel)}</strong>?`
                : `<strong>${esc(sess.name)}</strong> has your customized sets, reps, or weights. Keep your current setup or auto-adjust sets &amp; reps for <strong>${esc(diffLabel)}</strong>?`
            }
          </div>
        </div>
        <div class="modal-footer" style="display:flex;flex-direction:column;gap:8px">
          <button type="button" class="btn btn-primary btn-block" id="diff-keep-custom">
            ${esc(isViMode ? `Giữ nguyên sets, reps & tạ (chỉ đổi nhãn ${diffLabel})` : `Keep My Sets, Reps & Weights (${diffLabel} label only)`)}
          </button>
          <button type="button" class="btn btn-secondary btn-block" id="diff-auto-tune">
            ${esc(isViMode ? `Tự tính lại sets & reps theo ${diffLabel} (vẫn giữ bài & tạ)` : `Auto-Adjust Sets & Reps for ${diffLabel} (keep exercises & weights)`)}
          </button>
          <button type="button" class="btn btn-ghost btn-block" data-close-modal>${esc(isViMode ? "Hủy" : "Cancel")}</button>
        </div>
        `,
        (root) => {
          root.querySelector("#diff-keep-custom").onclick = () => {
            sess.difficulty = nextDiff;
            save();
            closeModal();
            render();
          };
          root.querySelector("#diff-auto-tune").onclick = () => {
            tuneSessionDifficulty(sess, nextDiff);
            closeModal();
            render();
          };
        },
        { isDialog: true }
      );
      return;
    }

    tuneSessionDifficulty(sess, nextDiff);
    render();
  }

  function tuneSessionDifficulty(sess, overrideLevel = null, silent = false) {
    if (!sess) return;
    const disc = getSessionDiscipline(sess);
    const goal = getActiveGoalId();
    const res = Defaults.autoPrescribeSessionExercises(sess.exercises || [], allExercises(), {
      fitnessProfile: state.settings.fitnessProfile || {},
      goal,
      overrideLevel,
    });
    sess.exercises = res.exercises;
    sess.restBetweenExSec = res.restBetweenExSec;
    sess.difficulty = overrideLevel || res.levels[disc] || res.levels.gym || "medium";
    save();
  }

  function regenerateDefaultSession(sess, difficulty, silent = false) {
    if (!sess) return;
    const prevIds = (sess.exercises || []).map((c) => c.exerciseId);
    const regen = Defaults.regenerateSessionExercises(sess.id, difficulty, allExercises(), prevIds);
    sess.exercises = regen.exercises;
    sess.difficulty = regen.difficulty;
    sess.restBetweenExSec = regen.restBetweenExSec;
    if (!Array.isArray(sess.warmup) || !sess.warmup.length) sess.warmup = Defaults.getWarmupForFocus(sess.focus);
    if (!Array.isArray(sess.cooldown) || !sess.cooldown.length) sess.cooldown = Defaults.getStretchesForFocus(sess.focus);
    save();
  }

  function openPlateCalculatorModal(exIdx, setIdx = 0) {
    const wo = ui.activeWorkout;
    if (!wo) return;
    const entry = wo.entries[exIdx];
    const ex = getExerciseById(entry.exerciseId);
    const isDB = isDumbbellLike(ex);
    const unit = getExerciseUnit(entry.exerciseId);
    const isLb = unit === "lb";
    const curWeightKg = Number((entry.sets[setIdx] && entry.sets[setIdx].weight) || 0);
    const curWeightUnit = isLb ? Storage.fromKg(curWeightKg, "lb") : curWeightKg;

    const baseKgInit = isDB
      ? Number(state.settings.dumbbellHandleKg ?? 0)
      : ex && ex.equipment === "Smith Machine"
      ? 0
      : Number(state.settings.barbellWeightKg ?? 20);
    let baseUnit = isDB
      ? (isLb ? Math.round(Storage.fromKg(baseKgInit, "lb") * 2) / 2 : baseKgInit)
      : getBarWeightInUnit(baseKgInit, unit);

    const activePlates = isDB ? (isLb ? DB_PLATES_LB : DB_PLATES_KG) : (isLb ? PLATES_LB : PLATES_KG);
    let { counts } = calcPlatesPerSide(curWeightUnit, baseUnit, activePlates);

    function currentTotalUnit() {
      const perSide = activePlates.reduce((sum, p) => sum + (counts[p] || 0) * p, 0);
      return Math.round((baseUnit + perSide * 2) * 100) / 100;
    }

    function currentTotalKg() {
      return isLb ? Storage.toKg(currentTotalUnit(), "lb") : currentTotalUnit();
    }

    function draw() {
      const totalKg = currentTotalKg();
      const plateList = [];
      activePlates.forEach((p) => {
        for (let i = 0; i < (counts[p] || 0); i++) plateList.push(p);
      });
      const leftPlates = [...plateList].reverse().map((p) => `<div class="bb-plate ${plateClass(p)}">${p}</div>`).join("");
      const rightPlates = plateList.map((p) => `<div class="bb-plate ${plateClass(p)}">${p}</div>`).join("");
      const perSideSum = activePlates.reduce((sum, p) => sum + (counts[p] || 0) * p, 0);
      const basePresets = isDB
        ? (isLb ? [0, 2.5, 5] : [0, 1.5, 2, 2.5])
        : (isLb ? [45, 35, 25, 0] : [20, 15, 10, 0]);

      openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${isDB ? "Dumbbell Plate Loader" : "Barbell Plate Calculator"}</h3>
            <div class="small muted">${esc(ex ? ex.name : "")}</div>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="kpi-grid-2">
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">${isDB ? "Per Dumbbell (1 hand)" : "Total Barbell Weight"}</div>
              <div class="kpi-value" style="color:var(--accent)">${Storage.formatWeight(totalKg, unit)}</div>
            </div>
            <div class="kpi-card" style="text-align:center">
              <div class="kpi-label">${isDB ? "Both Hands (×2)" : "Each Side"}</div>
              <div class="kpi-value" style="color:var(--sky)">${isDB ? Storage.formatWeight(totalKg * 2, unit) : `${perSideSum} ${unit}`}</div>
            </div>
          </div>

          <div class="barbell-visual">
            <div class="bb-sleeve">
              <div class="bb-end left"></div>
              ${leftPlates}
              <div class="bb-collar"></div>
              <div class="bb-shaft" style="${isDB ? "width:28px;flex-basis:28px" : ""}"></div>
              <div class="bb-collar"></div>
              ${rightPlates}
              <div class="bb-end"></div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">${isDB ? `Adjustable Handle Weight (${unit})` : `Bar Weight (${unit})`}</label>
            <div class="preset-pills">
              ${basePresets
                .map(
                  (bw) =>
                    `<button type="button" class="btn ${baseUnit === bw ? "btn-primary" : "btn-secondary"} btn-sm" data-bar-wt="${bw}">${
                      bw === 0 ? `0 ${unit}` : `${bw} ${unit}`
                    }</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="form-group">
            <div class="flex-between">
              <label class="form-label">Plates per side (${unit})</label>
              <button type="button" class="btn btn-secondary btn-sm" id="pc-clear">Clear plates</button>
            </div>
            <div class="plate-grid">
              ${activePlates.map((p) => {
                const n = counts[p] || 0;
                return `
                  <div class="plate-btn">
                    <span class="plate-disc-tag ${plateClass(p)}">${p}</span>
                    <span class="plate-count-num">${n}×</span>
                    <div class="plate-step-btns">
                      <button type="button" data-pl-dec="${p}" aria-label="Remove ${p}${unit}">−</button>
                      <button type="button" data-pl-inc="${p}" aria-label="Add ${p}${unit}">+</button>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="btn btn-secondary" id="pc-apply-one">Apply Set ${setIdx + 1}</button>
          <button class="btn btn-primary" id="pc-apply-all">Apply All Sets</button>
        </div>
        `,
        (root) => {
          root.querySelectorAll("[data-bar-wt]").forEach((b) => {
            b.onclick = () => {
              baseUnit = Number(b.dataset.barWt);
              const saveKg = isLb ? (baseUnit === 45 ? 20 : baseUnit === 35 ? 15 : baseUnit === 25 ? 10 : Storage.toKg(baseUnit, "lb")) : baseUnit;
              if (isDB) state.settings.dumbbellHandleKg = saveKg;
              else if (ex && ex.equipment === "Barbell") state.settings.barbellWeightKg = saveKg;
              save();
              draw();
            };
          });
          root.querySelectorAll("[data-pl-inc]").forEach((b) => {
            b.onclick = () => {
              const p = Number(b.dataset.plInc);
              counts[p] = (counts[p] || 0) + 1;
              draw();
            };
          });
          root.querySelectorAll("[data-pl-dec]").forEach((b) => {
            b.onclick = () => {
              const p = Number(b.dataset.plDec);
              counts[p] = Math.max(0, (counts[p] || 0) - 1);
              draw();
            };
          });
          root.querySelector("#pc-clear").onclick = () => {
            activePlates.forEach((p) => (counts[p] = 0));
            draw();
          };
          root.querySelector("#pc-apply-one").onclick = () => {
            const tot = currentTotalKg();
            if (entry.sets[setIdx]) entry.sets[setIdx].weight = tot;
            persistActiveWorkout();
            closeModal();
            renderWorkoutOverlay({ focusExIdx: exIdx });
          };
          root.querySelector("#pc-apply-all").onclick = () => {
            const tot = currentTotalKg();
            entry.sets.forEach((s) => {
              if (!s.completed) s.weight = tot;
            });
            persistActiveWorkout();
            closeModal();
            renderWorkoutOverlay({ focusExIdx: exIdx });
          };
        }
      );
    }
    draw();
  }

  function tr(key, vars) {
    return window.FitI18n ? window.FitI18n.t(key, vars) : key;
  }

  function getLanguageMode() {
    const m = state.settings && state.settings.language;
    return m === "en" || m === "vi" ? m : "auto";
  }

  function applyLanguage() {
    if (!window.FitI18n) return;
    const mode = getLanguageMode();
    window.FitI18n.setMode(mode);
    const navKeys = {
      plan: "nav.plan",
      training: "nav.training",
      exercises: "nav.exercises",
      nutrition: "nav.nutrition",
      report: "nav.report",
    };
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const k = navKeys[btn.dataset.tab];
      const lbl = btn.querySelector(".nav-label");
      if (k && lbl) lbl.textContent = tr(k);
    });
    const subEl = document.getElementById("header-subtitle");
    if (subEl) {
      const subKey = ui.tab === "report" && ui.reportTab === "history" ? "sub.history" : `sub.${ui.tab}`;
      subEl.textContent = tr(subKey);
    }
  }

  function setLanguageMode(mode) {
    state.settings.language = mode === "en" || mode === "vi" ? mode : "auto";
    applyLanguage();
    save();
    render();
  }

  function isNutritionModuleEnabled() {
    return Boolean(state && state.settings && state.settings.enableNutrition === true);
  }

  function syncBottomNavLayout() {
    const nav = document.querySelector(".bottom-nav");
    const nutBtn = document.querySelector('.nav-item[data-tab="nutrition"]');
    const enabled = isNutritionModuleEnabled();
    if (nutBtn) nutBtn.classList.toggle("hidden", !enabled);
    if (nav) nav.classList.toggle("nav-cols-4", !enabled);
    if (!enabled && ui.tab === "nutrition") {
      ui.tab = "plan";
      document.querySelectorAll(".nav-item").forEach((btn) => {
        const active = btn.dataset.tab === "plan";
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-current", active ? "page" : "false");
      });
    }
  }

  function getNutritionCtx() {
    return {
      getState: () => state,
      getActivePlan,
      save,
      openModal,
      closeModal,
      toast,
      enhanceSelects,
      openNumpad,
      openExerciseDetail,
      openReportOverview: () => {
        ui.reportTab = "overview";
        switchTab("report");
      },
      openInBodyHistory: () => {
        ui.reportTab = "inbody";
        switchTab("report");
      },
      openBodyMeasurements: (onDone) => {
        if (window.FitHealthHub && typeof window.FitHealthHub.openBodyMeasurementsModal === "function") {
          window.FitHealthHub.openBodyMeasurementsModal(getHealthCtx(), onDone);
        }
      },
      getAllExercises: allExercises,
      getSessions: () => state.sessions || [],
      addExerciseToSession: (sessionId, exerciseId) => {
        const s = getSessionById(sessionId);
        const ex = getExerciseById(exerciseId);
        if (!s || !ex) return false;
        if (!Array.isArray(s.exercises)) s.exercises = [];
        if (s.exercises.some((x) => x && x.exerciseId === ex.id)) {
          return { alreadyExists: true, sessionName: s.name, exerciseName: ex.name };
        }
        const isRun = isRunningEx(ex);
        const isTread = isTreadmillEx(ex);
        const rDef = isRun ? getRunningDefaults(ex) : null;
        const entry = isRun
          ? {
              exerciseId: ex.id,
              sets: ex.id === "treadmill-sprint-intervals" ? 6 : 1,
              targetWeight: 0,
              setWeights: [0],
              targetSec: rDef.sec,
              targetSpeedKph: rDef.speedKph,
              ...(isTread ? { targetInclinePct: rDef.inclinePct } : {}),
              restSec: ex.id === "treadmill-sprint-intervals" ? 60 : 0,
            }
          : {
              exerciseId: ex.id,
              sets: 3,
              targetWeight: 0,
              setWeights: [0, 0, 0],
              restSec: 60,
              ...(ex.countType === "timer" ? { targetSec: 45 } : { targetReps: 10 }),
            };
        s.exercises.push(entry);
        save();
        return { sessionName: s.name, exerciseName: ex.name };
      },
    };
  }

  // Navigation
  function switchTab(tab, opts = {}) {
    if (tab === "nutrition" && !isNutritionModuleEnabled()) {
      tab = "report";
      ui.reportTab = "inbody";
    }
    if (!opts.fromPop && tab !== ui.tab) {
      if (ui.tabStack[ui.tabStack.length - 1] !== ui.tab) ui.tabStack.push(ui.tab);
      if (ui.tabStack.length > 20) ui.tabStack.shift();
    }
    ui.tab = tab;
    pushBackGuard();
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-current", active ? "page" : "false");
    });
    const subKey =
      tab === "report" && ui.reportTab === "history"
        ? "sub.history"
        : tab === "report" && ui.reportTab === "inbody"
          ? "sub.inbody"
          : `sub.${tab}`;
    document.getElementById("header-subtitle").textContent = tr(subKey);
    render();
    document.getElementById("app-main").scrollTop = 0;
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function render() {
    syncBottomNavLayout();
    const main = document.getElementById("app-main");
    updateActiveBanner();
    if (ui.tab === "plan") {
      document.getElementById("header-subtitle").textContent = tr("sub.plan");
      renderPlanView(main);
    } else if (ui.tab === "training") {
      document.getElementById("header-subtitle").textContent = tr("sub.training");
      renderTrainingView(main);
    } else if (ui.tab === "exercises") {
      document.getElementById("header-subtitle").textContent = tr("sub.exercises");
      renderExercisesView(main);
    } else if (ui.tab === "nutrition" && window.FitNutritionUI && isNutritionModuleEnabled()) {
      document.getElementById("header-subtitle").textContent = tr("sub.nutrition");
      window.FitNutritionUI.renderNutritionView(main, getNutritionCtx());
    } else if (ui.tab === "report") {
      document.getElementById("header-subtitle").textContent =
        ui.reportTab === "history"
          ? tr("sub.history")
          : ui.reportTab === "inbody"
            ? tr("sub.inbody")
            : tr("sub.report");
      renderReportView(main);
    }
    enhanceSelects(main);
    if (window.FitI18n && window.FitI18n.isVi()) {
      window.FitI18n.applyDom(main);
    }
  }

  function updateActiveBanner() {
    const banner = document.getElementById("active-banner");
    if (ui.activeWorkout && ui.workoutMinimized) {
      banner.classList.remove("hidden");
      document.getElementById("active-banner-title").textContent = ui.activeWorkout.sessionName;
      const elapsed = Math.floor((Date.now() - ui.activeWorkout.startTime) / 1000);
      document.getElementById("active-banner-timer").textContent = Storage.formatClock(elapsed);
      if (window.FitI18n && window.FitI18n.isVi()) window.FitI18n.applyDom(banner);
    } else {
      banner.classList.add("hidden");
    }
  }

  // =========================================================================
  // 1. PLAN VIEW (Create plan + Weekly schedule Sun -> Sat)
  // =========================================================================
  function getHealthCtx() {
    return {
      getState: () => state,
      save,
      openModal,
      closeModal,
      toast,
      getExerciseById,
      openExerciseDetail,
      openSessionFromDraft: (tplDraft) => openSessionBuilder(null, null, tplDraft),
      getActiveGoalId,
      allExercises,
      render,
    };
  }

  function getStravaCtx() {
    return {
      getState: () => state,
      getActivePlan,
      getSessionById,
      isRunningEx,
      save,
      openModal,
      closeModal,
      toast,
      getExerciseById,
      render,
    };
  }

  function renderPlanView(container) {
    const plan = getActivePlan();
    const todayIdx = new Date().getDay();
    const weekStart = startOfWeekSun();
    const thisWeekWorkouts = state.workoutHistory.filter((w) => new Date(w.date) >= weekStart);
    const todaySessionIds = (plan.schedule && plan.schedule[todayIdx]) || [];
    const todaySessions = todaySessionIds.map(getSessionById).filter(Boolean);
    const plannedPerWeek = DAYS_SHORT.reduce((sum, _, d) => sum + ((plan.schedule && plan.schedule[d]) || []).length, 0);
    const totalWeekMin = Math.round(thisWeekWorkouts.reduce((sum, w) => sum + (w.durationSec || 0), 0) / 60);

    const isFinishedOn = (sid, dayIdx) =>
      thisWeekWorkouts.some((w) => w.sessionId === sid && new Date(w.date).getDay() === dayIdx);
    const heroSess = todaySessions.find((x) => !isFinishedOn(x.id, todayIdx)) || todaySessions[0];
    const heroDone = todaySessions.length > 0 && todaySessions.every((x) => isFinishedOn(x.id, todayIdx));
    const weekStreak = computeWeeklyStreak(state.workoutHistory);

    const scheduleRows = WEEK_DAY_ORDER.map((dayIdx) => {
      const ids = (plan.schedule && plan.schedule[dayIdx]) || [];
      const isToday = dayIdx === todayIdx;
      const chipsHtml = ids.length
        ? ids
            .map((sid, idx) => {
              const sess = getSessionById(sid);
              if (!sess) return "";
              const fin = isFinishedOn(sid, dayIdx);
              return `
                <div class="scheduled-chip ${fin ? "is-finished" : ""}" style="--chip-color:${esc(sess.color || "#a3e635")}">
                  <div class="scheduled-chip-info">
                    <div class="scheduled-chip-title">
                      <strong>${esc(sess.name)}</strong>
                      ${fin ? '<span class="finished-badge">✓ Finished</span>' : ""}
                    </div>
                    <span class="scheduled-chip-meta">${sess.exercises.length} exercises • ~${estimateSessionMin(sess)} min</span>
                  </div>
                  <div class="scheduled-chip-actions">
                    <button class="btn ${fin ? "btn-secondary" : "btn-primary"} btn-sm" data-start-session="${esc(sess.id)}">${fin ? "Again" : "Start"}</button>
                    <button class="btn btn-ghost btn-sm" title="Remove from ${DAYS_FULL[dayIdx]}" data-remove-sched="${dayIdx}:${idx}">✕</button>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="rest-day-note">Rest / Active recovery day</div>`;

      return `
        <div class="day-card ${isToday ? "today" : ""}">
          <div class="day-head">
            <div class="day-name-wrap">
              <span class="bold small">${DAYS_FULL[dayIdx]}${isToday ? ' <span class="badge badge-accent">Today</span>' : ""}</span>
            </div>
            <button class="btn btn-secondary btn-sm" data-add-sched="${dayIdx}">+ Add</button>
          </div>
          <div class="day-sessions">${chipsHtml}</div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <section class="view-section">
        <div class="hero-card">
          <div class="hero-top">
            <div class="hero-kicker">
              <span>${DAYS_FULL[todayIdx]} • Active Plan</span>
              ${weekStreak > 0 ? `<span class="streak-badge">🔥 ${weekStreak}w streak</span>` : ""}
              ${heroDone ? '<span class="finished-badge">✓ Finished</span>' : ""}
            </div>
          </div>
          <div class="hero-body">
            ${
              todaySessions.length > 1
                ? `<h2 class="hero-title">${todaySessions.length} Sessions Today</h2>
                   <div class="hero-multi-list">
                     ${todaySessions
                       .map((s) => {
                         const fin = isFinishedOn(s.id, todayIdx);
                         return `
                           <div class="hero-multi-row ${fin ? "is-finished" : ""}" style="--chip-color:${esc(s.color || "#a3e635")}">
                             <div style="min-width:0;flex:1">
                               <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
                                 <strong class="small">${esc(s.name)}</strong>
                                 ${fin ? '<span class="finished-badge">✓ Finished</span>' : ""}
                               </div>
                               <span class="small muted">${s.exercises.length} ex • ~${estimateSessionMin(s)} min</span>
                             </div>
                             <button type="button" class="btn btn-sm ${fin ? "btn-secondary" : "btn-primary"}" data-start-session="${esc(s.id)}">${fin ? "Again" : "▶ Start"}</button>
                           </div>
                         `;
                       })
                       .join("")}
                   </div>`
                : `<h2 class="hero-title">${heroSess ? esc(heroSess.name) : "Rest & Recovery"}</h2>
                   <p class="hero-desc">${
                     heroSess
                       ? heroDone
                         ? `Done today — nice work! ${heroSess.exercises.length} exercises completed.`
                         : `${heroSess.exercises.length} exercises • ~${estimateSessionMin(heroSess)} min planned today`
                       : esc(plan.goal || "Recharge today or jump into any training session.")
                   }</p>
                   ${
                     todaySessions.length === 1
                       ? `<button type="button" class="btn ${heroDone ? "btn-secondary" : "btn-primary"} hero-start-cta" data-start-session="${esc(heroSess.id)}">${heroDone ? "↻ Train Again" : "▶ Start Workout"}</button>`
                       : `<button type="button" class="btn btn-secondary hero-start-cta" data-go-tab="training">Pick a Training Session</button>`
                   }`
            }
          </div>
          <div class="hero-stats">
            <div class="mini-stat">
              <div class="mini-stat-label">This Week</div>
              <div class="mini-stat-val">${thisWeekWorkouts.length}/${plannedPerWeek || 5}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">Week Time</div>
              <div class="mini-stat-val">${totalWeekMin}m</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">Total Logged</div>
              <div class="mini-stat-val">${state.workoutHistory.length}</div>
            </div>
          </div>
          ${
            !isNutritionModuleEnabled() && window.FitNutritionUI && typeof window.FitNutritionUI.renderInBodyHeroPillHtml === "function"
              ? window.FitNutritionUI.renderInBodyHeroPillHtml(state)
              : ""
          }
        </div>

        ${
          window.FitHealthHub && typeof window.FitHealthHub.renderCompactStatusStripHtml === "function"
            ? window.FitHealthHub.renderCompactStatusStripHtml(state)
            : ""
        }

        ${
          isNutritionModuleEnabled() && window.FitNutritionUI
            ? window.FitNutritionUI.renderHomeWidgetHtml({ getState: () => state, getActivePlan, save, openModal, closeModal, toast })
            : ""
        }

        <div class="plan-inline-bar">
          <div style="min-width:0;flex:1">
            <h3 class="section-title" style="margin:0">Weekly Schedule</h3>
          </div>
          <div class="plan-inline-controls">
            <select class="select-input plan-inline-select" id="plan-select" style="flex:1;min-width:0" aria-label="Active training plan">
              ${state.plans.map((p) => `<option value="${esc(p.id)}" ${p.id === plan.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
            </select>
            <button type="button" class="icon-btn plan-manage-btn" id="btn-manage-plans" title="Manage Training Plans" aria-label="Manage Training Plans">⋯</button>
          </div>
        </div>
        <div class="schedule-list">${scheduleRows}</div>
      </section>
    `;

    container.querySelectorAll("[data-go-tab]").forEach((b) => {
      b.onclick = () => switchTab(b.dataset.goTab);
    });
    if (window.FitHealthHub) {
      window.FitHealthHub.bindDailyHealthEvents(container, getHealthCtx(), Storage.todayIsoDate(), () => render());
    }
    const openNutBtn = container.querySelector("#home-open-nutrition");
    if (openNutBtn) openNutBtn.onclick = () => {
      if (window.FitNutritionUI && window.FitNutritionUI.setSubTab) window.FitNutritionUI.setSubTab("dashboard");
      switchTab("nutrition");
    };
    const quickLogMealBtn = container.querySelector("#home-quick-log-meal");
    if (quickLogMealBtn && window.FitNutritionUI && typeof window.FitNutritionUI.openAddFoodModal === "function") {
      quickLogMealBtn.onclick = () => {
        const slotId = window.FitNutritionUI.guessCurrentMealSlotId ? window.FitNutritionUI.guessCurrentMealSlotId() : "lunch";
        window.FitNutritionUI.openAddFoodModal(getNutritionCtx(), slotId, Storage.todayIsoDate(), () => render());
      };
    }
    const quickAiMealBtn = container.querySelector("#home-quick-ai-meal");
    if (quickAiMealBtn && window.FitNutritionUI && typeof window.FitNutritionUI.openAiQuickLogModal === "function") {
      quickAiMealBtn.onclick = () => {
        window.FitNutritionUI.openAiQuickLogModal(getNutritionCtx(), Storage.todayIsoDate(), () => render());
      };
    }
    const openIbBtn = container.querySelector("#home-open-inbody-alerts");
    if (openIbBtn) openIbBtn.onclick = () => {
      const nutCtx = getNutritionCtx();
      if (window.FitNutritionUI && typeof window.FitNutritionUI.openInBodyAlertsSheet === "function") {
        window.FitNutritionUI.openInBodyAlertsSheet(nutCtx);
      } else {
        ui.reportTab = "inbody";
        switchTab("report");
      }
    };
    container.querySelectorAll("[data-start-session]").forEach((b) => {
      b.onclick = () => startWorkout(b.dataset.startSession);
    });
    container.querySelectorAll("[data-add-sched]").forEach((b) => {
      b.onclick = () => openSchedulePicker(Number(b.dataset.addSched));
    });
    container.querySelectorAll("[data-remove-sched]").forEach((b) => {
      b.onclick = () => {
        const [d, i] = b.dataset.removeSched.split(":").map(Number);
        const sid = plan.schedule[d] && plan.schedule[d][i];
        const sess = sid ? getSessionById(sid) : null;
        const sessName = sess ? sess.name : "this session";
        const dayName = DAYS_FULL[d] || DAYS_SHORT[d];
        const isVi = Boolean(window.FitI18n && window.FitI18n.isVi());
        showConfirmModal({
          title: isVi ? "Gỡ buổi tập khỏi lịch?" : "Remove from Schedule?",
          message: isVi
            ? `Gỡ "${sessName}" khỏi ${dayName}? (Buổi tập gốc trong tab Training vẫn được giữ nguyên.)`
            : `Remove "${sessName}" from ${dayName}? (The session itself stays in your Training tab.)`,
          confirmText: isVi ? "Gỡ" : "Remove",
          danger: true,
          onConfirm: () => {
            if (!plan.schedule[d] || i < 0 || i >= plan.schedule[d].length) return;
            plan.schedule[d].splice(i, 1);
            save();
            render();
          },
        });
      };
    });
    const planSel = document.getElementById("plan-select");
    if (planSel) {
      planSel.onchange = (e) => {
        state.settings.activePlanId = e.target.value;
        save();
        render();
      };
    }
    const managePlansBtn = document.getElementById("btn-manage-plans");
    if (managePlansBtn) {
      managePlansBtn.onclick = () => openPlanModal(plan);
    }
  }

  function openPlanModal(existing) {
    const canDelete = Boolean(existing && state.plans.length > 1);
    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${existing ? "Edit Plan" : "Create Training Plan"}</h3>
        <div class="flex-row" style="gap:6px;align-items:center">
          ${existing ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-plan-add-new">+ New Plan</button>` : ""}
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Plan Name</label>
          <input class="text-input" id="plan-name-in" placeholder="e.g., Push / Pull / Legs or Calisthenics Mastery" value="${esc(existing ? existing.name : "")}" />
        </div>
        <div class="form-group">
          <label class="form-label">Goal / Notes</label>
          <input class="text-input" id="plan-goal-in" placeholder="e.g., Train 4 days a week for strength &amp; lean muscle" value="${esc(existing ? existing.goal || "" : "")}" />
        </div>
      </div>
      <div class="modal-footer" style="justify-content:space-between">
        <div>
          ${canDelete ? `<button type="button" class="btn btn-danger btn-sm" id="btn-plan-delete">Delete</button>` : ""}
        </div>
        <div class="flex-row" style="gap:8px">
          <button class="btn btn-secondary" data-close-modal>Cancel</button>
          <button class="btn btn-primary" id="btn-save-plan">${existing ? "Save Changes" : "Create Plan"}</button>
        </div>
      </div>
      `,
      (root) => {
        const addNewBtn = root.querySelector("#btn-plan-add-new");
        if (addNewBtn) {
          addNewBtn.onclick = () => openPlanModal(null);
        }
        const delPlanBtn = root.querySelector("#btn-plan-delete");
        if (delPlanBtn && existing) {
          delPlanBtn.onclick = () => {
            showConfirmModal({
              title: "Delete Plan?",
              message: `Remove "${existing.name}" and its weekly schedule?`,
              confirmText: "Delete",
              danger: true,
              onConfirm: () => {
                state.plans = state.plans.filter((p) => p.id !== existing.id);
                state.settings.activePlanId = state.plans[0].id;
                save();
                closeModal();
                render();
              },
            });
          };
        }
        root.querySelector("#btn-save-plan").onclick = () => {
          const name = root.querySelector("#plan-name-in").value.trim();
          const goal = root.querySelector("#plan-goal-in").value.trim();
          if (!name) return toast("Please enter a plan name");
          if (existing) {
            existing.name = name;
            existing.goal = goal;
          } else {
            const np = {
              id: Storage.uid("plan"),
              name,
              goal,
              schedule: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
              createdAt: new Date().toISOString(),
            };
            state.plans.push(np);
            state.settings.activePlanId = np.id;
          }
          save();
          closeModal();
          render();
        };
      }
    );
  }

  function openSchedulePicker(dayIdx) {
    const plan = getActivePlan();
    const sortedSessions = [...state.sessions].sort((a, b) => Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite)));
    const listHtml = sortedSessions
      .map(
        (s) => `
        <button class="history-item" style="width:100%;text-align:left;cursor:pointer;border-left:4px solid ${esc(s.color || "#a3e635")}" data-pick-sess="${esc(s.id)}">
          <div>
            <strong>${s.isFavorite ? `<span style="color:#facc15;margin-right:4px">★</span>` : ""}${esc(s.name)}</strong>
            <div class="small muted">${s.exercises.length} exercises • ~${estimateSessionMin(s)} min</div>
          </div>
          <span class="badge badge-accent">+ Add</span>
        </button>`
      )
      .join("");

    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">Add Session to ${DAYS_FULL[dayIdx]}</h3>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <div class="history-list">${listHtml}</div>
        <div class="divider"></div>
        <button class="btn btn-secondary btn-block" id="btn-sched-create-sess">+ Create New Custom Session</button>
      </div>
      `,
      (root) => {
        root.querySelectorAll("[data-pick-sess]").forEach((btn) => {
          btn.onclick = () => {
            if (!plan.schedule) plan.schedule = {};
            if (!Array.isArray(plan.schedule[dayIdx])) plan.schedule[dayIdx] = [];
            plan.schedule[dayIdx].push(btn.dataset.pickSess);
            save();
            closeModal();
            render();
          };
        });
        root.querySelector("#btn-sched-create-sess").onclick = () => {
          closeModal();
          openSessionBuilder(null, (created) => {
            if (!plan.schedule[dayIdx]) plan.schedule[dayIdx] = [];
            plan.schedule[dayIdx].push(created.id);
            save();
            render();
          });
        };
      }
    );
  }

  // =========================================================================
  // 2. TRAINING VIEW (5 default sessions + custom sessions + history)
  // =========================================================================
  function renderTrainingView(container) {
    const activeFilter = ui.trainingDiscipline || "all";
    const discCounts = { all: state.sessions.length, gym: 0, calisthenics: 0, running: 0, hybrid: 0 };
    state.sessions.forEach((s) => {
      const d = getSessionDiscipline(s);
      if (discCounts[d] != null) discCounts[d] += 1;
    });

    const filtered = state.sessions.filter((s) => activeFilter === "all" || getSessionDiscipline(s) === activeFilter);
    const favoriteSessions = filtered.filter((s) => s.isFavorite);
    const regularSessions = filtered.filter((s) => !s.isFavorite);

    const renderSessionCard = (s) => {
      const disc = getSessionDiscipline(s);
      const dMeta = DISCIPLINE_META[disc] || DISCIPLINE_META.gym;
      const preview = s.exercises
        .slice(0, 4)
        .map((cfg) => {
          const ex = getExerciseById(cfg.exerciseId);
          const name = ex ? ex.name : cfg.exerciseId;
          const isRun = isRunningEx(ex);
          const isTread = isTreadmillEx(ex);
          const rDef = getRunningDefaults(ex);
          const target = isRun
            ? `${cfg.sets || 1} × ${Storage.formatSecs(cfg.targetSec || rDef.sec)} • ${cfg.targetSpeedKph ?? rDef.speedKph} kph${isTread ? ` • ${cfg.targetInclinePct ?? rDef.inclinePct}%` : ""}`
            : typeof cfg.targetSec === "number" || (ex && ex.countType === "timer")
              ? `${cfg.sets} × ${Storage.formatSecs(cfg.targetSec || 45)}`
              : `${cfg.sets} × ${cfg.targetReps || 10}`;
          const ssBadge = cfg.supersetGroup
            ? `<span class="badge badge-ss" style="padding:1px 6px;font-size:9.5px;border-color:${getSupersetColor(cfg.supersetGroup)};color:${getSupersetColor(cfg.supersetGroup)}">SS ${esc(cfg.supersetGroup)}</span> `
            : "";
          return `<div class="preview-row"><span>${ssBadge}${esc(name)}</span><span>${target}</span></div>`;
        })
        .join("");
      const moreCount = Math.max(0, s.exercises.length - 4);
      const areas = getSessionFocusAreas(s);
      const areaBadges = areas.slice(0, 3).map((a) => `<span class="badge badge-accent">${esc(a)}</span>`).join("") +
        (areas.length > 3 ? `<span class="badge badge-accent">+${areas.length - 3}</span>` : "");
      return `
        <article class="session-card ${s.isFavorite ? "is-favorite" : ""}" style="--sess-color:${esc(s.color || dMeta.color)}">
          <div class="session-card-head">
            <div style="min-width:0;flex:1">
              <h3 class="session-card-title">${esc(s.name)}</h3>
              <p class="session-card-desc">${esc(s.description || "")}</p>
            </div>
            <div class="session-head-right">
              <button type="button" class="fav-star-btn ${s.isFavorite ? "active" : ""}" data-fav-session="${esc(s.id)}" aria-label="${s.isFavorite ? "Remove from favorites" : "Add to favorites"}" title="${s.isFavorite ? "Unstar session" : "Favorite session"}">${s.isFavorite ? "★" : "☆"}</button>
              <span class="badge" style="border-color:${dMeta.color}44;color:${dMeta.color}">${dMeta.icon} ${esc(dMeta.short)}</span>
            </div>
          </div>
          <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
            ${areaBadges}
            <span class="small muted">${s.exercises.length} ex • ~${estimateSessionMin(s)} min</span>
          </div>
          <div class="diff-bar">
            <div class="segmented diff-seg">
              ${["easy", "medium", "hard"]
                .map(
                  (d) =>
                    `<button type="button" data-diff="${d}" data-diff-sess="${esc(s.id)}" class="${(s.difficulty || "medium") === d ? "active" : ""}">${
                      d === "easy" ? "Easy" : d === "medium" ? "Medium" : "Hard"
                    }</button>`
                )
                .join("")}
            </div>
            ${
              s.isDefault
                ? `<button type="button" class="btn btn-secondary btn-sm" data-regen-sess="${esc(s.id)}" title="Swap exercises matching difficulty">↻ Swap</button>`
                : ""
            }
          </div>
          <div class="session-ex-preview">
            ${preview || '<span class="small dim">No exercises yet. Tap Edit to add exercises.</span>'}
            ${moreCount ? `<div class="small dim mt-4">+ ${moreCount} more exercise${moreCount > 1 ? "s" : ""}</div>` : ""}
          </div>
          <div class="session-card-actions">
            <button class="btn btn-primary" style="flex:1" data-start-session="${esc(s.id)}">Start Workout</button>
            <button class="btn btn-secondary btn-sm" data-edit-session="${esc(s.id)}">Edit</button>
            <button class="btn btn-secondary btn-sm" title="Duplicate" data-dup-session="${esc(s.id)}">⧉</button>
            <button class="btn btn-danger btn-sm" title="Delete" data-del-session="${esc(s.id)}">✕</button>
          </div>
        </article>
      `;
    };

    const filterChipsHtml = [
      ["all", `All (${discCounts.all})`],
      ["gym", `🏋️ Gym (${discCounts.gym})`],
      ["calisthenics", `🤸 Calis (${discCounts.calisthenics})`],
      ["running", `🏃 Running (${discCounts.running})`],
      ["hybrid", `⚡ Hybrid (${discCounts.hybrid})`],
    ]
      .map(
        ([k, lbl]) =>
          `<button type="button" class="filter-chip ${activeFilter === k ? "active" : ""}" data-train-disc="${k}">${esc(lbl)}</button>`
      )
      .join("");

    container.innerHTML = `
      <section class="view-section">
        <div class="section-header" style="gap:8px;align-items:center">
          <div style="min-width:0;flex:1">
            <h2 class="section-title" style="margin:0">Training Sessions (${state.sessions.length})</h2>
          </div>
          <button class="btn btn-primary btn-sm" id="btn-new-session" style="flex-shrink:0">+ New Session</button>
        </div>

        <div class="chip-scroll training-tools-bar">
          <button class="btn btn-secondary btn-sm" id="btn-quick-log-run">🏃 Log Run</button>
          <button class="btn btn-secondary btn-sm" id="btn-skill-trees">🤸 Skill Trees</button>
          <button class="btn btn-secondary btn-sm" id="btn-session-templates">⊞ Templates</button>
          <button class="btn btn-secondary btn-sm" id="btn-level-guide">◎ Difficulty</button>
        </div>

        <div class="chip-scroll">${filterChipsHtml}</div>

        ${
          favoriteSessions.length
            ? `<div class="small bold muted" style="margin-top:2px">★ Favorites (${favoriteSessions.length})</div>
               <div class="sessions-grid">${favoriteSessions.map(renderSessionCard).join("")}</div>`
            : ""
        }

        ${
          regularSessions.length
            ? `${favoriteSessions.length ? `<div class="small bold muted" style="margin-top:6px">Sessions (${regularSessions.length})</div>` : ""}
               <div class="sessions-grid">${regularSessions.map(renderSessionCard).join("")}</div>`
            : !favoriteSessions.length
            ? `<div class="empty-state">
                 <strong>No ${activeFilter === "all" ? "" : DISCIPLINE_META[activeFilter]?.label + " "}sessions yet</strong>
                 <span>Create one from scratch or pick a ready-made template.</span>
                 <div class="flex-row" style="gap:8px;margin-top:4px">
                   <button class="btn btn-primary btn-sm" id="btn-new-session-empty">+ New Session</button>
                   <button class="btn btn-secondary btn-sm" id="btn-tpl-empty">⊞ Templates</button>
                 </div>
               </div>`
            : ""
        }
      </section>
    `;

    const openNew = () => openSessionBuilder(null);
    document.getElementById("btn-new-session").onclick = openNew;
    const tplBtn = document.getElementById("btn-session-templates");
    if (tplBtn) tplBtn.onclick = () => openSessionTemplatesModal();
    const tplEmptyBtn = document.getElementById("btn-tpl-empty");
    if (tplEmptyBtn) tplEmptyBtn.onclick = () => openSessionTemplatesModal();
    const qRunBtn = document.getElementById("btn-quick-log-run");
    if (qRunBtn && window.FitHealthHub) {
      qRunBtn.onclick = () => window.FitHealthHub.openOutdoorRunModal(getHealthCtx(), () => render());
    }
    const skBtn = document.getElementById("btn-skill-trees");
    if (skBtn && window.FitHealthHub) {
      skBtn.onclick = () => window.FitHealthHub.openSkillTreesModal(getHealthCtx());
    }
    const guideBtn = document.getElementById("btn-level-guide");
    if (guideBtn) {
      guideBtn.onclick = () =>
        openLevelAdvisorModal((_, adv) => {
          let tunedCount = 0;
          let keptCustom = 0;
          state.sessions.forEach((s) => {
            if (isSessionCustomized(s)) {
              keptCustom += 1;
            } else {
              tuneSessionDifficulty(s, null, true);
              tunedCount += 1;
            }
          });
          render();
          const keptNote = keptCustom ? ` • Kept ${keptCustom} custom untouched` : "";
          toast(
            `Tuned ${tunedCount} default session${tunedCount === 1 ? "" : "s"} (Gym: ${adv.levels.gym}, Calis: ${adv.levels.calisthenics}, Run: ${adv.levels.running})${keptNote}`
          );
        });
    }
    container.querySelectorAll("[data-train-disc]").forEach((b) => {
      b.onclick = () => {
        ui.trainingDiscipline = b.dataset.trainDisc;
        render();
      };
    });
    container.querySelectorAll("[data-diff-sess]").forEach((b) => {
      b.onclick = () => {
        const s = getSessionById(b.dataset.diffSess);
        if (!s) return;
        handleSessionDifficultyChange(s, b.dataset.diff);
      };
    });
    container.querySelectorAll("[data-regen-sess]").forEach((b) => {
      b.onclick = () => {
        const s = getSessionById(b.dataset.regenSess);
        if (!s) return;
        if (isSessionCustomized(s)) {
          showConfirmModal({
            title: `Replace "${s.name}" exercises?`,
            message: "This session has your custom edits. Swapping will replace exercises with default template exercises.",
            confirmText: "Replace Exercises",
            danger: true,
            onConfirm: () => {
              s.customized = false;
              regenerateDefaultSession(s, s.difficulty || "medium");
              render();
            },
          });
          return;
        }
        regenerateDefaultSession(s, s.difficulty || "medium");
        render();
      };
    });
    const emptyBtn = document.getElementById("btn-new-session-empty");
    if (emptyBtn) emptyBtn.onclick = openNew;
    container.querySelectorAll("[data-fav-session]").forEach((b) => {
      b.onclick = (e) => {
        e.stopPropagation();
        const s = getSessionById(b.dataset.favSession);
        if (!s) return;
        s.isFavorite = !s.isFavorite;
        save();
        render();
      };
    });
    container.querySelectorAll("[data-start-session]").forEach((b) => (b.onclick = () => startWorkout(b.dataset.startSession)));
    container.querySelectorAll("[data-edit-session]").forEach((b) => (b.onclick = () => openSessionBuilder(getSessionById(b.dataset.editSession))));
    container.querySelectorAll("[data-dup-session]").forEach((b) => {
      b.onclick = () => {
        const src = getSessionById(b.dataset.dupSession);
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = Storage.uid("sess");
        copy.name = `${src.name} Copy`;
        copy.isDefault = false;
        state.sessions.push(copy);
        save();
        render();
      };
    });
    container.querySelectorAll("[data-del-session]").forEach((b) => {
      b.onclick = () => {
        const s = getSessionById(b.dataset.delSession);
        if (!s) return;
        showConfirmModal({
          title: "Delete Session?",
          message: `"${s.name}" will be removed from your sessions and weekly plans.`,
          confirmText: "Delete",
          danger: true,
          onConfirm: () => {
            state.sessions = state.sessions.filter((x) => x.id !== s.id);
            state.plans.forEach((p) => {
              Object.keys(p.schedule || {}).forEach((k) => {
                p.schedule[k] = p.schedule[k].filter((sid) => sid !== s.id);
              });
            });
            save();
            render();
          },
        });
      };
    });
    container.querySelectorAll("[data-del-wo]").forEach((b) => {
      b.onclick = () => {
        showConfirmModal({
          title: "Delete Workout Log?",
          message: "This removes the workout from your history and reports.",
          confirmText: "Delete",
          danger: true,
          onConfirm: () => {
            state.workoutHistory = state.workoutHistory.filter((w) => w.id !== b.dataset.delWo);
            save();
            render();
          },
        });
      };
    });
  }

  function openSupersetModal(exercises, onApply) {
    const selected = new Set();
    function draw() {
      const existingGroups = [...new Set(exercises.map((e) => e.supersetGroup).filter(Boolean))];
      const rows = exercises
        .map((cfg, idx) => {
          const ex = getExerciseById(cfg.exerciseId);
          const checked = selected.has(idx);
          const ssCol = cfg.supersetGroup ? getSupersetColor(cfg.supersetGroup) : "";
          return `
            <label class="ss-pick-row ${checked ? "selected" : ""}">
              <input type="checkbox" data-ss-idx="${idx}" ${checked ? "checked" : ""}/>
              <div class="thumb-mini">
                ${ex ? Illu.renderThumb(ex) : ""}
              </div>
              <div style="min-width:0;flex:1">
                <strong class="small">${esc(ex ? ex.name : cfg.exerciseId)}</strong>
                <div class="small muted">${ex ? `${esc(ex.focusArea)} • ${esc(ex.equipment)}` : ""}</div>
              </div>
              ${
                cfg.supersetGroup
                  ? `<span class="badge badge-ss" style="border-color:${ssCol};color:${ssCol}">SS ${esc(cfg.supersetGroup)}</span>`
                  : ""
              }
            </label>
          `;
        })
        .join("");

      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">Create Superset</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <p class="small muted" style="margin:0">Select 2 or more exercises from this session to perform back-to-back as a superset.</p>
          <div class="history-list">${rows || '<div class="empty-state">Add exercises to the session first.</div>'}</div>
          ${
            existingGroups.length
              ? `<div class="card-flat">
                   <div class="form-label" style="margin-bottom:6px">Existing Supersets</div>
                   <div class="flex-row flex-wrap">
                     ${existingGroups
                       .map(
                         (g) =>
                           `<button type="button" class="btn btn-danger btn-sm" data-ungroup="${esc(g)}">Ungroup SS ${esc(g)}</button>`
                       )
                       .join("")}
                   </div>
                 </div>`
              : ""
          }
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-modal>Cancel</button>
          <button class="btn btn-primary" id="ss-create-btn">Group Superset (${selected.size})</button>
        </div>
        `,
        (root) => {
          root.querySelectorAll("[data-ss-idx]").forEach((cb) => {
            cb.onchange = () => {
              const i = Number(cb.dataset.ssIdx);
              if (cb.checked) selected.add(i);
              else selected.delete(i);
              cb.closest(".ss-pick-row").classList.toggle("selected", cb.checked);
              root.querySelector("#ss-create-btn").textContent = `Group Superset (${selected.size})`;
            };
          });
          root.querySelectorAll("[data-ungroup]").forEach((btn) => {
            btn.onclick = () => {
              const g = btn.dataset.ungroup;
              exercises.forEach((e) => {
                if (e.supersetGroup === g) delete e.supersetGroup;
              });
              onApply();
              closeModal();
            };
          });
          root.querySelector("#ss-create-btn").onclick = () => {
            if (selected.size < 2) return toast("Select at least 2 exercises for a superset");
            const label = nextSupersetLabel(exercises);
            const indices = [...selected].sort((a, b) => a - b);
            indices.forEach((idx) => {
              exercises[idx].supersetGroup = label;
            });
            // Keep selected superset exercises contiguous right at the earliest index
            const firstPos = indices[0];
            const picked = indices.map((idx) => exercises[idx]);
            const remaining = exercises.filter((_, idx) => !selected.has(idx));
            exercises.length = 0;
            remaining.slice(0, firstPos).forEach((x) => exercises.push(x));
            picked.forEach((x) => exercises.push(x));
            remaining.slice(firstPos).forEach((x) => exercises.push(x));
            closeModal();
            onApply();
          };
        }
      );
    }
    draw();
  }

  function openSessionTemplatesModal(opts = {}) {
    const onPickTemplate = typeof opts.onPickTemplate === "function" ? opts.onPickTemplate : null;
    let selectedDiff = null; // null = Auto from benchmarks & goal
    let selectedDisc = opts.initialDiscipline || "all";
    const draw = () => {
      const gymTemplates = (Defaults.DEFAULT_SESSIONS || []).map((t) => ({ ...t, discipline: t.discipline || "gym" }));
      const hybridTemplates = Defaults.HYBRID_TEMPLATES || [];
      const allTemplates = [...hybridTemplates, ...gymTemplates];
      const discCounts = { all: allTemplates.length, gym: 0, calisthenics: 0, running: 0, hybrid: 0 };
      allTemplates.forEach((t) => {
        const d = getSessionDiscipline(t);
        if (discCounts[d] != null) discCounts[d] += 1;
      });
      const shown = allTemplates.filter((t) => selectedDisc === "all" || getSessionDiscipline(t) === selectedDisc);

      const renderRow = (tpl) => {
        const disc = getSessionDiscipline(tpl);
        const dMeta = DISCIPLINE_META[disc] || DISCIPLINE_META.gym;
        const exists = state.sessions.some((s) => s.id === tpl.id);
        const areas = getSessionFocusAreas(tpl).slice(0, 3).join(", ");
        const ctaLabel = onPickTemplate ? "Use" : exists ? "+ Copy" : "+ Add";
        return `
          <div class="card-flat flex-between" style="gap:10px;padding:10px 12px;border-left:3px solid ${esc(tpl.color || dMeta.color)}">
            <div style="min-width:0;flex:1">
              <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
                <strong class="small">${esc(tpl.name)}</strong>
                <span class="badge" style="font-size:10px;padding:1px 6px;border-color:${dMeta.color}44;color:${dMeta.color}">${dMeta.icon} ${esc(dMeta.short)}</span>
                ${!onPickTemplate && exists ? `<span class="badge badge-accent" style="font-size:10px;padding:1px 6px">Added</span>` : ""}
              </div>
              <div class="small muted">${esc(areas)} • ${tpl.exercises.length} ex</div>
            </div>
            <button type="button" class="btn ${onPickTemplate || !exists ? "btn-primary" : "btn-secondary"} btn-sm" data-tpl-add="${esc(tpl.id)}">${ctaLabel}</button>
          </div>
        `;
      };

      const discTabs = [
        ["all", `All (${discCounts.all})`],
        ["running", `🏃 Running (${discCounts.running})`],
        ["gym", `🏋️ Gym (${discCounts.gym})`],
        ["calisthenics", `🤸 Calis (${discCounts.calisthenics})`],
        ["hybrid", `⚡ Hybrid (${discCounts.hybrid})`],
      ]
        .map(([k, lbl]) => `<button type="button" class="filter-chip ${selectedDisc === k ? "active" : ""}" data-tpl-disc="${k}">${esc(lbl)}</button>`)
        .join("");

      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">${onPickTemplate ? "Pick a Template" : "Session Templates"}</h3>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-subbar">
          <div class="chip-scroll">${discTabs}</div>
          <div class="flex-between flex-wrap" style="gap:8px">
            <div class="segmented diff-seg">
              ${[
                ["auto", "Auto"],
                ["easy", "Easy"],
                ["medium", "Medium"],
                ["hard", "Hard"],
              ]
                .map(([d, lbl]) => `<button type="button" data-tpl-diff="${d}" class="${(selectedDiff || "auto") === d ? "active" : ""}">${lbl}</button>`)
                .join("")}
            </div>
          </div>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="history-list" style="gap:8px">${shown.map(renderRow).join("")}</div>
        </div>
        `,
        (root) => {
          if (typeof opts.onCancel === "function") {
            root.querySelectorAll("[data-close-modal]").forEach((btn) => {
              btn.onclick = (e) => {
                e.stopPropagation();
                opts.onCancel();
              };
            });
          }
          root.querySelectorAll("[data-tpl-disc]").forEach((b) => {
            b.onclick = () => {
              selectedDisc = b.dataset.tplDisc;
              draw();
            };
          });
          root.querySelectorAll("[data-tpl-diff]").forEach((b) => {
            b.onclick = () => {
              selectedDiff = b.dataset.tplDiff === "auto" ? null : b.dataset.tplDiff;
              draw();
            };
          });
          root.querySelectorAll("[data-tpl-add]").forEach((b) => {
            b.onclick = () => {
              const tpl = allTemplates.find((t) => t.id === b.dataset.tplAdd);
              if (!tpl) return;
              const cloned = JSON.parse(JSON.stringify(tpl));
              const disc = getSessionDiscipline(cloned);
              cloned.discipline = disc;
              const tuned = Defaults.autoPrescribeSessionExercises(cloned.exercises || [], allExercises(), {
                fitnessProfile: state.settings.fitnessProfile || {},
                goal: getActiveGoalId(),
                overrideLevel: selectedDiff,
              });
              cloned.exercises = tuned.exercises;
              cloned.restBetweenExSec = tuned.restBetweenExSec;
              cloned.difficulty = selectedDiff || tuned.levels[disc] || "medium";

              if (onPickTemplate) {
                onPickTemplate(cloned);
                return;
              }
              const exists = state.sessions.some((s) => s.id === tpl.id);
              if (exists) {
                cloned.id = Storage.uid("sess");
                cloned.name = `${tpl.name} (${cloned.difficulty[0].toUpperCase() + cloned.difficulty.slice(1)})`;
                cloned.isDefault = false;
              }
              state.sessions.push(cloned);
              save();
              render();
              draw();
            };
          });
        }
      );
    };
    draw();
  }

  function openSessionBuilder(existing, onCreated, initialDraft = null) {
    const draft = existing
      ? JSON.parse(JSON.stringify(existing))
      : initialDraft
        ? {
            id: Storage.uid("sess"),
            isDefault: false,
            isFavorite: false,
            ...JSON.parse(JSON.stringify(initialDraft)),
          }
        : {
            id: Storage.uid("sess"),
            name: "",
            description: "",
            focus: "Full Body",
            focusAreas: ["Full Body"],
            color: SESSION_COLORS[Math.floor(Math.random() * SESSION_COLORS.length)],
            restBetweenExSec: 90,
            isDefault: false,
            warmup: Defaults.getWarmupForFocus("Full Body"),
            cooldown: Defaults.getStretchesForFocus("Full Body"),
            exercises: [],
          };
    if (draft.restBetweenExSec == null) draft.restBetweenExSec = 90;
    draft.focusAreas = getSessionFocusAreas(draft);
    draft.focus = draft.focusAreas[0] || "Full Body";
    if (!Array.isArray(draft.warmup) || !draft.warmup.length) draft.warmup = getCombinedDrillsForFocus(draft.focusAreas, "warmup");
    if (!Array.isArray(draft.cooldown) || !draft.cooldown.length) draft.cooldown = getCombinedDrillsForFocus(draft.focusAreas, "cooldown");

    // Ensure every exercise row has a clean per-set weights array (in kg) (#2)
    function ensureSetWeights(cfg) {
      const n = Math.max(1, Number(cfg.sets) || 3);
      if (!Array.isArray(cfg.setWeights)) {
        const base = Number(cfg.targetWeight) || 0;
        cfg.setWeights = Array.from({ length: n }, () => base);
      } else if (cfg.setWeights.length < n) {
        const fill = cfg.setWeights.length ? cfg.setWeights[cfg.setWeights.length - 1] : Number(cfg.targetWeight) || 0;
        while (cfg.setWeights.length < n) cfg.setWeights.push(fill);
      } else if (cfg.setWeights.length > n) {
        cfg.setWeights = cfg.setWeights.slice(0, n);
      }
      return cfg.setWeights;
    }
    draft.exercises.forEach(ensureSetWeights);

    let builderTab = "setup"; // "setup" | "picker" | "mobility"
    let pickerSearch = "";
    let pickerAreas = []; // multi-choice focus area names (empty = All)
    let pickerEquips = []; // multi-choice equipment names (empty = All)
    let showPickerAreaPanel = false;
    let showPickerEquipPanel = false;
    let pickerMode = "smart"; // "smart" | "focus" | "all"
    let mobilityCustomized = Boolean(existing);
    let showFocusPicker = false;
    let showColorPicker = false;
    let compactReorder = false;

    function draw() {
      const unit = state.settings.unit;
      const exRows = draft.exercises
        .map((cfg, idx) => {
          ensureSetWeights(cfg);
          const ex = getExerciseById(cfg.exerciseId);
          const exUnit = getExerciseUnit(cfg.exerciseId);
          const isRun = isRunningEx(ex);
          const isTread = isTreadmillEx(ex);
          const rDef = isRun ? getRunningDefaults(ex) : null;
          const isTimer = isRun || (ex ? ex.countType === "timer" : typeof cfg.targetSec === "number");
          if (isRun) {
            if (cfg.targetSpeedKph == null) cfg.targetSpeedKph = rDef.speedKph;
            if (isTread && cfg.targetInclinePct == null) cfg.targetInclinePct = rDef.inclinePct;
            if (cfg.targetSec == null) cfg.targetSec = rDef.sec;
          }
          const ssCol = cfg.supersetGroup ? getSupersetColor(cfg.supersetGroup) : "";
          const ssGroupList = cfg.supersetGroup
            ? draft.exercises.map((e, i) => (e.supersetGroup === cfg.supersetGroup ? i : -1)).filter((i) => i >= 0)
            : [];
          const ssPos = ssGroupList.indexOf(idx);
          const prevCfg = draft.exercises[idx - 1];
          const nextCfg = draft.exercises[idx + 1];
          const sameSsPrev = Boolean(cfg.supersetGroup && prevCfg && prevCfg.supersetGroup === cfg.supersetGroup);
          const sameSsNext = Boolean(cfg.supersetGroup && nextCfg && nextCfg.supersetGroup === cfg.supersetGroup);
          const isSsStart = Boolean(sameSsNext && !sameSsPrev);
          const isSsEnd = Boolean(sameSsPrev && !sameSsNext);
          const isSsMid = Boolean(sameSsPrev && sameSsNext);
          const inSsBlock = isSsStart || isSsMid || isSsEnd;
          const ssBetweenSec = Number(cfg.supersetRestSec ?? draft.supersetRestSec ?? 15);
          const ssRoundRestSec = Number(
            (ssGroupList.length && draft.exercises[ssGroupList[ssGroupList.length - 1]].restSec) ?? cfg.restSec ?? 60
          );
          const ssDifferentSets = ssGroupList.length > 1 && new Set(ssGroupList.map((gi) => Number(draft.exercises[gi].sets) || 3)).size > 1;
          const ssLabel = cfg.supersetGroup
            ? `${esc(cfg.supersetGroup)}${ssGroupList.length > 1 ? ssPos + 1 : ""}`
            : "";
          const setWeightPills = cfg.setWeights
            .map(
              (wtKg, sIdx) => `
              <label class="set-wt-pill">
                <span>S${sIdx + 1}</span>
                <input type="text" inputmode="none" readonly class="numpad-field" value="${Storage.fromKg(wtKg || 0, exUnit)}" data-set-wt="${idx}:${sIdx}" aria-label="Set ${sIdx + 1} weight"/>
              </label>`
            )
            .join("");
          const ssBlockOpen = isSsStart
            ? `<div class="ss-group-box" style="--ss-color:${ssCol}">
                <div class="ss-group-head">
                  <span class="ss-group-title" style="display:inline-flex;align-items:center;gap:5px"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> Superset ${esc(cfg.supersetGroup)}</span>
                  <div class="ss-group-actions">
                    ${ssDifferentSets ? `<button type="button" class="ss-action-chip" data-sb-ss-sync="${esc(cfg.supersetGroup)}">Sync Sets</button>` : ""}
                    <button type="button" class="ss-action-chip danger" data-sb-ss-ungroup="${esc(cfg.supersetGroup)}">Ungroup</button>
                  </div>
                </div>`
            : "";
          const ssInnerDivider = sameSsNext
            ? `<div class="ss-inner-divider">
                <button type="button" class="ss-inline-rest" data-sb-ss-rest="${esc(cfg.supersetGroup)}">
                  ↓ Transition rest: <strong>${Storage.formatSecs(ssBetweenSec)}</strong> ✎
                </button>
              </div>`
            : "";
          const ssBlockClose = isSsEnd
            ? `<div class="ss-group-foot">
                <button type="button" class="ss-round-rest" data-sb-ss-round="${esc(cfg.supersetGroup)}">
                  ↻ Rest after round: <strong>${Storage.formatSecs(ssRoundRestSec)}</strong> ✎
                </button>
              </div>
              </div>`
            : "";
          if (compactReorder) {
            const cTarget = isRun
              ? `${cfg.sets || 1} × ${Storage.formatSecs(cfg.targetSec || rDef.sec)} • ${cfg.targetSpeedKph ?? rDef.speedKph} kph${isTread ? ` • ${cfg.targetInclinePct ?? rDef.inclinePct}%` : ""}`
              : isTimer
                ? `${cfg.sets || 3} × ${Storage.formatSecs(cfg.targetSec || 45)}`
                : `${cfg.sets || 3} × ${cfg.targetReps || 10}`;
            // Flat list in Reorder mode (no SS wrapper box) so dragging across supersets works cleanly
            return `
            <div class="builder-ex-row compact-reorder-row ${cfg.supersetGroup ? "is-superset" : ""}" data-drag-idx="${idx}" style="${ssCol ? `--ss-color:${ssCol};border-left:4px solid ${ssCol}` : ""}">
              <div class="builder-ex-top" style="align-items:center">
                <button type="button" class="drag-handle" data-drag-handle="${idx}" aria-label="Drag to reorder" title="Drag to reorder">⋮⋮</button>
                <div class="compact-ex-thumb">${ex ? Illu.renderThumb(ex) : ""}</div>
                <div class="builder-ex-title-wrap">
                  <strong class="small">${esc(ex ? ex.name : cfg.exerciseId)}</strong>
                  <div class="small dim">${cfg.supersetGroup ? `<span class="badge badge-ss" style="padding:1px 6px;font-size:9.5px;border-color:${ssCol};color:${ssCol}">${ssLabel}</span> ` : ""}${esc(cTarget)}</div>
                </div>
                <div class="flex-row" style="gap:3px;flex-shrink:0">
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 7px;min-height:28px" data-move-up="${idx}" ${idx === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 7px;min-height:28px" data-move-dn="${idx}" ${idx === draft.exercises.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
                </div>
              </div>
            </div>
            `;
          }
          return `
            ${ssBlockOpen}
            <div class="builder-ex-row ${inSsBlock ? "in-ss-group" : cfg.supersetGroup ? "is-superset" : ""}" data-drag-idx="${idx}" style="${ssCol ? `--ss-color:${ssCol}` : ""}">
              <div class="builder-ex-top">
                <button type="button" class="guide-avatar-btn" data-sb-guide="${esc(cfg.exerciseId)}" title="View exercise guide">
                  ${ex ? Illu.renderThumb(ex) : ""}
                  <span class="guide-avatar-badge">?</span>
                </button>
                <div class="builder-ex-title-wrap">
                  <strong class="small">${esc(ex ? ex.name : cfg.exerciseId)}</strong>
                  <div class="small dim">
                    ${cfg.supersetGroup ? `<span class="badge badge-ss" style="padding:1px 6px;font-size:9.5px;border-color:${ssCol};color:${ssCol}">${ssLabel}</span> ` : ""}
                    ${ex ? `${esc(ex.focusArea)} • ${esc(ex.equipment)} • ${isTimer ? "Timer" : "Reps"}` : ""}
                  </div>
                </div>
              </div>
              <div class="builder-ex-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-rep-ex="${idx}" title="Replace exercise" style="gap:5px"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg> Replace</button>
                <button type="button" class="btn btn-danger btn-sm" data-rm-ex="${idx}" aria-label="Remove">✕</button>
              </div>
              <div class="builder-ex-controls ${inSsBlock && !isRun ? "cols-3" : ""}">
                <label>Sets<input type="text" inputmode="none" readonly class="numpad-field" value="${cfg.sets || 3}" data-cfg="${idx}:sets"/></label>
                ${
                  isRun
                    ? `<label>Time<input type="number" data-dur min="5" max="10800" value="${cfg.targetSec || rDef.sec}" data-cfg="${idx}:targetSec"/></label>
                       <label>Speed (kph)<input type="text" inputmode="none" readonly class="numpad-field" value="${cfg.targetSpeedKph ?? rDef.speedKph}" data-cfg="${idx}:targetSpeedKph"/></label>
                       ${
                         isTread
                           ? `<label>Incline (%)<input type="text" inputmode="none" readonly class="numpad-field" value="${cfg.targetInclinePct ?? rDef.inclinePct}" data-cfg="${idx}:targetInclinePct"/></label>`
                           : inSsBlock
                             ? ""
                             : `<label>Rest<input type="number" data-dur min="0" step="15" value="${cfg.restSec ?? 60}" data-cfg="${idx}:restSec"/></label>`
                       }`
                    : `${
                        isTimer
                          ? `<label>Time<input type="number" data-dur min="5" max="3600" value="${cfg.targetSec || 45}" data-cfg="${idx}:targetSec"/></label>`
                          : `<label>Reps<input type="text" inputmode="none" readonly class="numpad-field" value="${cfg.targetReps || 10}" data-cfg="${idx}:targetReps"/></label>`
                      }
                      <label>Base (${exUnit})<input type="text" inputmode="none" readonly class="numpad-field" value="${Storage.fromKg(cfg.targetWeight || 0, exUnit)}" data-cfg="${idx}:targetWeight"/></label>
                      ${inSsBlock ? "" : `<label>Set Rest<input type="number" data-dur min="0" step="15" value="${cfg.restSec ?? 60}" data-cfg="${idx}:restSec"/></label>`}`
                }
              </div>
              ${
                isRun
                  ? `<div class="set-weights-strip">
                      <div class="set-weights-head">
                        <span>Pace ≈ <strong style="color:var(--accent)" data-pace-lbl="${idx}">${formatPaceFromKph(cfg.targetSpeedKph ?? rDef.speedKph)}</strong> • ~<strong data-dist-lbl="${idx}">${formatKm(calcEntryDistanceKm([{ speedKph: cfg.targetSpeedKph ?? rDef.speedKph, durationSec: cfg.targetSec || rDef.sec }]))}</strong>${isTread ? ` • Incline <strong data-incline-lbl="${idx}">${cfg.targetInclinePct ?? rDef.inclinePct}%</strong>` : ""}</span>
                        ${isTread ? (inSsBlock ? "" : `<button type="button" class="inline-rest-link is-rest-editable" data-sb-tread-rest="${idx}">${TIMER_ICON_SVG}<span>Set Rest: <strong>${Storage.formatSecs(cfg.restSec ?? 60)}</strong></span>${CHEVRON_EDIT_SVG}</button>`) : `<span class="muted">Outdoor</span>`}
                      </div>
                    </div>`
                  : `<div class="set-weights-strip">
                      <div class="set-weights-head">
                        <span class="flex-row" style="gap:6px;align-items:center">Weight per set <button type="button" class="wo-unit-pill ${exUnit !== unit ? "is-override" : ""}" data-sb-ex-unit="${esc(cfg.exerciseId)}" title="Switch weight unit for this exercise">${exUnit.toUpperCase()} ⇄</button></span>
                        <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:10.5px;min-height:22px" data-sync-wt="${idx}">Fill from S1</button>
                      </div>
                      <div class="set-weights-grid">${setWeightPills}</div>
                    </div>`
              }
            </div>
            ${ssInnerDivider}
            ${ssBlockClose}
          `;
        })
        .join("");

      const renderPickerItem = (item) => {
        const e = item.ex;
        const tag = item.reason
          ? `<span class="smart-tag ${item.tagType === "added" ? "added" : item.tagType === "synergy" ? "synergy" : ""}">${esc(item.reason)}</span>`
          : "";
        return `
          <button class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-add-ex="${esc(e.id)}">
            <div class="thumb-mini">${Illu.renderThumb(e)}</div>
            <div style="min-width:0;flex:1">
              <div class="flex-row flex-wrap" style="gap:4px">
                <strong>${esc(e.name)}</strong>
                ${tag}
              </div>
              <div class="small muted">${esc(e.focusArea)} • ${esc(e.equipment)} • ${e.countType === "timer" ? "Timer" : "Reps"}</div>
            </div>
            <span class="badge ${item.isAdded ? "" : "badge-accent"}">${item.isAdded ? "+ Again" : "+ Add"}</span>
          </button>`;
      };

      const pickerResultsHtml = () => {
        const q = pickerSearch.trim().toLowerCase();
        const filtered = allExercises().filter((e) => {
          if (pickerAreas.length && !pickerAreas.includes(e.focusArea)) return false;
          if (pickerEquips.length && !pickerEquips.includes(e.equipment)) return false;
          if (q && scoreExerciseSearchMatch(e, q) <= 0) return false;
          return true;
        });
        const ranked = q
          ? rankExercisesForSession(filtered, draft.focusAreas, draft.exercises).sort(
              (a, b) => scoreExerciseSearchMatch(b.ex, q) - scoreExerciseSearchMatch(a.ex, q) || b.score - a.score
            )
          : rankExercisesForSession(filtered, draft.focusAreas, draft.exercises);

        if (!ranked.length) return '<div class="empty-state">No matching exercises. Try clearing search or filters.</div>';

        // Flat ranked list when searching or filtering explicitly
        if (q || pickerAreas.length || pickerEquips.length || pickerMode === "all") {
          return ranked.slice(0, 60).map(renderPickerItem).join("");
        }

        if (pickerMode === "focus") {
          const matches = ranked.filter((x) => x.primaryMatch);
          return matches.length
            ? `<div class="picker-group-label match"><span>🎯 Matching ${esc(draft.focusAreas.join(", "))}</span><span>${matches.length}</span></div>` +
              matches.slice(0, 60).map(renderPickerItem).join("")
            : '<div class="empty-state">No exact focus matches yet. Switch to All or Smart.</div>';
        }

        // Smart grouped mode (#5, #13): always strictly prioritize selected focus areas!
        const unadded = ranked.filter((x) => !x.isAdded);
        const primaryUnadded = unadded.filter((x) => x.primaryMatch);
        const synergyUnadded = unadded.filter((x) => !x.primaryMatch && x.secondaryMatch);
        const rec = primaryUnadded.slice(0, 10);
        if (rec.length < 10 && synergyUnadded.length) {
          rec.push(...synergyUnadded.slice(0, 10 - rec.length));
        }
        const recIds = new Set(rec.map((x) => x.ex.id));
        const matchingRest = primaryUnadded.filter((x) => !recIds.has(x.ex.id)).slice(0, 28);
        const matchIds = new Set(matchingRest.map((x) => x.ex.id));
        const others = ranked.filter((x) => !recIds.has(x.ex.id) && !matchIds.has(x.ex.id)).slice(0, 25);

        let html = "";
        if (rec.length) {
          html += `<div class="picker-group-label rec"><span>✨ Recommended for ${esc(draft.focusAreas.slice(0, 3).join(", "))}${draft.focusAreas.length > 3 ? "…" : ""}</span><span>${rec.length}</span></div>`;
          html += rec.map(renderPickerItem).join("");
        }
        if (matchingRest.length) {
          html += `<div class="picker-group-label match"><span>🎯 More ${esc(draft.focusAreas.slice(0, 2).join(", "))}${draft.focusAreas.length > 2 ? "…" : ""}</span><span>${matchingRest.length}</span></div>`;
          html += matchingRest.map(renderPickerItem).join("");
        }
        if (others.length) {
          html += `<div class="picker-group-label"><span>All Other Exercises</span><span>${others.length}+</span></div>`;
          html += others.map(renderPickerItem).join("");
        }
        return html;
      };

      const focusChips = FOCUS_AREAS.map((f) => {
        const active = draft.focusAreas.includes(f);
        return `<button type="button" class="focus-select-chip ${active ? "active" : ""}" data-sb-focus-chip="${esc(f)}">${active ? "✓ " : ""}${esc(f)}</button>`;
      }).join("");

      const focusSummary = draft.focusAreas.length
        ? draft.focusAreas.slice(0, 2).join(", ") + (draft.focusAreas.length > 2 ? ` +${draft.focusAreas.length - 2}` : "")
        : "None";
      const setupBody = `
        <div class="sb-meta-compact">
          <div class="sb-name-row">
            <input class="text-input" id="sb-name" placeholder="Session name (e.g., Push Day A)" value="${esc(draft.name)}" style="flex:1;min-width:0"/>
            <button type="button" class="sb-color-dot-btn ${showColorPicker ? "open" : ""}" id="sb-color-toggle" title="Accent color" aria-label="Accent color">
              <span class="sb-color-dot" style="background:${esc(draft.color)}"></span>
            </button>
          </div>
          ${
            showColorPicker
              ? `<div class="color-swatches sb-color-popover">
                  ${SESSION_COLORS.map((c) => `<button type="button" class="swatch ${c === draft.color ? "active" : ""}" style="background:${c}" data-color="${c}"></button>`).join("")}
                </div>`
              : ""
          }
          <div class="sb-meta-pills">
            ${(() => {
              const curDisc = getSessionDiscipline(draft);
              const dM = DISCIPLINE_META[curDisc] || DISCIPLINE_META.gym;
              return `<button type="button" class="sb-meta-pill" id="sb-disc-cycle" title="Tap to switch category (Gym / Calis / Running / Hybrid)">${dM.icon} <strong>${esc(dM.short)}</strong> ↻</button>`;
            })()}
            <button type="button" class="sb-meta-pill ${showFocusPicker ? "active" : ""}" id="sb-focus-toggle">
              Focus: <strong>${esc(focusSummary)}</strong> ${showFocusPicker ? "▴" : "▾"}
            </button>
            <button type="button" class="sb-meta-pill" id="sb-rest-between-btn" style="display:inline-flex;align-items:center;gap:5px">
              ${TIMER_ICON_SVG}<span>Between Ex: <strong>${Storage.formatSecs(draft.restBetweenExSec ?? 90)}</strong></span>${CHEVRON_EDIT_SVG}
            </button>
          </div>
          ${
            showFocusPicker
              ? `<div class="sb-expand-panel">
                  <div class="flex-between" style="margin-bottom:6px">
                    <span class="small muted">Focus Areas (${draft.focusAreas.length} selected)</span>
                    <span class="small dim">Tap multiple</span>
                  </div>
                  <div class="focus-chip-grid">${focusChips}</div>
                </div>`
              : ""
          }
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:2px">
          <div class="flex-between" style="gap:8px;align-items:center">
            <span class="form-label" style="margin:0">Selected (${draft.exercises.length})</span>
            <button type="button" class="btn btn-primary btn-sm" id="sb-go-picker">+ Add</button>
          </div>
          ${
            draft.exercises.length >= 1
              ? `<div class="flex-row" style="gap:6px;flex-wrap:wrap">
                   ${!compactReorder ? `<button type="button" class="btn btn-secondary btn-sm" id="sb-auto-tune" title="Suggest sets, reps, rest &amp; run speeds based on your Goal &amp; benchmarks">✨ Auto-Tune</button>` : ""}
                   ${draft.exercises.length >= 2 ? `<button type="button" class="btn ${compactReorder ? "btn-primary" : "btn-secondary"} btn-sm" id="sb-compact-toggle">${compactReorder ? "✓ Done" : "⋮⋮ Reorder"}</button>` : ""}
                   ${draft.exercises.length >= 2 && !compactReorder ? `<button type="button" class="btn btn-secondary btn-sm" id="sb-superset-btn" style="gap:5px"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> Superset</button>` : ""}
                 </div>`
              : ""
          }
        </div>
        <div class="history-list">${exRows || '<div class="empty-state"><span>No exercises added yet.</span><button type="button" class="btn btn-secondary btn-sm" id="sb-empty-add">Browse Exercises</button></div>'}</div>
      `;

      const pickerBody = `
        <div class="picker-body-flex">
          <div class="search-wrap picker-search-wrap">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" class="text-input search-input" id="sb-picker-search" placeholder="Search name, muscle, cardio, treadmill..." value="${esc(pickerSearch)}"/>
            <button type="button" class="search-clear ${pickerSearch ? "" : "hidden"}" id="sb-picker-clear" aria-label="Clear search">✕</button>
          </div>
          <div class="sb-meta-pills">
            <button type="button" class="sb-meta-pill ${showPickerAreaPanel || pickerAreas.length ? "active" : ""}" id="sb-picker-area-toggle">
              Focus: <strong>${pickerAreas.length ? (pickerAreas.length === 1 ? esc(pickerAreas[0]) : `${pickerAreas.length} selected`) : "All"}</strong> ${showPickerAreaPanel ? "▴" : "▾"}
            </button>
            <button type="button" class="sb-meta-pill ${showPickerEquipPanel || pickerEquips.length ? "active" : ""}" id="sb-picker-equip-toggle">
              Equip: <strong>${pickerEquips.length ? (pickerEquips.length === 1 ? esc(pickerEquips[0]) : `${pickerEquips.length} selected`) : "All"}</strong> ${showPickerEquipPanel ? "▴" : "▾"}
            </button>
          </div>
          ${
            showPickerAreaPanel
              ? `<div class="sb-expand-panel">
                  <div class="flex-between" style="margin-bottom:6px">
                    <span class="small muted">Focus Areas (${pickerAreas.length || "All"})</span>
                    ${pickerAreas.length ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;min-height:24px" id="sb-picker-area-clear">Clear</button>` : `<span class="small dim">Tap multiple</span>`}
                  </div>
                  <div class="focus-chip-grid">
                    ${FOCUS_AREAS.map((f) => {
                      const on = pickerAreas.includes(f);
                      return `<button type="button" class="focus-select-chip ${on ? "active" : ""}" data-sb-parea="${esc(f)}">${on ? "✓ " : ""}${esc(f)}</button>`;
                    }).join("")}
                  </div>
                </div>`
              : ""
          }
          ${
            showPickerEquipPanel
              ? `<div class="sb-expand-panel">
                  <div class="flex-between" style="margin-bottom:6px">
                    <span class="small muted">Equipment (${pickerEquips.length || "All"})</span>
                    ${pickerEquips.length ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;min-height:24px" id="sb-picker-equip-clear">Clear</button>` : `<span class="small dim">Tap multiple</span>`}
                  </div>
                  <div class="focus-chip-grid">
                    ${EQUIPMENT_LIST.map((eq) => {
                      const on = pickerEquips.includes(eq);
                      return `<button type="button" class="focus-select-chip ${on ? "active" : ""}" data-sb-pequip="${esc(eq)}">${on ? "✓ " : ""}${esc(eq)}</button>`;
                    }).join("")}
                  </div>
                </div>`
              : ""
          }
          <div class="flex-between flex-wrap" style="gap:6px">
            <div class="segmented">
              <button type="button" data-sb-pmode="smart" class="${pickerMode === "smart" ? "active" : ""}">★ Recommended</button>
              <button type="button" data-sb-pmode="focus" class="${pickerMode === "focus" ? "active" : ""}">Focus Match</button>
              <button type="button" data-sb-pmode="all" class="${pickerMode === "all" ? "active" : ""}">All</button>
            </div>
            <span class="small dim" style="font-size:11px">For: ${esc(draft.focusAreas.slice(0, 3).join(", "))}${draft.focusAreas.length > 3 ? "…" : ""}</span>
          </div>
          <div class="history-list picker-scroll-list" id="sb-picker-list">${pickerResultsHtml()}</div>
        </div>
      `;

      const renderBuilderPhaseList = (phaseKey, label, catalog) => {
        const list = draft[phaseKey] || [];
        const rows = list
          .map((raw, i) => {
            const d = Defaults.enrichDrill(raw, phaseKey);
            const fake = { name: d.name, focusArea: d.focusArea, equipment: d.equipment, pattern: d.pattern };
            return `
              <div class="phase-drill-row">
                <button type="button" class="guide-avatar-btn" data-sb-drill-guide="${phaseKey}:${i}" title="View guide">
                  ${Illu.renderThumb(fake)}
                  <span class="guide-avatar-badge">?</span>
                </button>
                <div class="phase-drill-info">
                  <strong class="small">${esc(d.name)}</strong>
                  <div class="small dim">${esc(d.tip || "")}</div>
                </div>
                <input type="number" data-dur min="5" max="3600" step="5" class="phase-edit-sec" value="${d.durationSec || 40}" data-sb-drill-sec="${phaseKey}:${i}" aria-label="Seconds"/>
                <button type="button" class="btn btn-danger btn-sm" data-sb-drill-rm="${phaseKey}:${i}">✕</button>
              </div>`;
          })
          .join("");

        return `
          <div class="card-flat" style="display:flex;flex-direction:column;gap:8px">
            <div class="flex-between">
              <span class="phase-kicker" style="color:${phaseKey === "warmup" ? "#f59e0b" : "#22d3ee"}">${label} (${list.length})</span>
              <button type="button" class="btn btn-ghost btn-sm" data-sb-drill-reset="${phaseKey}">Reset Default</button>
            </div>
            <div class="history-list">${rows || `<div class="small muted">No ${label.toLowerCase()} drills added yet.</div>`}</div>
            <div class="phase-add-row">
              <select class="select-input" data-sb-drill-pick="${phaseKey}">
                <option value="">Choose from library...</option>
                ${catalog.map((d, ci) => `<option value="${ci}">${esc(d.name)} (${Storage.formatSecs(d.durationSec)})</option>`).join("")}
              </select>
              <button type="button" class="btn btn-secondary btn-sm" data-sb-drill-add="${phaseKey}">+ Add</button>
            </div>
            <div class="phase-custom-row">
              <input type="text" class="text-input" data-sb-custom-name="${phaseKey}" placeholder="Or custom drill name..."/>
              <input type="text" inputmode="none" readonly class="text-input numpad-field" data-sb-custom-sec="${phaseKey}" value="40" style="text-align:center;padding:8px 4px"/>
              <button type="button" class="btn btn-primary btn-sm" data-sb-custom-add="${phaseKey}">Add</button>
            </div>
          </div>`;
      };

      const mobilityBody = `
        <p class="small muted" style="margin:0">Customize your Warm-Up &amp; Stretching drills for this session. Tap any thumbnail for the full guide.</p>
        ${renderBuilderPhaseList("warmup", "Warm-Up", Defaults.ALL_WARMUPS)}
        ${renderBuilderPhaseList("cooldown", "Stretching", Defaults.ALL_STRETCHES)}
      `;

      const prevModalBody = document.querySelector("#modal-root .modal-body");
      const prevScrollTop = prevModalBody && prevModalBody.dataset.sbScrollTab === builderTab ? prevModalBody.scrollTop : 0;

      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">${existing ? "Edit Session" : "Create Session"}</h3>
          <div class="flex-row" style="gap:6px;align-items:center">
            ${!existing ? `<button type="button" class="btn btn-secondary btn-sm" id="sb-use-template">⊞ Use Template</button>` : ""}
            <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
          </div>
        </div>
        <div class="modal-tabs">
          <button type="button" class="modal-tab-btn ${builderTab === "setup" ? "active" : ""}" data-sb-tab="setup">Session (${draft.exercises.length})</button>
          <button type="button" class="modal-tab-btn ${builderTab === "picker" ? "active" : ""}" data-sb-tab="picker">Exercises</button>
          <button type="button" class="modal-tab-btn ${builderTab === "mobility" ? "active" : ""}" data-sb-tab="mobility">Mobility</button>
        </div>
        <div class="modal-body" data-sb-scroll-tab="${builderTab}" ${builderTab === "picker" ? 'style="overflow:hidden;padding-bottom:10px"' : ""}>
          ${builderTab === "setup" ? setupBody : builderTab === "picker" ? pickerBody : mobilityBody}
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" data-close-modal>Cancel</button>
          <button class="btn btn-primary" id="sb-save">${existing ? "Save Session" : "Create Session"}</button>
        </div>
        `,
        (root) => {
          const curBody = root.querySelector(".modal-body");
          if (curBody && prevScrollTop > 0) {
            curBody.scrollTop = prevScrollTop;
            requestAnimationFrame(() => { curBody.scrollTop = prevScrollTop; });
          }
          root.querySelectorAll(".modal-tab-btn[data-sb-tab]").forEach((t) => {
            t.onclick = () => {
              builderTab = t.dataset.sbTab;
              draw();
            };
          });

          // Multi-select Focus Area chips (#5, #10)
          root.querySelectorAll("[data-sb-focus-chip]").forEach((chip) => {
            chip.onclick = () => {
              const area = chip.dataset.sbFocusChip;
              if (area === "Full Body") {
                draft.focusAreas = ["Full Body"];
              } else {
                const cur = new Set(draft.focusAreas.filter((x) => x !== "Full Body"));
                if (cur.has(area)) {
                  if (cur.size <= 1) return toast("Keep at least 1 focus area selected");
                  cur.delete(area);
                } else {
                  cur.add(area);
                }
                draft.focusAreas = Array.from(cur);
              }
              draft.focus = draft.focusAreas[0] || "Full Body";
              if (pickerAreas.length) {
                pickerAreas = pickerAreas.filter((a) => draft.focusAreas.includes(a));
              }
              if (!mobilityCustomized) {
                draft.warmup = getCombinedDrillsForFocus(draft.focusAreas, "warmup");
                draft.cooldown = getCombinedDrillsForFocus(draft.focusAreas, "cooldown");
              }
              draw();
            };
          });

          // Warm-Up & Stretch tab bindings
          root.querySelectorAll("[data-sb-drill-guide]").forEach((b) => {
            b.onclick = () => {
              const [pk, idx] = b.dataset.sbDrillGuide.split(":");
              const d = draft[pk] && draft[pk][Number(idx)];
              if (d) openDrillGuideModal(d, pk, () => draw());
            };
          });
          root.querySelectorAll("[data-sb-drill-sec]").forEach((inp) => {
            inp.onchange = () => {
              const [pk, idx] = inp.dataset.sbDrillSec.split(":");
              if (draft[pk] && draft[pk][Number(idx)]) {
                draft[pk][Number(idx)].durationSec = Math.max(5, Math.min(3600, Number(inp.value) || 40));
              }
            };
          });
          root.querySelectorAll("[data-sb-drill-rm]").forEach((b) => {
            b.onclick = () => {
              const [pk, idx] = b.dataset.sbDrillRm.split(":");
              draft[pk].splice(Number(idx), 1);
              mobilityCustomized = true;
              draw();
            };
          });
          root.querySelectorAll("[data-sb-drill-reset]").forEach((b) => {
            b.onclick = () => {
              const pk = b.dataset.sbDrillReset;
              draft[pk] = getCombinedDrillsForFocus(draft.focusAreas, pk);
              mobilityCustomized = false;
              draw();
            };
          });
          root.querySelectorAll("[data-sb-drill-add]").forEach((b) => {
            b.onclick = () => {
              const pk = b.dataset.sbDrillAdd;
              const sel = root.querySelector(`[data-sb-drill-pick="${pk}"]`);
              const cat = pk === "warmup" ? Defaults.ALL_WARMUPS : Defaults.ALL_STRETCHES;
              if (!sel || sel.value === "") return toast("Choose a drill from the dropdown");
              const item = JSON.parse(JSON.stringify(cat[Number(sel.value)]));
              if (!Array.isArray(draft[pk])) draft[pk] = [];
              draft[pk].push(item);
              mobilityCustomized = true;
              draw();
            };
          });
          root.querySelectorAll("[data-sb-custom-add]").forEach((b) => {
            b.onclick = () => {
              const pk = b.dataset.sbCustomAdd;
              const nameEl = root.querySelector(`[data-sb-custom-name="${pk}"]`);
              const secEl = root.querySelector(`[data-sb-custom-sec="${pk}"]`);
              const name = nameEl ? nameEl.value.trim() : "";
              if (!name) return toast("Enter a custom drill name");
              const sec = Math.max(5, Math.min(600, Number(secEl && secEl.value) || 40));
              if (!Array.isArray(draft[pk])) draft[pk] = [];
              draft[pk].push(Defaults.enrichDrill({ name, durationSec: sec, tip: "Custom mobility drill" }, pk));
              mobilityCustomized = true;
              draw();
            };
          });

          const nameIn = root.querySelector("#sb-name");
          if (nameIn) nameIn.oninput = () => (draft.name = nameIn.value);

          const goPicker = root.querySelector("#sb-go-picker");
          if (goPicker) goPicker.onclick = () => { builderTab = "picker"; draw(); };
          const emptyAdd = root.querySelector("#sb-empty-add");
          if (emptyAdd) emptyAdd.onclick = () => { builderTab = "picker"; draw(); };
          const discCycleBtn = root.querySelector("#sb-disc-cycle");
          if (discCycleBtn) {
            discCycleBtn.onclick = () => {
              const order = ["gym", "calisthenics", "running", "hybrid"];
              const cur = getSessionDiscipline(draft);
              draft.discipline = order[(order.indexOf(cur) + 1) % order.length];
              draw();
            };
          }
          const useTplBtn = root.querySelector("#sb-use-template");
          if (useTplBtn) {
            useTplBtn.onclick = () => {
              openSessionTemplatesModal({
                onCancel: () => draw(),
                onPickTemplate: (tpl) => {
                  draft.name = tpl.name;
                  draft.description = tpl.description || "";
                  draft.focus = tpl.focus || "Full Body";
                  draft.focusAreas = getSessionFocusAreas(tpl);
                  draft.discipline = tpl.discipline || getSessionDiscipline(tpl);
                  draft.color = tpl.color || draft.color;
                  draft.difficulty = tpl.difficulty || "medium";
                  draft.restBetweenExSec = tpl.restBetweenExSec ?? 90;
                  draft.exercises = JSON.parse(JSON.stringify(tpl.exercises || []));
                  draft.exercises.forEach(ensureSetWeights);
                  draft.warmup = JSON.parse(JSON.stringify(tpl.warmup || getCombinedDrillsForFocus(draft.focusAreas, "warmup")));
                  draft.cooldown = JSON.parse(JSON.stringify(tpl.cooldown || getCombinedDrillsForFocus(draft.focusAreas, "cooldown")));
                  builderTab = "setup";
                  draw();
                },
              });
            };
          }
          const autoTuneBtn = root.querySelector("#sb-auto-tune");
          if (autoTuneBtn) {
            autoTuneBtn.onclick = () => {
              openLevelAdvisorModal(
                (_, adv) => {
                  const res = Defaults.autoPrescribeSessionExercises(draft.exercises || [], allExercises(), {
                    fitnessProfile: state.settings.fitnessProfile || {},
                    goal: getActiveGoalId(),
                  });
                  draft.exercises = res.exercises;
                  draft.exercises.forEach(ensureSetWeights);
                  draft.restBetweenExSec = res.restBetweenExSec;
                  const disc = getSessionDiscipline(draft);
                  draft.difficulty = res.levels[disc] || adv.level || "medium";
                  draw();
                },
                {
                  title: "Auto-Tune Session",
                  subtitle: `Tailor your ${draft.exercises.length} exercise(s) to your Goal & benchmarks`,
                  applyLabel: "Apply to This Session",
                  onCancel: () => draw(),
                }
              );
            };
          }

          const colorToggle = root.querySelector("#sb-color-toggle");
          if (colorToggle) colorToggle.onclick = () => { showColorPicker = !showColorPicker; draw(); };
          const focusToggle = root.querySelector("#sb-focus-toggle");
          if (focusToggle) focusToggle.onclick = () => { showFocusPicker = !showFocusPicker; draw(); };
          const restBetweenBtn = root.querySelector("#sb-rest-between-btn");
          if (restBetweenBtn) {
            restBetweenBtn.onclick = () => {
              openDurationPicker({
                title: "Rest Between Exercises",
                hint: "Applies when switching exercises. Use the button below to also apply to every exercise's set rest.",
                value: draft.restBetweenExSec ?? 90,
                min: 0,
                max: 600,
                onApply: (sec) => {
                  draft.restBetweenExSec = sec;
                  restBetweenBtn.innerHTML = `${TIMER_ICON_SVG}<span>Between Ex: <strong>${Storage.formatSecs(sec)}</strong></span>${CHEVRON_EDIT_SVG}`;
                },
                secondaryLabel: "Also apply to all exercises' sets",
                onApplySecondary: (sec) => {
                  draft.restBetweenExSec = sec;
                  (draft.exercises || []).forEach((cfg) => {
                    cfg.restSec = sec;
                  });
                  draw();
                },
              });
            };
          }
          root.querySelectorAll("[data-sb-ex-unit]").forEach((btn) => {
            btn.onclick = (e) => {
              e.stopPropagation();
              const exId = btn.dataset.sbExUnit;
              const nextU = toggleExerciseUnit(exId);
              draw();
            };
          });
          const compactToggle = root.querySelector("#sb-compact-toggle");
          if (compactToggle) compactToggle.onclick = () => { compactReorder = !compactReorder; draw(); };

          root.querySelectorAll("[data-color]").forEach((sw) => {
            sw.onclick = () => {
              draft.color = sw.dataset.color;
              showColorPicker = false;
              draw();
            };
          });
          root.querySelectorAll("[data-sb-guide]").forEach((b) => {
            b.onclick = () => openExerciseDetail(b.dataset.sbGuide, "guide", () => draw());
          });
          const ssBtn = root.querySelector("#sb-superset-btn");
          if (ssBtn) {
            ssBtn.onclick = () => openSupersetModal(draft.exercises, () => draw());
          }

          function refreshPicker(r) {
            const list = r.querySelector("#sb-picker-list");
            if (list) {
              list.innerHTML = pickerResultsHtml();
              bindAddButtons(r);
            }
          }
          const ps = root.querySelector("#sb-picker-search");
          const psClear = root.querySelector("#sb-picker-clear");
          if (psClear && ps) {
            psClear.onclick = () => {
              ps.value = "";
              pickerSearch = "";
              psClear.classList.add("hidden");
              refreshPicker(root);
              ps.focus();
            };
          }
          if (ps) {
            ps.oninput = () => {
              pickerSearch = ps.value;
              if (psClear) psClear.classList.toggle("hidden", !ps.value);
              refreshPicker(root);
            };
          }
          const paToggle = root.querySelector("#sb-picker-area-toggle");
          if (paToggle) paToggle.onclick = () => { showPickerAreaPanel = !showPickerAreaPanel; if (showPickerAreaPanel) showPickerEquipPanel = false; draw(); };
          const peToggle = root.querySelector("#sb-picker-equip-toggle");
          if (peToggle) peToggle.onclick = () => { showPickerEquipPanel = !showPickerEquipPanel; if (showPickerEquipPanel) showPickerAreaPanel = false; draw(); };
          const paClear = root.querySelector("#sb-picker-area-clear");
          if (paClear) paClear.onclick = () => { pickerAreas = []; draw(); };
          const peClear = root.querySelector("#sb-picker-equip-clear");
          if (peClear) peClear.onclick = () => { pickerEquips = []; draw(); };
          root.querySelectorAll("[data-sb-parea]").forEach((btn) => {
            btn.onclick = () => {
              const f = btn.dataset.sbParea;
              if (pickerAreas.includes(f)) pickerAreas = pickerAreas.filter((x) => x !== f);
              else pickerAreas = [...pickerAreas, f];
              draw();
            };
          });
          root.querySelectorAll("[data-sb-pequip]").forEach((btn) => {
            btn.onclick = () => {
              const eq = btn.dataset.sbPequip;
              if (pickerEquips.includes(eq)) pickerEquips = pickerEquips.filter((x) => x !== eq);
              else pickerEquips = [...pickerEquips, eq];
              draw();
            };
          });
          root.querySelectorAll("[data-sb-pmode]").forEach((btn) => {
            btn.onclick = () => {
              pickerMode = btn.dataset.sbPmode;
              root.querySelectorAll("[data-sb-pmode]").forEach((b) => b.classList.toggle("active", b === btn));
              refreshPicker(root);
            };
          });

          function bindAddButtons(r) {
            r.querySelectorAll("[data-add-ex]").forEach((b) => {
              b.onclick = () => {
                const ex = getExerciseById(b.dataset.addEx);
                if (!ex) return;
                const entry = {
                  exerciseId: ex.id,
                  sets: 3,
                  targetWeight: 0,
                  setWeights: [0, 0, 0],
                  restSec: 60,
                };
                if (ex.countType === "timer") entry.targetSec = 45;
                else entry.targetReps = 10;
                draft.exercises.push(entry);
                const tabBtn = root.querySelector('[data-sb-tab="setup"]');
                if (tabBtn) tabBtn.textContent = `Session (${draft.exercises.length})`;
                refreshPicker(r);
              };
            });
          }
          bindAddButtons(root);
          root.querySelectorAll("[data-rm-ex]").forEach((b) => {
            b.onclick = () => {
              draft.exercises.splice(Number(b.dataset.rmEx), 1);
              draw();
            };
          });
          root.querySelectorAll("[data-rep-ex]").forEach((b) => {
            b.onclick = () => openBuilderReplaceOverlay(draft, Number(b.dataset.repEx), draw);
          });
          root.querySelectorAll("[data-sb-ss-rest]").forEach((b) => {
            b.onclick = () => {
              const grp = b.dataset.sbSsRest;
              const members = draft.exercises.filter((e) => e.supersetGroup === grp);
              const cur = Number((members[0] && members[0].supersetRestSec) ?? draft.supersetRestSec ?? 15);
              openDurationPicker({
                title: `Superset ${grp} Transition Rest`,
                hint: "Rest time between exercises inside this superset (0s = back-to-back).",
                value: cur,
                min: 0,
                max: 300,
                onApply: (sec) => {
                  members.forEach((m) => (m.supersetRestSec = sec));
                  draw();
                },
              });
            };
          });
          root.querySelectorAll("[data-sb-ss-sync]").forEach((b) => {
            b.onclick = () => {
              const grp = b.dataset.sbSsSync;
              const members = draft.exercises.filter((e) => e.supersetGroup === grp);
              const maxSets = Math.max(...members.map((m) => Number(m.sets) || 3));
              members.forEach((m) => {
                m.sets = maxSets;
                ensureSetWeights(m);
              });
              draw();
            };
          });
          root.querySelectorAll("[data-sb-ss-round]").forEach((b) => {
            b.onclick = () => {
              const grp = b.dataset.sbSsRound;
              const members = draft.exercises.filter((e) => e.supersetGroup === grp);
              const last = members[members.length - 1];
              const cur = Number((last && last.restSec) ?? 60);
              openDurationPicker({
                title: `Superset ${grp} Rest After Round`,
                hint: "Rest time after finishing all exercises in one round of this superset.",
                value: cur,
                min: 0,
                max: 600,
                onApply: (sec) => {
                  // Keep every member synced so round rest is always consistent
                  members.forEach((m) => (m.restSec = sec));
                  draw();
                },
              });
            };
          });
          root.querySelectorAll("[data-sb-ss-ungroup]").forEach((b) => {
            b.onclick = () => {
              const grp = b.dataset.sbSsUngroup;
              draft.exercises.forEach((m) => {
                if (m.supersetGroup === grp) {
                  delete m.supersetGroup;
                  delete m.supersetRestSec;
                }
              });
              draw();
            };
          });
          bindDragReorder(root, ".builder-ex-row", (fromIdx, toIdx) => {
            const [moved] = draft.exercises.splice(fromIdx, 1);
            draft.exercises.splice(toIdx, 0, moved);
            draw();
          }, { wholeRow: compactReorder });
          root.querySelectorAll("[data-move-up]").forEach((b) => {
            b.onclick = () => {
              const i = Number(b.dataset.moveUp);
              if (i <= 0) return;
              [draft.exercises[i - 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i - 1]];
              draw();
            };
          });
          root.querySelectorAll("[data-move-dn]").forEach((b) => {
            b.onclick = () => {
              const i = Number(b.dataset.moveDn);
              if (i >= draft.exercises.length - 1) return;
              [draft.exercises[i + 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i + 1]];
              draw();
            };
          });
          root.querySelectorAll("[data-sb-custom-sec]").forEach((inp) => {
            inp.onclick = () => {
              openNumpad({
                label: "Custom Drill Duration (sec)",
                value: inp.value,
                unitSuffix: "s",
                allowDecimal: false,
                step: 5,
                inputEl: inp,
                onDone: (num) => {
                  const v = Math.max(5, Math.min(600, Math.round(Number(num) || 40)));
                  inp.value = String(v);
                },
              });
            };
          });
          root.querySelectorAll("[data-cfg]:not([data-dur])").forEach((inp) => {
            const [iStr, field] = inp.dataset.cfg.split(":");
            const i = Number(iStr);
            const openCfgNumpad = () => {
              const cfg = draft.exercises[i];
              if (!cfg) return;
              const ex = getExerciseById(cfg.exerciseId);
              const exName = ex ? ex.name : "Exercise";
              if (field === "sets") {
                openNumpad({
                  label: `${exName} • Sets`,
                  value: inp.value,
                  unitSuffix: "sets",
                  allowDecimal: false,
                  step: 1,
                  inputEl: inp,
                  onDone: (num) => {
                    const v = Math.max(1, Math.min(20, Math.round(Number(num) || 1)));
                    cfg.sets = v;
                    ensureSetWeights(cfg);
                    inp.value = String(v);
                    draw();
                  },
                });
              } else if (field === "reps" || field === "targetReps") {
                openNumpad({
                  label: `${exName} • Reps`,
                  value: inp.value,
                  unitSuffix: "reps",
                  allowDecimal: false,
                  step: 1,
                  inputEl: inp,
                  onDone: (num) => {
                    const v = Math.max(1, Math.min(200, Math.round(Number(num) || 1)));
                    cfg.targetReps = v;
                    inp.value = String(v);
                  },
                });
              } else if (field === "targetWeight") {
                const exUnit = getExerciseUnit(cfg.exerciseId);
                openNumpad({
                  label: `${exName} • Base Weight (${exUnit})`,
                  value: inp.value,
                  unitSuffix: exUnit,
                  allowDecimal: true,
                  step: exUnit === "lb" ? 5 : 2.5,
                  inputEl: inp,
                  onDone: (num) => {
                    const v = Math.max(0, Number(num) || 0);
                    const kg = Storage.toKg(v, exUnit);
                    cfg.targetWeight = kg;
                    ensureSetWeights(cfg);
                    cfg.setWeights = cfg.setWeights.map(() => kg);
                    inp.value = String(v);
                    root.querySelectorAll(`[data-set-wt^="${i}:"]`).forEach((swIn) => {
                      swIn.value = String(v);
                    });
                  },
                });
              } else if (field === "targetSpeedKph") {
                openNumpad({
                  label: `${exName} • Speed (kph)`,
                  value: inp.value,
                  unitSuffix: "kph",
                  allowDecimal: true,
                  step: 0.5,
                  inputEl: inp,
                  onDone: (num) => {
                    const v = Math.max(0.5, Math.min(40, Number(num) || 0));
                    cfg.targetSpeedKph = v;
                    inp.value = String(v);
                    const paceEl = root.querySelector(`[data-pace-lbl="${i}"]`);
                    if (paceEl) paceEl.textContent = formatPaceFromKph(v);
                    const distEl = root.querySelector(`[data-dist-lbl="${i}"]`);
                    if (distEl) distEl.textContent = formatKm(calcEntryDistanceKm([{ speedKph: v, durationSec: cfg.targetSec || 900 }]));
                  },
                });
              } else if (field === "targetInclinePct") {
                openNumpad({
                  label: `${exName} • Incline (%)`,
                  value: inp.value,
                  unitSuffix: "%",
                  allowDecimal: true,
                  step: 0.5,
                  inputEl: inp,
                  onDone: (num) => {
                    const v = Math.max(0, Math.min(30, Number(num) || 0));
                    cfg.targetInclinePct = v;
                    inp.value = String(v);
                    const incEl = root.querySelector(`[data-incline-lbl="${i}"]`);
                    if (incEl) incEl.textContent = `${v}%`;
                  },
                });
              }
            };
            inp.onclick = openCfgNumpad;
          });
          root.querySelectorAll("[data-cfg][data-dur]").forEach((inp) => {
            inp.oninput = () => {
              const [iStr, field] = inp.dataset.cfg.split(":");
              const cfg = draft.exercises[Number(iStr)];
              if (cfg) cfg[field] = Number(inp.value) || 0;
            };
          });
          root.querySelectorAll("[data-sb-tread-rest]").forEach((btn) => {
            btn.onclick = () => {
              const i = Number(btn.dataset.sbTreadRest);
              const cfg = draft.exercises[i];
              if (!cfg) return;
              const ex = getExerciseById(cfg.exerciseId);
              openDurationPicker({
                title: "Rest Between Sets",
                hint: ex ? ex.name : "",
                value: cfg.restSec ?? 60,
                min: 0,
                max: 600,
                onApply: (sec) => {
                  cfg.restSec = sec;
                  btn.innerHTML = `${TIMER_ICON_SVG}<span>Set Rest: <strong>${Storage.formatSecs(sec)}</strong></span>${CHEVRON_EDIT_SVG}`;
                },
              });
            };
          });
          root.querySelectorAll("[data-set-wt]").forEach((inp) => {
            inp.onclick = () => {
              const [iStr, sStr] = inp.dataset.setWt.split(":");
              const i = Number(iStr);
              const sIdx = Number(sStr);
              const cfg = draft.exercises[i];
              if (!cfg) return;
              const ex = getExerciseById(cfg.exerciseId);
              const exUnit = getExerciseUnit(cfg.exerciseId);
              openNumpad({
                label: `${ex ? ex.name : "Exercise"} • Set ${sIdx + 1} (${exUnit})`,
                value: inp.value,
                unitSuffix: exUnit,
                allowDecimal: true,
                step: exUnit === "lb" ? 5 : 2.5,
                inputEl: inp,
                onDone: (num) => {
                  const v = Math.max(0, Number(num) || 0);
                  ensureSetWeights(cfg);
                  cfg.setWeights[sIdx] = Storage.toKg(v, exUnit);
                  cfg.targetWeight = cfg.setWeights[0] || 0;
                  inp.value = String(v);
                },
              });
            };
          });
          root.querySelectorAll("[data-sync-wt]").forEach((btn) => {
            btn.onclick = () => {
              const i = Number(btn.dataset.syncWt);
              const cfg = draft.exercises[i];
              const exUnit = getExerciseUnit(cfg.exerciseId);
              ensureSetWeights(cfg);
              const firstKg = cfg.setWeights[0] || 0;
              cfg.setWeights = cfg.setWeights.map(() => firstKg);
              cfg.targetWeight = firstKg;
              draw();
            };
          });
          root.querySelector("#sb-save").onclick = () => {
            if (!draft.name.trim()) {
              builderTab = "setup";
              draw();
              return toast("Please enter a session name");
            }
            if (!draft.exercises.length) {
              builderTab = "picker";
              draw();
              return toast("Add at least one exercise");
            }
            draft.focus = draft.focusAreas[0] || "Full Body";
            draft.discipline = draft.discipline || getSessionDiscipline(draft);
            draft.customized = true;
            const discMeta = DISCIPLINE_META[draft.discipline] || DISCIPLINE_META.gym;
            if (existing) {
              Object.assign(existing, draft);
            } else {
              state.sessions.unshift(draft);
              if (ui.trainingDiscipline !== "all" && ui.trainingDiscipline !== draft.discipline) {
                ui.trainingDiscipline = "all";
              }
            }
            save();
            closeModal();
            if (onCreated && !existing) onCreated(draft);
            else render();
          };
        },
        { sheetClass: "modal-picker-tall" }
      );
    }
    draw();
  }

  // =========================================================================
  // 3. EXERCISES VIEW (500 gym & calisthenics + custom exercise creation)
  // =========================================================================
  function getFilteredExercises() {
    const q = ui.exSearch.trim().toLowerCase();
    const list = allExercisesWithMobility().filter((e) => {
      if (ui.exCategory === "custom" && !e.isCustom) return false;
      if (ui.exCategory === "gym" && e.category !== "gym") return false;
      if (ui.exCategory === "calisthenics" && e.category !== "calisthenics") return false;
      if (ui.exCategory === "cardio" && !isRunningEx(e) && e.category !== "cardio") return false;
      if (ui.exCategory === "warmup" && e.category !== "warmup") return false;
      if (ui.exCategory === "stretch" && e.category !== "stretch") return false;
      if (ui.exAreas.length && !ui.exAreas.includes(e.focusArea)) return false;
      if (ui.exEquips.length && !ui.exEquips.includes(e.equipment)) return false;
      if (ui.exCountType !== "all" && e.countType !== ui.exCountType) return false;
      if (q && scoreExerciseSearchMatch(e, q) <= 0) return false;
      return true;
    });
    if (q) {
      list.sort((a, b) => scoreExerciseSearchMatch(b, q) - scoreExerciseSearchMatch(a, q) || a.name.localeCompare(b.name));
    }
    return list;
  }

  function renderExercisesView(container) {
    const filtered = getFilteredExercises();
    const visible = filtered.slice(0, ui.exLimit);

    const activeFilterCount =
      ui.exAreas.length + ui.exEquips.length + (ui.exCountType !== "all" ? 1 : 0);
    container.innerHTML = `
      <section class="view-section">
        <div class="ex-sticky">
          <div class="search-row">
            <div class="search-wrap">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" class="text-input search-input" id="ex-search-in" placeholder="Search exercises..." value="${esc(ui.exSearch)}"/>
              <button class="search-clear ${ui.exSearch ? "" : "hidden"}" id="ex-search-clear" aria-label="Clear search">✕</button>
            </div>
            <button class="btn btn-secondary filter-toggle ${ui.exFiltersOpen || activeFilterCount ? "on" : ""}" id="btn-toggle-filters" aria-expanded="${ui.exFiltersOpen ? "true" : "false"}">
              Filters${activeFilterCount ? ` <span class="filter-count">${activeFilterCount}</span>` : ""}
            </button>
            <button class="btn btn-primary btn-icon-add" id="btn-add-custom-ex" title="Add custom exercise" aria-label="Add custom exercise">+</button>
          </div>
          <div class="ex-cat-scroll">
            <div class="segmented ex-cat-seg">
              ${["all", "gym", "calisthenics", "cardio", "warmup", "stretch", "custom"]
                .map(
                  (c) =>
                    `<button data-ex-cat="${c}" class="${ui.exCategory === c ? "active" : ""}">${
                      c === "all" ? "All" : c === "gym" ? "Gym" : c === "calisthenics" ? "Calis" : c === "cardio" ? "Cardio" : c === "warmup" ? "Warm-Up" : c === "stretch" ? "Stretch" : "Custom"
                    }</button>`
                )
                .join("")}
            </div>
          </div>
          <div class="ex-filter-panel ${ui.exFiltersOpen ? "" : "hidden"}">
            <div class="segmented">
              ${["all", "reps", "timer"]
                .map(
                  (t) =>
                    `<button data-ex-ct="${t}" class="${ui.exCountType === t ? "active" : ""}">${
                      t === "all" ? "Any type" : t === "reps" ? "Reps" : "Timer"
                    }</button>`
                )
                .join("")}
            </div>
            <div class="sb-meta-pills">
              <button type="button" class="sb-meta-pill ${ui.exAreaPanelOpen || ui.exAreas.length ? "active" : ""}" id="ex-area-toggle">
                Focus: <strong>${ui.exAreas.length ? (ui.exAreas.length === 1 ? esc(ui.exAreas[0]) : `${ui.exAreas.length} selected`) : "All"}</strong> ${ui.exAreaPanelOpen ? "▴" : "▾"}
              </button>
              <button type="button" class="sb-meta-pill ${ui.exEquipPanelOpen || ui.exEquips.length ? "active" : ""}" id="ex-equip-toggle">
                Equip: <strong>${ui.exEquips.length ? (ui.exEquips.length === 1 ? esc(ui.exEquips[0]) : `${ui.exEquips.length} selected`) : "All"}</strong> ${ui.exEquipPanelOpen ? "▴" : "▾"}
              </button>
            </div>
            ${
              ui.exAreaPanelOpen
                ? `<div class="sb-expand-panel">
                    <div class="flex-between" style="margin-bottom:6px">
                      <span class="small muted">Focus Areas (${ui.exAreas.length || "All"})</span>
                      ${ui.exAreas.length ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;min-height:24px" id="ex-area-clear">Clear</button>` : `<span class="small dim">Tap multiple</span>`}
                    </div>
                    <div class="focus-chip-grid">
                      ${FOCUS_AREAS.map((a) => {
                        const on = ui.exAreas.includes(a);
                        return `<button type="button" class="focus-select-chip ${on ? "active" : ""}" data-ex-parea="${esc(a)}">${on ? "✓ " : ""}${esc(a)}</button>`;
                      }).join("")}
                    </div>
                  </div>`
                : ""
            }
            ${
              ui.exEquipPanelOpen
                ? `<div class="sb-expand-panel">
                    <div class="flex-between" style="margin-bottom:6px">
                      <span class="small muted">Equipment (${ui.exEquips.length || "All"})</span>
                      ${ui.exEquips.length ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;min-height:24px" id="ex-equip-clear">Clear</button>` : `<span class="small dim">Tap multiple</span>`}
                    </div>
                    <div class="focus-chip-grid">
                      ${EQUIPMENT_LIST.map((eq) => {
                        const on = ui.exEquips.includes(eq);
                        return `<button type="button" class="focus-select-chip ${on ? "active" : ""}" data-ex-pequip="${esc(eq)}">${on ? "✓ " : ""}${esc(eq)}</button>`;
                      }).join("")}
                    </div>
                  </div>`
                : ""
            }
          </div>
        </div>

        <div class="flex-between">
          <span class="small muted" id="ex-results-count">Showing <strong>${visible.length}</strong> of <strong>${filtered.length}</strong> exercises</span>
          <div class="flex-row" style="gap:6px">
            ${ui.exCategory === "calisthenics" && window.FitHealthHub ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-ex-skill-trees">🤸 Skill Trees</button>` : ""}
            ${ui.exSearch || ui.exAreas.length || ui.exEquips.length || ui.exCategory !== "all" || ui.exCountType !== "all" ? `<button class="btn btn-ghost btn-sm" id="btn-clear-filters">Reset filters</button>` : ""}
          </div>
        </div>

        <div class="ex-list" id="ex-list-grid">
          ${renderExerciseCardsHtml(visible)}
        </div>

        ${
          filtered.length > visible.length
            ? `<button class="btn btn-secondary btn-block" id="btn-load-more">Load More (${filtered.length - visible.length} remaining)</button>`
            : ""
        }
      </section>
    `;

    bindExerciseViewHandlers(container);
  }

  function renderExerciseCardsHtml(list) {
    if (!list.length) {
      return `<div class="empty-state" style="grid-column:1/-1"><span>No exercises match your filters.</span><button class="btn btn-primary btn-sm" id="btn-empty-custom">+ Add Custom Exercise</button></div>`;
    }
    return list
      .map((ex) => {
        const recs = getExerciseRecords(ex.id).length;
        return `
          <button class="ex-card" data-open-ex="${esc(ex.id)}">
            ${Illu.renderThumb(ex)}
            <div class="ex-card-body">
              <h3 class="ex-card-name">${esc(ex.name)}</h3>
              <div class="ex-card-meta">
                <span class="badge badge-accent">${esc(ex.focusArea)}</span>
                <span class="badge">${esc(ex.equipment)}</span>
                <span class="badge ${ex.countType === "timer" ? "badge-sky" : ""}">${ex.countType === "timer" ? "Timer" : "Reps"}</span>
                ${ex.category === "warmup" ? '<span class="badge badge-orange">Warm-Up</span>' : ""}
                ${ex.category === "stretch" ? '<span class="badge badge-sky">Stretch</span>' : ""}
                ${ex.isCustom ? '<span class="badge badge-custom">Custom</span>' : ""}
                ${recs ? `<span class="badge badge-orange">${recs} log${recs > 1 ? "s" : ""}</span>` : ""}
              </div>
            </div>
          </button>
        `;
      })
      .join("");
  }

  function bindExerciseViewHandlers(container) {
    const searchIn = document.getElementById("ex-search-in");
    const searchClear = document.getElementById("ex-search-clear");
    const toggleFilters = document.getElementById("btn-toggle-filters");
    if (toggleFilters) {
      toggleFilters.onclick = () => {
        ui.exFiltersOpen = !ui.exFiltersOpen;
        const panel = container.querySelector(".ex-filter-panel");
        if (panel) panel.classList.toggle("hidden", !ui.exFiltersOpen);
        toggleFilters.classList.toggle("on", ui.exFiltersOpen || /\d/.test(toggleFilters.textContent));
        toggleFilters.setAttribute("aria-expanded", ui.exFiltersOpen ? "true" : "false");
      };
    }
    if (searchClear && searchIn) {
      searchClear.onclick = () => {
        searchIn.value = "";
        searchIn.oninput();
        searchIn.focus();
      };
    }
    if (searchIn) {
      searchIn.oninput = () => {
        ui.exSearch = searchIn.value;
        if (searchClear) searchClear.classList.toggle("hidden", !searchIn.value);
        ui.exLimit = 40;
        const filtered = getFilteredExercises();
        const visible = filtered.slice(0, ui.exLimit);
        const grid = document.getElementById("ex-list-grid");
        grid.innerHTML = renderExerciseCardsHtml(visible);
        grid.querySelectorAll("[data-open-ex]").forEach((b) => (b.onclick = () => openExerciseDetail(b.dataset.openEx)));
        const emptyAdd = document.getElementById("btn-empty-custom");
        if (emptyAdd) emptyAdd.onclick = () => openCustomExerciseModal();
        const countEl = document.getElementById("ex-results-count");
        if (countEl) countEl.innerHTML = `Showing <strong>${visible.length}</strong> of <strong>${filtered.length}</strong> exercises`;
        const lm = document.getElementById("btn-load-more");
        if (lm) {
          if (filtered.length > visible.length) {
            lm.classList.remove("hidden");
            lm.textContent = `Load More (${filtered.length - visible.length} remaining)`;
          } else {
            lm.classList.add("hidden");
          }
        }
      };
    }

    document.getElementById("btn-add-custom-ex").onclick = () => openCustomExerciseModal();
    const exSkillBtn = document.getElementById("btn-ex-skill-trees");
    if (exSkillBtn && window.FitHealthHub) {
      exSkillBtn.onclick = () => window.FitHealthHub.openSkillTreesModal(getHealthCtx());
    }
    const emptyAdd = document.getElementById("btn-empty-custom");
    if (emptyAdd) emptyAdd.onclick = () => openCustomExerciseModal();

    container.querySelectorAll("[data-ex-cat]").forEach((b) => {
      b.onclick = () => {
        ui.exCategory = b.dataset.exCat;
        ui.exLimit = 40;
        render();
      };
    });
    container.querySelectorAll("[data-ex-ct]").forEach((b) => {
      b.onclick = () => {
        ui.exCountType = b.dataset.exCt;
        ui.exLimit = 40;
        render();
      };
    });
    const areaToggle = document.getElementById("ex-area-toggle");
    if (areaToggle) areaToggle.onclick = () => { ui.exAreaPanelOpen = !ui.exAreaPanelOpen; if (ui.exAreaPanelOpen) ui.exEquipPanelOpen = false; render(); };
    const equipToggle = document.getElementById("ex-equip-toggle");
    if (equipToggle) equipToggle.onclick = () => { ui.exEquipPanelOpen = !ui.exEquipPanelOpen; if (ui.exEquipPanelOpen) ui.exAreaPanelOpen = false; render(); };
    const areaClear = document.getElementById("ex-area-clear");
    if (areaClear) areaClear.onclick = () => { ui.exAreas = []; ui.exLimit = 40; render(); };
    const equipClear = document.getElementById("ex-equip-clear");
    if (equipClear) equipClear.onclick = () => { ui.exEquips = []; ui.exLimit = 40; render(); };
    container.querySelectorAll("[data-ex-parea]").forEach((b) => {
      b.onclick = () => {
        const f = b.dataset.exParea;
        ui.exAreas = ui.exAreas.includes(f) ? ui.exAreas.filter((x) => x !== f) : [...ui.exAreas, f];
        ui.exLimit = 40;
        render();
      };
    });
    container.querySelectorAll("[data-ex-pequip]").forEach((b) => {
      b.onclick = () => {
        const eq = b.dataset.exPequip;
        ui.exEquips = ui.exEquips.includes(eq) ? ui.exEquips.filter((x) => x !== eq) : [...ui.exEquips, eq];
        ui.exLimit = 40;
        render();
      };
    });
    const clearBtn = document.getElementById("btn-clear-filters");
    if (clearBtn) {
      clearBtn.onclick = () => {
        ui.exSearch = "";
        ui.exCategory = "all";
        ui.exAreas = [];
        ui.exEquips = [];
        ui.exCountType = "all";
        ui.exLimit = 40;
        render();
      };
    }
    const lmBtn = document.getElementById("btn-load-more");
    if (lmBtn) {
      lmBtn.onclick = () => {
        ui.exLimit += 40;
        render();
      };
    }
    container.querySelectorAll("[data-open-ex]").forEach((b) => {
      b.onclick = () => openExerciseDetail(b.dataset.openEx);
    });
  }

  // Exercise Detail Modal (Guidance Images, Setup, Execution, Tips, Notes + Records History)
  function openExerciseDetail(exerciseId, initialTab = "guide", onClose = null) {
    const ex = getExerciseById(exerciseId);
    if (!ex) return;
    ui.exDetailTab = initialTab;

    function draw() {
      const records = getExerciseHistoryRecords(ex.id);
      const rawDefaultNote = ex.notes || "";
      const defaultNoteDisplay =
        window.FitI18n && window.FitI18n.isVi() && rawDefaultNote
          ? window.FitI18n.translateText(rawDefaultNote)
          : rawDefaultNote;
      const userNote = state.exerciseNotes[ex.id] || "";
      const unit = state.settings.unit;

      const bestWeight = records.length ? Math.max(...records.map((r) => r.maxWeight)) : 0;
      const bestReps = records.length ? Math.max(...records.map((r) => r.maxReps)) : 0;
      const bestSec = records.length ? Math.max(...records.map((r) => r.maxSec)) : 0;
      const bestVol = records.length ? Math.max(...records.map((r) => r.volume)) : 0;

      const guideHtml = `
        ${Illu.renderDualGuide(ex)}
        <div class="flex-row flex-wrap">
          <span class="badge badge-accent">${esc(ex.focusArea)}</span>
          <span class="badge">${esc(ex.equipment)}</span>
          <span class="badge ${ex.countType === "timer" ? "badge-sky" : ""}">Count by ${ex.countType === "timer" ? "Timer" : "Reps"}</span>
          <span class="badge">${ex.category === "calisthenics" ? "Calisthenics" : ex.category === "cardio" || isRunningEx(ex) ? "Cardio / Run" : ex.category === "warmup" ? "Warm-Up" : ex.category === "stretch" ? "Stretch" : "Gym"}</span>
          ${ex.difficulty ? `<span class="badge">${esc(ex.difficulty)}</span>` : ""}
          ${ex.isCustom ? '<span class="badge badge-custom">Custom</span>' : ""}
        </div>
        ${
          ex.secondaryMuscles && ex.secondaryMuscles.length
            ? `<div class="small muted">Secondary muscles: <strong style="color:var(--text)">${ex.secondaryMuscles.map(esc).join(", ")}</strong></div>`
            : ""
        }
        <div class="card-flat note-top-card">
          <label class="form-label" for="ex-note-in" style="color:var(--accent);margin-bottom:6px;display:block">✎ Personal Notes (auto-saved)</label>
          <textarea class="textarea-input" id="ex-note-in" placeholder="Seat height, grip cue, pain-free angle, tempo...">${esc(userNote)}</textarea>
          ${defaultNoteDisplay && !userNote ? `<div class="small dim" style="margin-top:5px">Coach cue: ${esc(defaultNoteDisplay)}</div>` : ""}
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--accent);margin-bottom:5px">Preparation</div>
          <p style="margin:0;font-size:13.5px;line-height:1.48">${esc(ex.preparation || "Set up with stable posture, neutral spine, and braced core.")}</p>
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--sky);margin-bottom:6px">Execution</div>
          <ol class="guide-list">
            ${(Array.isArray(ex.execution) ? ex.execution : [ex.execution]).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join("")}
          </ol>
        </div>
        <div class="card-flat">
          <div class="form-label" style="color:var(--orange);margin-bottom:6px">Key Tips</div>
          <ul class="guide-list">
            ${(Array.isArray(ex.keyTips) ? ex.keyTips : [ex.keyTips]).filter(Boolean).map((s) => `<li>${esc(s)}</li>`).join("")}
          </ul>
        </div>
      `;

      const recStats = getExerciseRecords(ex.id);
      const isRun = isRunningEx(ex);
      const isCalis = isCalisthenicsEx(ex);
      const bestRecSessionId = (() => {
        let bestId = null;
        let bestScore = 0;
        records.forEach((r) => {
          const score = isRun
            ? Math.max(0, ...r.sets.map((s) => Number(s.speedKph) || 0))
            : ex.countType === "timer"
              ? r.maxSec
              : Math.max(
                  0,
                  ...r.sets.map((s) => {
                    const effW = isCalis ? getEffectiveLoadKg(ex, s.weight) : Number(s.weight) || 0;
                    return effW > 0 && s.reps ? estimate1RM(effW, s.reps) : Number(s.reps) || 0;
                  })
                );
          if (score > bestScore) {
            bestScore = score;
            bestId = r.workoutId;
          }
        });
        return bestId;
      })();

      const recordsHtml = `
        <div class="kpi-grid-3">
          <div class="kpi-card">
            <div class="kpi-label">Sessions</div>
            <div class="kpi-value">${records.length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${isRun ? "Best Speed" : ex.countType === "timer" ? "Best Hold" : recStats.best1RM > 0 ? "Est. 1RM" : "Best Reps"}</div>
            <div class="kpi-value" style="color:var(--accent)">${
              !records.length
                ? "—"
                : isRun
                  ? `${recStats.bestSpeedKph.toFixed(1)} kph`
                  : ex.countType === "timer"
                    ? `${bestSec}s`
                    : recStats.best1RM > 0
                      ? Storage.formatWeight(recStats.best1RM, unit, 1)
                      : `${bestReps}`
            }</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${isRun ? "Best Pace" : ex.countType === "timer" ? "Best Load" : isCalis ? "Max +Load" : "Best Load"}</div>
            <div class="kpi-value">${
              !records.length
                ? "—"
                : isRun
                  ? formatPaceFromKph(recStats.bestSpeedKph)
                  : isCalis
                    ? formatCalisWeightInput(bestWeight, unit)
                    : bestWeight > 0
                      ? Storage.formatWeight(bestWeight, unit)
                      : "BW"
            }</div>
          </div>
        </div>
        ${
          ex.countType === "reps" && bestVol > 0
            ? `<div class="small muted">Best session volume: <strong style="color:var(--accent)">${Storage.formatWeight(bestVol, unit, 0)}</strong></div>`
            : ""
        }
        ${(() => {
          const mode = isRun ? "speed" : ex.countType === "timer" ? "timer" : recStats.bestWeightKg > 0 ? "weight" : "reps";
          return renderExerciseProgressSvg(recStats.points, unit, mode);
        })()}
        <div class="card-flat">
          <div class="form-label" style="margin-bottom:8px">Quick-Log a Set</div>
          <div class="flex-row flex-wrap">
            ${
              ex.countType === "timer"
                ? `<input type="text" inputmode="none" readonly class="text-input numpad-field" id="ql-sec" placeholder="Seconds" value="45" style="width:110px;text-align:center"/>`
                : `<input type="text" inputmode="none" readonly class="text-input numpad-field" id="ql-reps" placeholder="Reps" value="10" style="width:92px;text-align:center"/>`
            }
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="ql-wt" placeholder="Weight (${unit})" value="0" style="width:120px;text-align:center"/>
            <button class="btn btn-primary btn-sm" id="ql-save">+ Log Now</button>
          </div>
        </div>
        <div class="history-list">
          ${
            records.length
              ? records
                  .map((r) => {
                    const dt = new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
                    const isPrSession = r.workoutId === bestRecSessionId;
                    const setChips = r.sets
                      .map((s) => {
                        const rpeTxt = s.rpe ? ` (RPE ${s.rpe})` : "";
                        if (s.speedKph > 0 && s.durationSec != null) {
                          return `${Storage.formatSecs(s.durationSec)} @ ${s.speedKph} kph${rpeTxt}`;
                        }
                        const wtTxt = isCalis
                          ? Math.abs(Number(s.weight) || 0) < 0.05
                            ? "BW"
                            : `BW ${Number(s.weight) > 0 ? "+" : ""}${Storage.formatWeight(s.weight, unit)}`
                          : s.weight > 0
                            ? Storage.formatWeight(s.weight, unit)
                            : "BW";
                        return s.durationSec != null
                          ? `${Storage.formatSecs(s.durationSec)}${s.weight ? ` @ ${wtTxt}` : ""}${rpeTxt}`
                          : `${s.reps} × ${wtTxt}${rpeTxt}`;
                      })
                      .join(" • ");
                    return `
                      <div class="history-item" style="flex-direction:column;align-items:flex-start;gap:4px">
                        <div class="flex-between" style="width:100%;gap:6px">
                          <div class="flex-row" style="gap:6px;align-items:center">
                            <strong>${dt}</strong>
                            ${isPrSession ? '<span class="badge badge-accent" style="font-size:10px;padding:1px 6px">🏆 PR</span>' : ""}
                          </div>
                          <span class="small muted">${esc(r.sessionName)}</span>
                        </div>
                        <div class="small" style="color:var(--accent)">${esc(setChips)}</div>
                      </div>
                    `;
                  })
                  .join("")
              : `<div class="empty-state">No training records yet for ${esc(ex.name)}. Complete a workout or quick-log above!</div>`
          }
        </div>
      `;

      openModal(
        `
        <div class="modal-header">
          <div style="min-width:0">
            <h3 class="modal-title">${esc(ex.name)}</h3>
          </div>
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="segmented" style="align-self:flex-start">
            <button data-det-tab="guide" class="${ui.exDetailTab === "guide" ? "active" : ""}">Guide &amp; Tips</button>
            <button data-det-tab="records" class="${ui.exDetailTab === "records" ? "active" : ""}">Records (${records.length})</button>
          </div>
          ${ui.exDetailTab === "guide" ? guideHtml : recordsHtml}
        </div>
        <div class="modal-footer" style="justify-content:space-between">
          <div>
            ${ex.isCustom ? `<button class="btn btn-danger btn-sm" id="btn-del-custom-ex">Delete</button>` : ""}
          </div>
          <div class="flex-row">
            ${ex.isCustom ? `<button class="btn btn-secondary btn-sm" id="btn-edit-custom-ex">Edit</button>` : ""}
            <button class="btn btn-primary btn-sm" data-close-modal>Done</button>
          </div>
        </div>
        `,
        (root) => {
          if (onClose) {
            root.querySelectorAll("[data-close-modal]").forEach((btn) => {
              btn.onclick = () => onClose();
            });
          }
          root.querySelectorAll("[data-det-tab]").forEach((b) => {
            b.onclick = () => {
              ui.exDetailTab = b.dataset.detTab;
              draw();
            };
          });
          const noteIn = root.querySelector("#ex-note-in");
          if (noteIn) {
            noteIn.oninput = () => {
              state.exerciseNotes[ex.id] = noteIn.value;
              save();
            };
          }
          const qlSave = root.querySelector("#ql-save");
          const qlSecIn = root.querySelector("#ql-sec");
          if (qlSecIn) qlSecIn.onclick = () => openNumpad({ label: `${ex.name} • Seconds`, value: qlSecIn.value, unitSuffix: "s", allowDecimal: false, step: 5, inputEl: qlSecIn, onDone: (n) => { qlSecIn.value = String(Math.max(1, Math.round(Number(n) || 45))); } });
          const qlRepIn = root.querySelector("#ql-reps");
          if (qlRepIn) qlRepIn.onclick = () => openNumpad({ label: `${ex.name} • Reps`, value: qlRepIn.value, unitSuffix: "reps", allowDecimal: false, step: 1, inputEl: qlRepIn, onDone: (n) => { qlRepIn.value = String(Math.max(1, Math.round(Number(n) || 10))); } });
          const qlWtIn = root.querySelector("#ql-wt");
          if (qlWtIn) qlWtIn.onclick = () => openNumpad({ label: `${ex.name} • Weight (${unit})`, value: qlWtIn.value, unitSuffix: unit, allowDecimal: true, step: unit === "lb" ? 5 : 2.5, inputEl: qlWtIn, onDone: (n) => { qlWtIn.value = String(Math.max(0, Number(n) || 0)); } });
          if (qlSave) {
            qlSave.onclick = () => {
              const wtKg = Storage.toKg(root.querySelector("#ql-wt").value || 0, unit);
              const setObj =
                ex.countType === "timer"
                  ? { completed: true, durationSec: Math.max(1, Number(root.querySelector("#ql-sec").value) || 45), weight: wtKg }
                  : { completed: true, reps: Math.max(1, Number(root.querySelector("#ql-reps").value) || 10), weight: wtKg };
              const vol = setObj.reps ? wtKg * setObj.reps : 0;
              const loggedDate = new Date().toISOString();
              state.workoutHistory.push({
                id: Storage.uid("wo"),
                sessionId: "quick-log",
                sessionName: `Quick Log: ${ex.name}`,
                date: loggedDate,
                durationSec: setObj.durationSec || 60,
                totalVolume: vol,
                totalSets: 1,
                entries: [{ exerciseId: ex.id, sets: [setObj] }],
              });
              save();
              if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveWorkoutMonthForDate === "function") {
                window.FitFirebaseSync.saveWorkoutMonthForDate(loggedDate, state.workoutHistory);
              }
              toast(`Logged set for ${ex.name}`);
              draw();
              if (ui.tab === "exercises" || ui.tab === "report") render();
            };
          }
          const editBtn = root.querySelector("#btn-edit-custom-ex");
          if (editBtn) editBtn.onclick = () => openCustomExerciseModal(ex);
          const delBtn = root.querySelector("#btn-del-custom-ex");
          if (delBtn) {
            delBtn.onclick = () => {
              showConfirmModal({
                title: "Delete Custom Exercise?",
                message: `Remove "${ex.name}" from your exercise library?`,
                confirmText: "Delete",
                danger: true,
                onConfirm: () => {
                  state.customExercises = state.customExercises.filter((c) => c.id !== ex.id);
                  save();
                  render();
                },
              });
            };
          }
        }
      );
    }
    draw();
  }

  // Add / Edit Custom Exercise Modal (Name, Bodypart, Equipment, Count by Timer or Reps)
  function openCustomExerciseModal(existing = null) {
    let countType = existing ? (existing.isRunning || existing.category === "cardio" ? "running" : existing.countType) : "reps";
    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${existing ? "Edit Custom Exercise" : "Add Custom Exercise"}</h3>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Exercise Name *</label>
          <input class="text-input" id="ce-name" placeholder="e.g., Weighted Ring Dip" value="${esc(existing ? existing.name : "")}"/>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Body Part / Focus Area *</label>
            <select class="select-input" id="ce-area">
              ${FOCUS_AREAS.map((a) => `<option value="${a}" ${existing && existing.focusArea === a ? "selected" : ""}>${a}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Equipment *</label>
            <select class="select-input" id="ce-equip">
              ${EQUIPMENT_LIST.map((eq) => `<option value="${eq}" ${existing && existing.equipment === eq ? "selected" : ""}>${eq}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Count By *</label>
            <div class="segmented" style="width:100%">
              <button type="button" style="flex:1" data-ce-ct="reps" class="${countType === "reps" ? "active" : ""}">Reps</button>
              <button type="button" style="flex:1" data-ce-ct="timer" class="${countType === "timer" ? "active" : ""}">Timer</button>
              <button type="button" style="flex:1" data-ce-ct="running" class="${countType === "running" ? "active" : ""}">Pace / Run</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="select-input" id="ce-cat">
              <option value="gym" ${existing && existing.category === "gym" ? "selected" : ""}>Gym</option>
              <option value="calisthenics" ${existing && existing.category === "calisthenics" ? "selected" : ""}>Calisthenics</option>
              <option value="cardio" ${existing && (existing.category === "cardio" || existing.isRunning) ? "selected" : ""}>Cardio / Running</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Preparation (optional)</label>
          <input class="text-input" id="ce-prep" placeholder="How to set up your stance and grip" value="${esc(existing ? existing.preparation || "" : "")}"/>
        </div>
        <div class="form-group">
          <label class="form-label">Notes / Key Tips (optional)</label>
          <textarea class="textarea-input" id="ce-notes" placeholder="Form cues, tempo, reminders...">${esc(existing ? existing.notes || "" : "")}</textarea>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close-modal>Cancel</button>
        <button class="btn btn-primary" id="ce-save">${existing ? "Save Changes" : "Add Exercise"}</button>
      </div>
      `,
      (root) => {
        root.querySelectorAll("[data-ce-ct]").forEach((b) => {
          b.onclick = () => {
            countType = b.dataset.ceCt;
            root.querySelectorAll("[data-ce-ct]").forEach((x) => x.classList.toggle("active", x.dataset.ceCt === countType));
          };
        });
        root.querySelector("#ce-save").onclick = () => {
          const name = root.querySelector("#ce-name").value.trim();
          const focusArea = root.querySelector("#ce-area").value;
          const equipment = root.querySelector("#ce-equip").value;
          const category = root.querySelector("#ce-cat").value;
          const prep = root.querySelector("#ce-prep").value.trim();
          const notes = root.querySelector("#ce-notes").value.trim();
          if (!name) return toast("Please enter an exercise name");

          const isRunCustom = countType === "running" || category === "cardio";
          const storedCountType = isRunCustom ? "timer" : countType;
          if (existing) {
            existing.name = name;
            existing.focusArea = focusArea;
            existing.equipment = equipment;
            existing.countType = storedCountType;
            existing.isRunning = isRunCustom;
            existing.category = category;
            existing.pattern = Illu.inferPattern(name, focusArea);
            if (prep) existing.preparation = prep;
            existing.notes = notes;
          } else {
            const newEx = {
              id: Storage.uid("custom-ex"),
              name,
              category,
              focusArea,
              secondaryMuscles: [],
              equipment,
              countType: storedCountType,
              isRunning: isRunCustom,
              difficulty: "Custom",
              pattern: Illu.inferPattern(name, focusArea),
              preparation: prep || `Set up comfortably with ${equipment} and maintain a braced core.`,
              execution: [
                "Initiate the movement with smooth muscular control.",
                storedCountType === "timer" ? "Maintain steady pace or strong alignment for the target duration." : "Pause briefly at peak contraction, then return slowly.",
              ],
              keyTips: ["Prioritize clean technique and steady breathing."],
              notes,
              isCustom: true,
            };
            state.customExercises.unshift(newEx);
          }
          save();
          closeModal();
          render();
        };
      }
    );
  }

  // =========================================================================
  // 4. REPORT VIEW (Total, This Week, Training Frequency Body Map, Weight Log)
  // =========================================================================
  function getHistoryForPeriod(period) {
    const now = new Date();
    if (period === "week") {
      const start = startOfWeekSun(now);
      return state.workoutHistory.filter((w) => new Date(w.date) >= start);
    }
    if (period === "month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return state.workoutHistory.filter((w) => new Date(w.date) >= start);
    }
    if (period === "year") {
      const start = new Date(now.getFullYear(), 0, 1);
      return state.workoutHistory.filter((w) => new Date(w.date) >= start);
    }
    if (period === "custom") {
      const fromTs = ui.reportFrom ? new Date(`${ui.reportFrom}T00:00:00`).getTime() : -Infinity;
      const toTs = ui.reportTo ? new Date(`${ui.reportTo}T23:59:59.999`).getTime() : Infinity;
      return state.workoutHistory.filter((w) => {
        const t = new Date(w.date).getTime();
        return t >= fromTs && t <= toTs;
      });
    }
    return state.workoutHistory;
  }

  function computeMuscleFrequency(workouts) {
    const counts = {};
    const lastTrained = {};
    const sessionsByMuscle = {};
    for (const wo of workouts) {
      const seenInWo = new Set();
      for (const en of wo.entries || []) {
        const doneSets = (en.sets || []).filter((s) => s.completed && s.tag !== "W").length;
        if (!doneSets) continue;
        const ex = getExerciseById(en.exerciseId);
        if (!ex) continue;
        const primary = ex.focusArea;
        if (primary && primary !== "Full Body") {
          counts[primary] = (counts[primary] || 0) + doneSets;
          seenInWo.add(primary);
          if (!lastTrained[primary] || new Date(wo.date) > new Date(lastTrained[primary])) {
            lastTrained[primary] = wo.date;
          }
        }
        (ex.secondaryMuscles || []).forEach((sm) => {
          if (sm && sm !== "Full Body") {
            counts[sm] = (counts[sm] || 0) + Math.max(1, Math.round(doneSets * 0.4));
            seenInWo.add(sm);
            if (!lastTrained[sm] || new Date(wo.date) > new Date(lastTrained[sm])) {
              lastTrained[sm] = wo.date;
            }
          }
        });
      }
      seenInWo.forEach((m) => (sessionsByMuscle[m] = (sessionsByMuscle[m] || 0) + 1));
    }
    return { counts, lastTrained, sessionsByMuscle };
  }

  function openEditWorkoutModal(workoutId) {
    const wo = state.workoutHistory.find((w) => w.id === workoutId);
    if (!wo) return;
    const unit = state.settings.unit;
    const draft = JSON.parse(JSON.stringify(wo));
    const dateVal = String(draft.date || new Date().toISOString()).slice(0, 10);
    const durMin = Math.max(1, Math.round((Number(draft.durationSec) || 60) / 60));

    const draw = () => {
      const entriesHtml = (draft.entries || [])
        .map((en, eIdx) => {
          const ex = getExerciseById(en.exerciseId);
          const isRun = isRunningEx(ex);
          const isTread = isTreadmillEx(ex);
          const isCalis = isCalisthenicsEx(ex);
          const isTimer = isRun || (ex && ex.countType === "timer") || en.countType === "timer";
          const setsHtml = (en.sets || [])
            .map((st, sIdx) => {
              const rpeVal = st.rpe || "";
              if (isRun) {
                return `
                  <div class="edit-wo-set-row">
                    <span class="small dim bold">#${sIdx + 1}</span>
                    <input type="number" step="0.5" min="0" class="text-input edit-wo-in" data-ew-f="speedKph:${eIdx}:${sIdx}" value="${st.speedKph ?? 8}" placeholder="kph"/>
                    ${isTread ? `<input type="number" step="0.5" min="0" class="text-input edit-wo-in" data-ew-f="inclinePct:${eIdx}:${sIdx}" value="${st.inclinePct ?? 1}" placeholder="%"/>` : ""}
                    <input type="number" step="5" min="1" class="text-input edit-wo-in" data-ew-f="durationSec:${eIdx}:${sIdx}" value="${st.durationSec ?? 60}" placeholder="sec"/>
                    <button type="button" class="wo-rpe-btn ${rpeVal ? `rpe-${rpeVal}` : ""}" data-ew-rpe="${eIdx}:${sIdx}">${rpeVal || "—"}</button>
                  </div>`;
              }
              return `
                <div class="edit-wo-set-row">
                  <span class="small dim bold">#${sIdx + 1}</span>
                  <input type="number" step="0.5" ${isCalis ? "" : 'min="0"'} class="text-input edit-wo-in" data-ew-f="weight:${eIdx}:${sIdx}" value="${Storage.fromKg(st.weight || 0, unit)}" placeholder="${isCalis ? `+${unit}` : unit}"/>
                  ${
                    isTimer
                      ? `<input type="number" step="5" min="1" class="text-input edit-wo-in" data-ew-f="durationSec:${eIdx}:${sIdx}" value="${st.durationSec ?? 45}" placeholder="sec"/>`
                      : `<input type="number" step="1" min="0" class="text-input edit-wo-in" data-ew-f="reps:${eIdx}:${sIdx}" value="${st.reps ?? 0}" placeholder="reps"/>`
                  }
                  <button type="button" class="wo-rpe-btn ${rpeVal ? `rpe-${rpeVal}` : ""}" data-ew-rpe="${eIdx}:${sIdx}">${rpeVal || "—"}</button>
                </div>`;
            })
            .join("");
          return `
            <div class="card-flat" style="display:flex;flex-direction:column;gap:6px">
              <strong class="small">${esc(ex ? ex.name : en.exerciseId)}</strong>
              <div class="small dim">${isRun ? (isTread ? "Speed (kph) • Incline (%) • Sec • RPE" : "Speed (kph) • Sec • RPE") : `${isCalis ? `+${unit.toUpperCase()}/BW` : unit.toUpperCase()} • ${isTimer ? "Sec" : "Reps"} • RPE`}</div>
              ${setsHtml}
            </div>`;
        })
        .join("");

      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">Edit Workout Log</h3>
          <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body" style="gap:10px">
          <div class="form-group">
            <label class="form-label">Session Name</label>
            <input type="text" class="text-input" id="ew-name" value="${esc(draft.sessionName || "")}"/>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">Date</label>
              <input type="date" class="text-input" id="ew-date" value="${esc(dateVal)}"/>
            </div>
            <div class="form-group">
              <label class="form-label">Duration (min)</label>
              <input type="number" min="1" class="text-input" id="ew-dur" value="${durMin}"/>
            </div>
          </div>
          ${entriesHtml || '<div class="small muted">No exercises logged.</div>'}
        </div>
        <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
          <button type="button" class="btn btn-primary" id="ew-save">Save Changes</button>
        </div>
        `,
        (root) => {
          root.querySelectorAll("[data-ew-f]").forEach((inp) => {
            inp.onchange = () => {
              const [field, eI, sI] = inp.dataset.ewF.split(":");
              const st = draft.entries[Number(eI)] && draft.entries[Number(eI)].sets[Number(sI)];
              if (!st) return;
              const v = Number(inp.value) || 0;
              if (field === "weight") st.weight = Storage.toKg(v, unit);
              else st[field] = v;
              st.completed = true;
            };
          });
          root.querySelectorAll("[data-ew-rpe]").forEach((btn) => {
            btn.onclick = () => {
              const [eI, sI] = btn.dataset.ewRpe.split(":").map(Number);
              const st = draft.entries[eI] && draft.entries[eI].sets[sI];
              if (!st) return;
              const order = [0, 7, 8, 9, 10, 6];
              const next = order[(order.indexOf(Number(st.rpe) || 0) + 1) % order.length];
              st.rpe = next || undefined;
              draw();
            };
          });
          root.querySelector("#ew-save").onclick = () => {
            wo.sessionName = root.querySelector("#ew-name").value.trim() || wo.sessionName;
            const newDate = root.querySelector("#ew-date").value;
            if (newDate) {
              const oldTime = String(wo.date || "").includes("T") ? String(wo.date).slice(10) : "T12:00:00.000Z";
              wo.date = `${newDate}${oldTime}`;
            }
            const newDurMin = Number(root.querySelector("#ew-dur").value);
            if (newDurMin > 0) wo.durationSec = Math.round(newDurMin * 60);
            wo.entries = draft.entries;
            let totalSets = 0;
            let totalVolume = 0;
            (wo.entries || []).forEach((en) => {
              const ex = getExerciseById(en.exerciseId);
              (en.sets || []).forEach((s) => {
                if (s.completed !== false && s.tag !== "W") {
                  totalSets += 1;
                  if (s.reps) totalVolume += getEffectiveLoadKg(ex, s.weight) * s.reps;
                }
              });
            });
            wo.totalSets = totalSets;
            wo.totalVolume = Math.round(totalVolume);
            save();
            closeModal();
            render();
          };
        }
      );
    };
    draw();
  }

  function renderWeightChartSvg(entries, unit, targetKg) {
    if (entries.length < 2) {
      return `<div class="empty-state" style="padding:14px">Log at least 2 weight entries to see your trend line.</div>`;
    }
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const vals = sorted.map((e) => Storage.fromKg(e.weight, unit));
    const extra = targetKg ? [Storage.fromKg(targetKg, unit)] : [];
    const minV = Math.min(...vals, ...extra) - 1;
    const maxV = Math.max(...vals, ...extra) + 1;
    const span = Math.max(1, maxV - minV);

    const W = 520, H = 160, padL = 38, padR = 14, padT = 16, padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    const xAt = (i) => padL + (i / (sorted.length - 1)) * innerW;
    const yAt = (v) => padT + innerH - ((v - minV) / span) * innerH;

    const linePts = vals.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
    const areaPts = `${padL},${H - padB} ${linePts} ${xAt(vals.length - 1).toFixed(1)},${H - padB}`;

    const targetLine = targetKg
      ? `<line x1="${padL}" y1="${yAt(Storage.fromKg(targetKg, unit)).toFixed(1)}" x2="${W - padR}" y2="${yAt(Storage.fromKg(targetKg, unit)).toFixed(1)}" stroke="#f97316" stroke-width="1.5" stroke-dasharray="5 4"/>
         <text x="${W - padR}" y="${yAt(Storage.fromKg(targetKg, unit)).toFixed(1) - 4}" text-anchor="end" fill="#f97316" font-size="10" font-weight="700">Goal ${Storage.fromKg(targetKg, unit)}</text>`
      : "";

    const dots = vals
      .map(
        (v, i) =>
          `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="4" fill="#a3e635" stroke="#0b0f17" stroke-width="1.8"><title>${sorted[i].date}: ${v} ${unit}</title></circle>`
      )
      .join("");

    const labels = [0, sorted.length - 1]
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .map(
        (i) =>
          `<text x="${xAt(i).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : "end"}" fill="#64748b" font-size="10">${sorted[i].date.slice(5)}</text>`
      )
      .join("");

    return `
      <svg viewBox="0 0 ${W} ${H}" class="weight-chart-svg" aria-label="Weight trend chart">
        <defs>
          <linearGradient id="wtGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#a3e635" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#a3e635" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="rgba(148,163,184,0.14)"/>
        <line x1="${padL}" y1="${padT + innerH / 2}" x2="${W - padR}" y2="${padT + innerH / 2}" stroke="rgba(148,163,184,0.14)"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="rgba(148,163,184,0.2)"/>
        <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" fill="#64748b" font-size="10">${maxV.toFixed(0)}</text>
        <text x="${padL - 6}" y="${H - padB + 4}" text-anchor="end" fill="#64748b" font-size="10">${minV.toFixed(0)}</text>
        ${targetLine}
        <polygon points="${areaPts}" fill="url(#wtGrad)"/>
        <polyline points="${linePts}" fill="none" stroke="#a3e635" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        ${dots}
        ${labels}
      </svg>
    `;
  }

  function renderReportView(container) {
    const unit = state.settings.unit;
    const allWo = state.workoutHistory;
    const totalCount = allWo.length;
    const totalSec = allWo.reduce((s, w) => s + (w.durationSec || 0), 0);
    const totalVol = allWo.reduce((s, w) => s + (w.totalVolume || 0), 0);
    let totalCardioSec = 0;
    let totalCardioKm = 0;
    allWo.forEach((w) => {
      (w.entries || []).forEach((en) => {
        (en.sets || []).forEach((st) => {
          if (st.completed === false) return;
          const spd = Number(st.speedKph);
          const sec = Number(st.durationSec);
          if (spd > 0 && sec > 0) {
            totalCardioSec += sec;
            totalCardioKm += (spd * sec) / 3600;
          }
        });
      });
    });
    const avgCardioKph = totalCardioSec > 0 ? (totalCardioKm * 3600) / totalCardioSec : 0;

    let perWeek = 0;
    if (allWo.length) {
      const oldest = Math.min(...allWo.map((w) => new Date(w.date).getTime()));
      const weeks = Math.max(1, (Date.now() - oldest) / (7 * 86400 * 1000));
      perWeek = Math.round((totalCount / weeks) * 10) / 10;
    }

    // This Week (Mon -> Sun)
    const now = new Date();
    const weekStart = startOfWeekSun(now);
    const todayMonIdx = (now.getDay() + 6) % 7;
    const dayMins = WEEK_DAY_ORDER.map((_, offset) => {
      const targetDate = new Date(weekStart);
      targetDate.setDate(weekStart.getDate() + offset);
      const sec = allWo
        .filter((w) => isSameLocalDay(new Date(w.date), targetDate))
        .reduce((sum, w) => sum + (w.durationSec || 0), 0);
      return Math.round(sec / 60);
    });
    const maxDayMin = Math.max(30, ...dayMins);
    const todayMin = dayMins[todayMonIdx];
    const weekTotalMin = dayMins.reduce((a, b) => a + b, 0);
    const weeklyAvgMin = Math.round(weekTotalMin / 7);

    // Training Frequency Body Map
    const freqWo = getHistoryForPeriod(ui.reportPeriod);
    const { counts, lastTrained, sessionsByMuscle } = computeMuscleFrequency(freqWo);
    const allTimeFreq = computeMuscleFrequency(allWo);
    const recoveredMuscles = FOCUS_AREAS.filter((m) => m !== "Full Body")
      .map((m) => {
        const dt = allTimeFreq.lastTrained[m];
        const days = dt ? Math.floor((Date.now() - new Date(dt).getTime()) / 86400000) : null;
        return { name: m, days };
      })
      .filter((x) => x.days === null || x.days >= 5)
      .sort((a, b) => (b.days ?? 999) - (a.days ?? 999))
      .slice(0, 3);
    const hasHistory = Object.values(counts).some((v) => v > 0);
    const sortedMuscles = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const topSets = sortedMuscles.length ? sortedMuscles[0][1] : 1;

    const selInfo =
      ui.selectedMuscle && counts[ui.selectedMuscle]
        ? `<div class="card-flat flex-between">
             <div>
               <strong>${esc(ui.selectedMuscle)}</strong>
               <div class="small muted">${sessionsByMuscle[ui.selectedMuscle] || 0} workout(s) • Last: ${new Date(lastTrained[ui.selectedMuscle]).toLocaleDateString()}</div>
             </div>
             <span class="badge badge-orange">${counts[ui.selectedMuscle]} sets</span>
           </div>`
        : hasHistory
        ? `<div class="small dim" style="text-align:center">Tap any muscle region on the map to inspect details</div>`
        : "";
    const recoveryHintHtml =
      allWo.length && recoveredMuscles.length
        ? `<div class="recovery-hint-box">
             <span class="small bold" style="color:var(--accent)">Ready to Train:</span>
             <span class="small muted">${recoveredMuscles.map((m) => `${esc(m.name)} (${m.days == null ? "not yet" : `${m.days}d rest`})`).join(" • ")}</span>
           </div>`
        : "";

    // Weight Log
    const weightsSorted = [...state.weightLog].sort((a, b) => b.date.localeCompare(a.date));
    const currentWt = weightsSorted.length ? weightsSorted[0].weight : null;
    const startWt = weightsSorted.length ? weightsSorted[weightsSorted.length - 1].weight : null;
    const deltaWt = currentWt != null && startWt != null ? currentWt - startWt : 0;
    const hasDemo = state.workoutHistory.some((w) => w.isDemo) || state.weightLog.some((w) => w.isDemo);

    // History list helper (#8)
    const renderHistoryListHtml = () => {
      const q = (ui.historySearch || "").trim().toLowerCase();
      const sorted = allWo
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .filter((w) => {
          if (!q) return true;
          if (String(w.sessionName || "").toLowerCase().includes(q)) return true;
          return (w.entries || []).some((en) => {
            const ex = getExerciseById(en.exerciseId);
            return ex && ex.name.toLowerCase().includes(q);
          });
        });
      if (!sorted.length) {
        return `<div class="empty-state"><strong>${q ? "No matching workouts" : "No workout history yet"}</strong><span>${q ? "Try another search keyword." : "Completed training sessions will appear here with full set details."}</span></div>`;
      }
      return sorted
        .map((w) => {
          const dt = new Date(w.date);
          const dateStr = dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
          const timeStr = dt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
          const isOpen = ui.expandedHistoryId === w.id;
          const entriesHtml = isOpen
            ? (w.entries || [])
                .map((en) => {
                  const ex = getExerciseById(en.exerciseId);
                  const chips = (en.sets || [])
                    .filter((s) => s.completed !== false)
                    .map((s) => {
                      const rpeSuffix = s.rpe ? ` • RPE ${s.rpe}` : "";
                      if (s.speedKph > 0 && s.durationSec != null) {
                        return `${Storage.formatSecs(s.durationSec)} @ ${s.speedKph} kph${s.inclinePct > 0 ? ` • ${s.inclinePct}%` : ""}${rpeSuffix}`;
                      }
                      const wtTxt = isCalisthenicsEx(ex)
                        ? (Math.abs(Number(s.weight) || 0) < 0.05 ? "BW" : `BW ${Number(s.weight) > 0 ? "+" : ""}${Storage.formatWeight(s.weight, unit)}`)
                        : s.weight > 0
                          ? Storage.formatWeight(s.weight, unit)
                          : "BW";
                      if (s.durationSec != null) {
                        return `${Storage.formatSecs(s.durationSec)}${s.weight ? ` @ ${wtTxt}` : ""}${rpeSuffix}`;
                      }
                      return `${s.reps || 0} × ${wtTxt}${rpeSuffix}`;
                    })
                    .map((txt) => `<span class="history-set-chip">${esc(txt)}</span>`)
                    .join("");
                  if (!chips) return "";
                  return `
                    <div class="history-ex-line">
                      <strong>${esc(ex ? ex.name : en.exerciseId)}</strong>
                      <div class="history-set-chips">${chips}</div>
                    </div>`;
                })
                .filter(Boolean)
                .join("") || `<div class="small muted" style="padding-top:8px">No completed set breakdown saved.</div>`
            : "";
          return `
            <div class="history-card-exp ${isOpen ? "open" : ""}">
              <button type="button" class="history-card-head" data-hist-toggle="${esc(w.id)}">
                <div style="min-width:0;flex:1">
                  <div class="flex-row flex-wrap" style="gap:5px">
                    <strong>${esc(w.sessionName)}</strong>
                    ${w.isDemo ? '<span class="badge">Demo</span>' : ""}
                    ${w.sessionId === "quick-log" ? '<span class="badge badge-sky">Quick Log</span>' : ""}
                    ${
                      w.source === "strava"
                        ? `<span class="badge strava-hist-badge">from Strava</span>`
                        : w.stravaActivityId
                          ? `<span class="badge strava-hist-badge">${w.stravaStructured && w.stravaSetCount ? `Strava ✓ (${w.stravaSetCount}s)` : "Strava ✓"}</span>`
                          : w.stravaPending
                            ? `<span class="badge strava-hist-badge">⏳ Strava</span>`
                            : ""
                    }
                  </div>
                  <div class="small muted">${dateStr} • ${timeStr} • ${Storage.formatDuration(w.durationSec)} • ${w.totalSets || 0} ${w.totalSets === 1 ? "set" : "sets"}</div>
                </div>
                <div class="flex-row" style="gap:6px;flex-shrink:0">
                  <span class="badge badge-accent">${Storage.formatWeight(w.totalVolume || 0, unit, 0)}</span>
                  <span class="small dim">${isOpen ? "▴" : "▾"}</span>
                </div>
              </button>
              ${
                isOpen
                  ? `<div class="history-card-detail">
                       ${entriesHtml}
                       <div class="flex-between" style="padding-top:8px;border-top:1px dashed var(--border);gap:8px;flex-wrap:wrap">
                         ${
                           w.stravaActivityId
                             ? `<a href="${esc(w.stravaUrl || `https://www.strava.com/activities/${w.stravaActivityId}`)}" target="_blank" rel="noopener" class="small bold" style="color:#fc4c02;text-decoration:none">View on Strava ↗</a>`
                             : `<span class="small dim">Tap header to collapse</span>`
                         }
                         <div class="flex-row" style="gap:6px;flex-wrap:wrap">
                           ${(() => {
                             if (w.isDemo || w.source === "strava" || !window.FitStravaSync || !window.FitStravaSync.getStatus().connected) {
                               return "";
                             }
                             if (!w.stravaActivityId) {
                               return `<button type="button" class="btn btn-strava-outline btn-sm" data-hist-strava="${esc(w.id)}">Sync Strava</button>`;
                             }
                             if (
                               typeof window.FitStravaSync.canResyncStructured === "function" &&
                               window.FitStravaSync.canResyncStructured(w, getStravaCtx())
                             ) {
                               return `<button type="button" class="btn btn-strava-outline btn-sm" data-hist-strava-resync="${esc(w.id)}" title="Upgrade old text-log activity to native Strava exercises">↻ Re-sync</button>`;
                             }
                             return "";
                           })()}
                           <button type="button" class="btn btn-secondary btn-sm" data-hist-card="${esc(w.id)}" title="Save Body Map Card">📸 Card</button>
                           <button type="button" class="btn btn-secondary btn-sm" data-hist-edit="${esc(w.id)}">Edit</button>
                           <button type="button" class="btn btn-danger btn-sm" data-hist-del="${esc(w.id)}">Delete</button>
                         </div>
                       </div>
                     </div>`
                  : ""
              }
            </div>`;
        })
        .join("");
    };

    const inbodyScanCount = Array.isArray(state.inbodyScans) ? state.inbodyScans.length : 0;
    const subTabBar = `
      <div class="segmented" style="align-self:flex-start">
        <button type="button" data-rep-tab="overview" class="${ui.reportTab === "overview" ? "active" : ""}">Overview</button>
        <button type="button" data-rep-tab="inbody" class="${ui.reportTab === "inbody" ? "active" : ""}">Body &amp; Goal${inbodyScanCount ? ` (${inbodyScanCount})` : ""}</button>
        <button type="button" data-rep-tab="history" class="${ui.reportTab === "history" ? "active" : ""}">History (${allWo.length})</button>
      </div>
    `;

    if (ui.reportTab === "inbody") {
      container.innerHTML = `
        <section class="view-section">
          <div class="flex-between flex-wrap" style="gap:8px">
            ${subTabBar}
          </div>
          <div id="report-inbody-host" class="nutrition-section"></div>
        </section>
      `;
      container.querySelectorAll("[data-rep-tab]").forEach((b) => {
        b.onclick = () => {
          ui.reportTab = b.dataset.repTab;
          if (ui.reportTab !== "overview") pushBackGuard();
          render();
        };
      });
      const host = container.querySelector("#report-inbody-host");
      if (host && window.FitNutritionUI && typeof window.FitNutritionUI.renderInBodyStandalone === "function") {
        window.FitNutritionUI.renderInBodyStandalone(host, getNutritionCtx(), () => render());
      }
      return;
    }

    if (ui.reportTab === "history") {
      container.innerHTML = `
        <section class="view-section">
          <div class="flex-between flex-wrap" style="gap:8px">
            ${subTabBar}
            ${
              hasDemo
                ? `<button class="btn btn-ghost btn-sm" id="btn-clear-demo">Clear Demo</button>`
                : ""
            }
          </div>
          <div class="card">
            <div class="section-header" style="margin-bottom:10px">
              <div>
                <h2 class="section-title">Workout History</h2>
                <p class="section-sub">All completed sessions — tap any workout to view sets &amp; weights</p>
              </div>
            </div>
            <input type="search" class="text-input" id="hist-search-in" placeholder="Filter by session or exercise name..." value="${esc(ui.historySearch || "")}" style="width:100%;margin-bottom:10px"/>
            <div class="history-list" id="hist-list-wrap">${renderHistoryListHtml()}</div>
          </div>
        </section>
      `;
      container.querySelectorAll("[data-rep-tab]").forEach((b) => {
        b.onclick = () => {
          ui.reportTab = b.dataset.repTab;
          if (ui.reportTab === "history") pushBackGuard();
          render();
        };
      });
      const clearDemoH = document.getElementById("btn-clear-demo");
      if (clearDemoH) {
        clearDemoH.onclick = () => {
          state.workoutHistory = state.workoutHistory.filter((w) => !w.isDemo);
          state.weightLog = state.weightLog.filter((w) => !w.isDemo);
          save();
          render();
        };
      }
      const openStravaResyncModal = (woObj, initialRes) => {
        const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
        const existingUrl =
          (initialRes && initialRes.existingUrl) ||
          woObj.stravaUrl ||
          (woObj.stravaActivityId ? `https://www.strava.com/activities/${woObj.stravaActivityId}` : "https://www.strava.com/athlete/training");
        const needsManualConfirm = Boolean(initialRes && initialRes.needsManualDeleteConfirm);
        let statusMsg = (initialRes && initialRes.error) || "";

        const drawModal = () => {
          openModal(
            `
            <div class="modal-header">
              <div class="flex-row" style="gap:8px;align-items:center">
                <span class="strava-badge-icon" aria-hidden="true">S</span>
                <h3 class="modal-title">${esc(isViMode ? "Đồng bộ lại bài tập lên Strava" : "Re-sync with Strava Exercises")}</h3>
              </div>
              <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
            </div>
            <div class="modal-body" style="gap:10px">
              <div class="small muted" style="line-height:1.5">
                ${
                  isViMode
                    ? "Strava không cho phép thêm danh sách bài tập (sets, reps, tạ) vào activity dạng log cũ. Để <strong>không tạo trùng</strong>, hãy làm 2 bước:"
                    : "Strava does not allow attaching structured exercises to an existing text-log activity. To prevent <strong>duplicates</strong>, follow 2 quick steps:"
                }
              </div>
              <div class="card-flat" style="display:flex;flex-direction:column;gap:6px">
                <div class="small"><strong>1.</strong> ${
                  isViMode
                    ? "Mở activity cũ trên Strava và chọn <strong>Delete</strong>."
                    : "Open the old text-log activity on Strava and tap <strong>Delete</strong>."
                }</div>
                <a href="${esc(existingUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm btn-block" style="text-decoration:none;text-align:center">${
                  esc(isViMode ? "Mở activity cũ trên Strava ↗" : "Open Old Activity on Strava ↗")
                }</a>
              </div>
              <div class="card-flat" style="display:flex;flex-direction:column;gap:6px">
                <div class="small"><strong>2.</strong> ${
                  isViMode
                    ? "Quay lại đây bấm nút bên dưới — Fit Me sẽ kiểm tra trên Strava đã xóa rồi mới đẩy bản mới có đủ sets, reps, tạ."
                    : "Return here and tap below — Fit Me verifies the old activity is deleted on Strava before uploading structured exercises."
                }</div>
                ${statusMsg ? `<div class="small" style="color:var(--danger)" id="strava-resync-msg">${esc(statusMsg)}</div>` : ""}
                <button type="button" class="btn btn-strava btn-sm btn-block" id="strava-resync-go">${
                  esc(
                    needsManualConfirm
                      ? isViMode
                        ? "Tôi đã xóa trên Strava — Đồng bộ ngay"
                        : "I Deleted It on Strava — Upload Now"
                      : isViMode
                        ? "↻ Kiểm tra & Đồng bộ bài tập"
                        : "↻ Verify & Upload Exercises"
                  )
                }</button>
              </div>
            </div>
            `,
            (root) => {
              const goBtn = root.querySelector("#strava-resync-go");
              if (goBtn) {
                goBtn.onclick = async () => {
                  goBtn.disabled = true;
                  goBtn.textContent = isViMode ? "Đang kiểm tra Strava..." : "Checking Strava...";
                  const res = await window.FitStravaSync.syncWorkoutToStrava(woObj, getStravaCtx(), {
                    manual: true,
                    forceResync: true,
                    userConfirmedDeleted: needsManualConfirm,
                  });
                  if (res.ok) {
                    closeModal();
                    render();
                  } else if (res.mustDeleteOnStravaFirst) {
                    statusMsg =
                      res.error ||
                      (isViMode
                        ? "Activity cũ vẫn đang còn trên Strava — hãy xóa trên Strava trước."
                        : "Old activity still exists on Strava — please delete it first.");
                    drawModal();
                  } else {
                    statusMsg = res.processing
                      ? isViMode
                        ? "Strava đang xử lý — sẽ tự cập nhật sau ít giây."
                        : "Processing on Strava — will finalize shortly."
                      : res.error || "Re-sync failed";
                    if (res.processing) {
                      closeModal();
                      toast(statusMsg);
                      render();
                    } else {
                      drawModal();
                    }
                  }
                };
              }
            },
            { isDialog: true }
          );
        };
        drawModal();
      };

      const bindHistItems = () => {
        container.querySelectorAll("[data-hist-toggle]").forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.histToggle;
            const opening = ui.expandedHistoryId !== id;
            ui.expandedHistoryId = opening ? id : null;
            render();
            // On expand, verify against Strava whether the linked activity still exists (turns deleted ones back into Sync Strava)
            if (opening && window.FitStravaSync && typeof window.FitStravaSync.checkWorkoutStravaStatus === "function") {
              const woObj = state.workoutHistory.find((x) => x.id === id);
              if (woObj && woObj.stravaActivityId && woObj.source !== "strava" && window.FitStravaSync.getStatus().connected) {
                window.FitStravaSync.checkWorkoutStravaStatus(woObj, getStravaCtx()).then((st) => {
                  if (st && st.cleared) {
                    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
                    toast(
                      isViMode
                        ? "Activity đã bị xóa trên Strava — bạn có thể bấm Sync Strava lại."
                        : "Activity was deleted on Strava — ready to Sync Strava again."
                    );
                    render();
                  }
                });
              }
            }
          };
        });
        container.querySelectorAll("[data-hist-strava]").forEach((b) => {
          b.onclick = async () => {
            if (!window.FitStravaSync) return;
            const woObj = state.workoutHistory.find((x) => x.id === b.dataset.histStrava);
            if (!woObj) return;
            b.disabled = true;
            b.textContent = "Syncing...";
            const res = await window.FitStravaSync.syncWorkoutToStrava(woObj, getStravaCtx(), { manual: true });
            if (!res.ok) {
              toast(
                res.processing
                  ? "Processing on Strava — will finalize automatically"
                  : res.queuedOffline
                    ? "Offline — queued for Strava auto-sync"
                    : `Strava sync failed: ${res.error || "Error"}`
              );
            }
            render();
          };
        });
        container.querySelectorAll("[data-hist-strava-resync]").forEach((b) => {
          b.onclick = async () => {
            if (!window.FitStravaSync) return;
            const woObj = state.workoutHistory.find((x) => x.id === b.dataset.histStravaResync);
            if (!woObj) return;
            b.disabled = true;
            b.textContent = "Checking...";
            const res = await window.FitStravaSync.syncWorkoutToStrava(woObj, getStravaCtx(), {
              manual: true,
              forceResync: true,
            });
            if (res.ok) {
              render();
            } else if (res.mustDeleteOnStravaFirst || res.needsManualDeleteConfirm) {
              render();
              openStravaResyncModal(woObj, res);
            } else {
              toast(
                res.processing
                  ? "Processing on Strava — will finalize automatically"
                  : res.queuedOffline
                    ? "Offline — queued for Strava auto-sync"
                    : `Strava re-sync failed: ${res.error || "Error"}`
              );
              render();
            }
          };
        });
        container.querySelectorAll("[data-hist-card]").forEach((b) => {
          b.onclick = async () => {
            if (!window.BodyMap || !window.BodyMap.shareOrDownloadWorkoutCard) return;
            const woObj = state.workoutHistory.find((x) => x.id === b.dataset.histCard);
            if (!woObj) return;
            b.disabled = true;
            const freq = computeMuscleFrequency([woObj]);
            const exLines = (woObj.entries || []).slice(0, 3).map((en) => {
              const ex = getExerciseById(en.exerciseId);
              const done = (en.sets || []).filter((s) => s.completed !== false && s.tag !== "W");
              return `• ${ex ? ex.name : en.exerciseId} (${done.length} sets)`;
            });
            await window.BodyMap.shareOrDownloadWorkoutCard(
              woObj,
              freq.counts,
              {
                stats: [
                  { label: "Duration", value: Storage.formatDuration(woObj.durationSec) },
                  { label: "Volume", value: Storage.formatWeight(woObj.totalVolume || 0, unit, 0) },
                  { label: "Sets", value: String(woObj.totalSets || 0) },
                ],
                exerciseLines: exLines,
              },
              toast
            );
            b.disabled = false;
          };
        });
        container.querySelectorAll("[data-hist-edit]").forEach((b) => {
          b.onclick = () => openEditWorkoutModal(b.dataset.histEdit);
        });
        container.querySelectorAll("[data-hist-del]").forEach((b) => {
          b.onclick = () => {
            showConfirmModal({
              title: "Delete Workout Log?",
              message: "This removes the workout from your history and reports.",
              confirmText: "Delete",
              danger: true,
              onConfirm: () => {
                state.workoutHistory = state.workoutHistory.filter((w) => w.id !== b.dataset.histDel);
                if (ui.expandedHistoryId === b.dataset.histDel) ui.expandedHistoryId = null;
                save();
                render();
              },
            });
          };
        });
      };
      bindHistItems();
      const hs = document.getElementById("hist-search-in");
      if (hs) {
        hs.oninput = () => {
          ui.historySearch = hs.value;
          const wrap = document.getElementById("hist-list-wrap");
          if (wrap) {
            wrap.innerHTML = renderHistoryListHtml();
            bindHistItems();
          }
        };
      }
      return;
    }

    container.innerHTML = `
      <section class="view-section">
        <div class="flex-between flex-wrap" style="gap:8px">
          ${subTabBar}
        </div>
        <!-- 1. TOTAL -->
        <div class="card">
          <div class="section-header" style="margin-bottom:12px">
            <div>
              <h2 class="section-title">Total</h2>
              <p class="section-sub">Lifetime training summary</p>
            </div>
            ${
              hasDemo
                ? `<button class="btn btn-ghost btn-sm" id="btn-clear-demo">Clear Demo Data</button>`
                : !allWo.length
                ? `<button class="btn btn-secondary btn-sm" id="btn-load-demo">Preview Demo Data</button>`
                : ""
            }
          </div>
          <div class="kpi-grid-4">
            <div class="kpi-card">
              <div class="kpi-label">Workouts</div>
              <div class="kpi-value">${totalCount}</div>
              <div class="kpi-sub">completed</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Time</div>
              <div class="kpi-value">${totalSec ? Storage.formatDuration(totalSec) : "0m"}</div>
              <div class="kpi-sub">total trained</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Volume</div>
              <div class="kpi-value">${Storage.formatWeight(totalVol, unit, 0)}</div>
              <div class="kpi-sub">weight × reps</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Times / Week</div>
              <div class="kpi-value">${perWeek}</div>
              <div class="kpi-sub">avg workouts/wk</div>
            </div>
          </div>
          ${
            totalCardioSec > 0
              ? `<div class="kpi-grid-3" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border)">
                   <div class="kpi-card">
                     <div class="kpi-label">Run / Walk Time</div>
                     <div class="kpi-value">${Storage.formatDuration(totalCardioSec)}</div>
                     <div class="kpi-sub">cardio logged</div>
                   </div>
                   <div class="kpi-card">
                     <div class="kpi-label">Est. Distance</div>
                     <div class="kpi-value">${formatKm(totalCardioKm)}</div>
                     <div class="kpi-sub">speed × time</div>
                   </div>
                   <div class="kpi-card">
                     <div class="kpi-label">Avg Pace</div>
                     <div class="kpi-value">${formatPaceFromKph(avgCardioKph)}</div>
                     <div class="kpi-sub">${avgCardioKph.toFixed(1)} kph avg</div>
                   </div>
                 </div>`
              : ""
          }
        </div>

        <!-- 1b. RUNNING MILEAGE & SHOES -->
        ${
          window.FitHealthHub && typeof window.FitHealthHub.renderRunningMileageCardHtml === "function"
            ? window.FitHealthHub.renderRunningMileageCardHtml(state)
            : ""
        }

        <!-- 2. THIS WEEK (Mon -> Sun, Today min, Weekly avg min) -->
        <div class="card">
          <div class="section-header" style="margin-bottom:10px">
            <div>
              <h2 class="section-title">This Week</h2>
              <p class="section-sub">Mon → Sun • Daily active minutes</p>
            </div>
            <span class="badge badge-accent">${weekTotalMin} min total</span>
          </div>
          <div class="week-chart">
            ${WEEK_DAY_ORDER.map((dayIdx, offset) => {
              const d = DAYS_SHORT[dayIdx];
              const pct = Math.round((dayMins[offset] / maxDayMin) * 100);
              const isToday = offset === todayMonIdx;
              return `
                <div class="week-bar-col ${isToday ? "is-today" : ""}">
                  <span class="week-bar-val">${dayMins[offset] ? dayMins[offset] + "m" : ""}</span>
                  <div class="week-bar-track"><div class="week-bar-fill" style="height:${pct}%"></div></div>
                  <span class="week-bar-day">${d}</span>
                </div>
              `;
            }).join("")}
          </div>
          <div class="kpi-grid-2" style="margin-top:12px">
            <div class="kpi-card">
              <div class="kpi-label">Today (min)</div>
              <div class="kpi-value" style="color:var(--sky)">${todayMin} min</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Weekly Average (min)</div>
              <div class="kpi-value" style="color:var(--accent)">${weeklyAvgMin} min</div>
            </div>
          </div>
        </div>

        <!-- 3. TRAINING FREQUENCY (Body map + Week / Month / Year / Total) -->
        <div class="card">
          <div class="section-header flex-wrap" style="margin-bottom:10px">
            <div>
              <h2 class="section-title">Training Frequency</h2>
              <p class="section-sub">Muscle heatmap built from your workout history</p>
            </div>
            <div class="segmented period-seg">
              ${[
                ["week", "Week"],
                ["month", "Month"],
                ["year", "Year"],
                ["total", "Total"],
                ["custom", "Custom"],
              ]
                .map(
                  ([k, lbl]) =>
                    `<button data-period="${k}" class="${ui.reportPeriod === k ? "active" : ""}">${lbl}</button>`
                )
                .join("")}
            </div>
          </div>
          ${
            ui.reportPeriod === "custom"
              ? `<div class="sb-expand-panel" style="margin-bottom:10px">
                   <div class="flex-between flex-wrap" style="gap:6px;margin-bottom:8px">
                     <div class="flex-row flex-wrap" style="gap:6px;align-items:center">
                       <span class="small muted">Quick:</span>
                       ${[["3", "3M"], ["6", "6M"], ["12", "1Y"], ["24", "2Y"]]
                         .map(([m, lbl]) => `<button type="button" class="focus-select-chip ${ui.reportPreset === m ? "active" : ""}" data-period-preset="${m}">${lbl}</button>`)
                         .join("")}
                       ${ui.reportFrom || ui.reportTo ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px;min-height:24px" id="rep-custom-clear">Clear</button>` : ""}
                     </div>
                     <span class="badge badge-accent">${freqWo.length} workout${freqWo.length === 1 ? "" : "s"}</span>
                   </div>
                   <div class="form-row-2" style="gap:8px">
                     <div class="form-group" style="margin:0">
                       <label class="form-label">From</label>
                       <input type="date" class="text-input" id="rep-from" value="${esc(ui.reportFrom || "")}"/>
                     </div>
                     <div class="form-group" style="margin:0">
                       <label class="form-label">To</label>
                       <input type="date" class="text-input" id="rep-to" value="${esc(ui.reportTo || "")}"/>
                     </div>
                   </div>
                 </div>`
              : ""
          }

          ${
            !hasHistory
              ? `<div class="empty-state" style="margin-bottom:12px">
                   <strong>No history yet for this period</strong>
                   <span>Complete a workout (or tap "Preview Demo Data" above) to light up your body map!</span>
                 </div>`
              : ""
          }

          ${BodyMap.renderBodyMap(counts, { selectedMuscle: ui.selectedMuscle, hasHistory })}
          <div class="mt-8">${selInfo}</div>
          ${recoveryHintHtml}

          ${
            sortedMuscles.length
              ? (() => {
                  const isWeekMode = ui.reportPeriod === "week";
                  let rpeSum = 0;
                  let rpeCount = 0;
                  let wkSetsTotal = 0;
                  if (isWeekMode) {
                    freqWo.forEach((wo) => {
                      (wo.entries || []).forEach((en) => {
                        (en.sets || []).forEach((s) => {
                          if (s.completed === false || s.tag === "W") return;
                          wkSetsTotal += 1;
                          if (Number(s.rpe) > 0) {
                            rpeSum += Number(s.rpe);
                            rpeCount += 1;
                          }
                        });
                      });
                    });
                  }
                  const avgRpe = rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : 0;
                  const needDeload = isWeekMode && (wkSetsTotal >= 80 || (rpeCount >= 5 && avgRpe >= 9.0));
                  const viMode = Boolean(window.FitI18n && window.FitI18n.isVi());
                  const deloadHtml = needDeload
                    ? `<div class="health-wo-alert" style="margin-top:10px">
                         <div class="small">⚠️ <strong>${viMode ? "Cảnh báo quá tải / Deload:" : "Deload / Fatigue Check:"}</strong> ${viMode ? `${wkSetsTotal} hiệp tuần này${avgRpe ? ` • RPE TB ${avgRpe}` : ""}. Cân nhắc giảm 30–40% khối lượng tuần tới để phục hồi hệ thần kinh.` : `${wkSetsTotal} working sets this week${avgRpe ? ` • avg RPE ${avgRpe}` : ""}. Consider reducing volume 30–40% next week to recover CNS.`}</div>
                       </div>`
                    : "";
                  return `
                    ${isWeekMode ? `<div class="small dim" style="margin-top:8px">${viMode ? "Mốc lý tưởng/tuần: <strong>10–20 hiệp/nhóm cơ</strong> (Tăng cơ tối ưu)" : "Weekly target zone: <strong>10–20 sets/muscle</strong> (Hypertrophy MAV)"}</div>` : ""}
                    <div class="muscle-breakdown">
                      ${sortedMuscles
                        .map(([m, val]) => {
                          const pct = Math.round((val / topSets) * 100);
                          const col = BodyMap.getHeatColor(val / topSets, true);
                          const zoneBadge = isWeekMode
                            ? val >= 20
                              ? `<span class="vol-zone-tag vol-zone-high">${viMode ? "Cao" : "High"}</span>`
                              : val >= 10
                                ? `<span class="vol-zone-tag vol-zone-opt">${viMode ? "Tối ưu" : "Optimal"}</span>`
                                : `<span class="vol-zone-tag vol-zone-low">${viMode ? "Thấp" : "Low"}</span>`
                            : "";
                          return `
                            <div class="mb-row">
                              <span class="bold">${esc(m)}</span>
                              <div class="mb-track"><div class="mb-fill" style="width:${pct}%;background:${col}"></div></div>
                              <span class="small muted" style="text-align:right;white-space:nowrap">${val} ${val === 1 ? "set" : "sets"}${zoneBadge}</span>
                            </div>
                          `;
                        })
                        .join("")}
                    </div>
                    ${deloadHtml}
                  `;
                })()
              : ""
          }
        </div>

        <!-- 4. WEIGHT LOG -->
        <div class="card">
          <div class="section-header" style="margin-bottom:10px">
            <div>
              <h2 class="section-title">Weight Log</h2>
              <p class="section-sub">Track body weight progress over time</p>
            </div>
            <button class="btn btn-secondary btn-sm" id="btn-set-goal-wt">Goal: ${state.settings.targetWeight ? Storage.formatWeight(state.settings.targetWeight, unit) : "Set"}</button>
          </div>

          <div class="kpi-grid-2" style="margin-bottom:12px">
            <div class="kpi-card">
              <div class="kpi-label">Current Weight</div>
              <div class="kpi-value">${currentWt != null ? Storage.formatWeight(currentWt, unit) : "—"}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Change from Start</div>
              <div class="kpi-value" style="color:${deltaWt <= 0 ? "var(--accent)" : "var(--orange)"}">${
                weightsSorted.length >= 2 ? `${deltaWt > 0 ? "+" : ""}${Storage.fromKg(deltaWt, unit)} ${unit}` : "—"
              }</div>
            </div>
          </div>

          <form id="weight-form" class="weight-form" style="margin-bottom:12px">
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="wt-val" placeholder="Weight (${unit})"/>
            <input type="date" class="text-input" id="wt-date" value="${Storage.todayIsoDate()}" required/>
            <div class="weight-form-actions">
              <input type="text" class="text-input" id="wt-note" placeholder="Optional note..."/>
              <button type="submit" class="btn btn-primary">Log</button>
            </div>
          </form>

          <div class="card-flat" style="margin-bottom:12px">
            ${renderWeightChartSvg(state.weightLog, unit, state.settings.targetWeight)}
          </div>

          <div class="history-list">
            ${
              weightsSorted.length
                ? weightsSorted
                    .map(
                      (entry) => `
                      <div class="history-item">
                        <div>
                          <strong>${Storage.formatWeight(entry.weight, unit)}</strong>
                          ${entry.isDemo ? '<span class="badge">Demo</span>' : ""}
                          <div class="small muted">${esc(entry.date)}${entry.note ? ` • ${esc(entry.note)}` : ""}</div>
                        </div>
                        <button class="btn btn-ghost btn-sm" data-del-wt="${esc(entry.id)}" title="Delete">✕</button>
                      </div>
                    `
                    )
                    .join("")
                : '<div class="small muted">No weight logs yet. Add your first weigh-in above.</div>'
            }
          </div>
        </div>

        <!-- 5. BODY MEASUREMENTS -->
        ${
          window.FitHealthHub && typeof window.FitHealthHub.renderBodyMeasurementsCardHtml === "function"
            ? window.FitHealthHub.renderBodyMeasurementsCardHtml(state)
            : ""
        }
      </section>
    `;

    if (window.FitHealthHub) {
      window.FitHealthHub.bindRunningMileageEvents(container, getHealthCtx(), () => render());
      window.FitHealthHub.bindBodyMeasurementsEvents(container, getHealthCtx(), () => render());
    }

    container.querySelectorAll("[data-rep-tab]").forEach((b) => {
      b.onclick = () => {
        ui.reportTab = b.dataset.repTab;
        if (ui.reportTab === "history") pushBackGuard();
        render();
      };
    });
    container.querySelectorAll("[data-period]").forEach((b) => {
      b.onclick = () => {
        ui.reportPeriod = b.dataset.period;
        if (ui.reportPeriod === "custom" && !ui.reportFrom && !ui.reportTo) {
          const d = new Date();
          d.setMonth(d.getMonth() - 3);
          ui.reportFrom = d.toISOString().slice(0, 10);
          ui.reportTo = Storage.todayIsoDate();
          ui.reportPreset = "3";
        }
        render();
      };
    });
    container.querySelectorAll("[data-period-preset]").forEach((b) => {
      b.onclick = () => {
        const months = Number(b.dataset.periodPreset) || 3;
        const d = new Date();
        d.setMonth(d.getMonth() - months);
        ui.reportPreset = String(months);
        ui.reportFrom = d.toISOString().slice(0, 10);
        ui.reportTo = Storage.todayIsoDate();
        render();
      };
    });
    const repFromIn = container.querySelector("#rep-from");
    if (repFromIn) repFromIn.onchange = () => { ui.reportPreset = ""; ui.reportFrom = repFromIn.value; render(); };
    const repToIn = container.querySelector("#rep-to");
    if (repToIn) repToIn.onchange = () => { ui.reportPreset = ""; ui.reportTo = repToIn.value; render(); };
    const repClear = container.querySelector("#rep-custom-clear");
    if (repClear) repClear.onclick = () => { ui.reportPreset = ""; ui.reportFrom = ""; ui.reportTo = ""; render(); };
    container.querySelectorAll("[data-muscle]").forEach((el) => {
      el.onclick = () => {
        const m = el.getAttribute("data-muscle");
        ui.selectedMuscle = ui.selectedMuscle === m ? null : m;
        render();
      };
    });

    const loadDemo = document.getElementById("btn-load-demo");
    if (loadDemo) {
      loadDemo.onclick = () => {
        const demo = Defaults.createDemoHistory(state.sessions);
        state.workoutHistory.push(...demo.workouts);
        state.weightLog.push(...demo.weights);
        save();
        render();
      };
    }
    const clearDemo = document.getElementById("btn-clear-demo");
    if (clearDemo) {
      clearDemo.onclick = () => {
        state.workoutHistory = state.workoutHistory.filter((w) => !w.isDemo);
        state.weightLog = state.weightLog.filter((w) => !w.isDemo);
        save();
        render();
      };
    }

    const wtValIn = document.getElementById("wt-val");
    const wtNoteIn = document.getElementById("wt-note");
    const wtDateIn = document.getElementById("wt-date");
    if (wtNoteIn) wtNoteIn.onfocus = () => closeNumpad();
    if (wtDateIn) wtDateIn.onfocus = () => closeNumpad();
    if (wtValIn) {
      wtValIn.onclick = () =>
        openNumpad({
          label: `Body Weight (${unit})`,
          value: wtValIn.value || (currentWt != null ? String(Storage.fromKg(currentWt, unit)) : "70"),
          unitSuffix: unit,
          allowDecimal: true,
          step: 0.5,
          inputEl: wtValIn,
          onDone: (n) => {
            const v = Number(n);
            if (v > 0) wtValIn.value = String(Math.max(20, Math.min(400, v)));
          },
        });
    }
    document.getElementById("weight-form").onsubmit = (e) => {
      e.preventDefault();
      const val = Number(document.getElementById("wt-val").value);
      const date = document.getElementById("wt-date").value || Storage.todayIsoDate();
      const note = document.getElementById("wt-note").value.trim();
      if (!val || val <= 0) return;
      state.weightLog.push({
        id: Storage.uid("wt"),
        date,
        weight: Storage.toKg(val, unit),
        note,
      });
      save();
      render();
    };

    document.getElementById("btn-set-goal-wt").onclick = () => {
      const cur = state.settings.targetWeight ? Storage.fromKg(state.settings.targetWeight, unit) : "";
      showPromptModal({
        title: "Target Weight Goal",
        message: "Leave empty to clear your goal line.",
        label: `Target weight (${unit})`,
        value: cur,
        placeholder: unit === "lb" ? "e.g., 160" : "e.g., 70",
        step: "0.1",
        min: "20",
        allowEmpty: true,
        onConfirm: (trimmed) => {
          if (!trimmed) state.settings.targetWeight = null;
          else if (!isNaN(Number(trimmed)) && Number(trimmed) > 0) state.settings.targetWeight = Storage.toKg(Number(trimmed), unit);
          save();
          render();
        },
      });
    };

    container.querySelectorAll("[data-del-wt]").forEach((b) => {
      b.onclick = () => {
        state.weightLog = state.weightLog.filter((x) => x.id !== b.dataset.delWt);
        save();
        render();
      };
    });
  }

  // =========================================================================
  // 5. LIVE WORKOUT RUNNER (Sets, History Pre-fill, Thumbnail Guide, Replace,
  //    Superset, Enforced Big Rest Overlay w/ Up Next Preview)
  // =========================================================================
  function ensureWorkoutTick() {
    if (ui.workoutTickHandle) clearInterval(ui.workoutTickHandle);
    ui.workoutTickHandle = setInterval(() => {
      if (!ui.activeWorkout) return;
      const elapsed = Math.floor((Date.now() - ui.activeWorkout.startTime) / 1000);
      const clock = document.getElementById("wo-clock");
      if (clock) clock.textContent = Storage.formatClock(elapsed);
      if (ui.workoutMinimized) {
        const bt = document.getElementById("active-banner-timer");
        if (bt) bt.textContent = Storage.formatClock(elapsed);
      }
    }, 1000);
  }

  function buildWorkoutEntry(cfg, sessionId) {
    const ex = getExerciseById(cfg.exerciseId);
    const isRun = isRunningEx(ex);
    const isTread = isTreadmillEx(ex);
    const rDef = isRun ? getRunningDefaults(ex) : null;
    const isTimer = isRun || (ex ? ex.countType === "timer" : typeof cfg.targetSec === "number");
    const lastSets = getLastSetsForExercise(cfg.exerciseId, sessionId);
    const setsCount = Math.max(1, Number(cfg.sets) || (lastSets ? lastSets.length : (isRun ? 1 : 3)));
    const hasConfiguredWeights = Array.isArray(cfg.setWeights) && cfg.setWeights.length > 0;
    const hasConfiguredReps = Array.isArray(cfg.setReps) && cfg.setReps.length > 0;
    const hasConfiguredSecs = Array.isArray(cfg.setSecs) && cfg.setSecs.length > 0;

    const sets = Array.from({ length: setsCount }, (_, i) => {
      const prev = lastSets ? lastSets[i] || lastSets[lastSets.length - 1] : null;
      const cfgSetWt = hasConfiguredWeights && cfg.setWeights[i] != null ? Number(cfg.setWeights[i]) : null;
      const startWeight =
        cfgSetWt != null
          ? cfgSetWt
          : prev && prev.weight != null
          ? prev.weight
          : cfg.targetWeight || 0;
      if (isRun) {
        const cfgSpeed = Array.isArray(cfg.setSpeeds) && cfg.setSpeeds[i] != null ? Number(cfg.setSpeeds[i]) : null;
        const cfgIncline = Array.isArray(cfg.setInclines) && cfg.setInclines[i] != null ? Number(cfg.setInclines[i]) : null;
        const cfgSec = hasConfiguredSecs && cfg.setSecs[i] != null ? Number(cfg.setSecs[i]) : null;
        const startSpeed = cfgSpeed != null ? cfgSpeed : (cfg.targetSpeedKph != null ? Number(cfg.targetSpeedKph) : (prev && prev.speedKph != null ? prev.speedKph : rDef.speedKph));
        const startIncline = isTread ? (cfgIncline != null ? cfgIncline : (cfg.targetInclinePct != null ? Number(cfg.targetInclinePct) : (prev && prev.inclinePct != null ? prev.inclinePct : rDef.inclinePct))) : undefined;
        const startSec = cfgSec != null ? cfgSec : (cfg.targetSec || (prev && prev.durationSec) || rDef.sec);
        return {
          durationSec: startSec,
          weight: 0,
          speedKph: startSpeed,
          ...(isTread ? { inclinePct: startIncline } : {}),
          prev: prev ? { durationSec: prev.durationSec, speedKph: prev.speedKph, inclinePct: prev.inclinePct } : null,
          completed: false,
        };
      }
      if (isTimer) {
        const cfgSetSec = hasConfiguredSecs && cfg.setSecs[i] != null ? Number(cfg.setSecs[i]) : null;
        const startSec =
          cfgSetSec != null
            ? cfgSetSec
            : prev && prev.durationSec
            ? prev.durationSec
            : cfg.targetSec || 45;
        return {
          durationSec: startSec,
          weight: startWeight,
          prev: prev ? { durationSec: prev.durationSec, weight: prev.weight || 0 } : null,
          completed: false,
        };
      }
      const cfgSetRep = hasConfiguredReps && cfg.setReps[i] != null ? Number(cfg.setReps[i]) : null;
      const startRep =
        cfgSetRep != null
          ? cfgSetRep
          : prev && prev.reps
          ? prev.reps
          : cfg.targetReps || 10;
      return {
        reps: startRep,
        weight: startWeight,
        prev: prev ? { reps: prev.reps, weight: prev.weight || 0 } : null,
        completed: false,
      };
    });

    return {
      exerciseId: cfg.exerciseId,
      countType: isTimer ? "timer" : "reps",
      restSec: cfg.restSec ?? 60,
      supersetGroup: cfg.supersetGroup || null,
      supersetRestSec: cfg.supersetRestSec != null ? Number(cfg.supersetRestSec) : undefined,
      sets,
    };
  }

  function startQuickWorkoutWithExercise(ex) {
    if (!ex) return;
    const isRun = isRunningEx(ex);
    const rDef = getRunningDefaults(ex);
    const cfg = isRun
      ? {
          exerciseId: ex.id,
          sets: 1,
          targetSec: rDef.sec,
          targetSpeedKph: rDef.speedKph,
          ...(isTreadmillEx(ex) ? { targetInclinePct: rDef.inclinePct } : {}),
          restSec: 60,
        }
      : {
          exerciseId: ex.id,
          sets: 3,
          targetReps: ex.countType === "timer" ? undefined : 10,
          targetSec: ex.countType === "timer" ? 45 : undefined,
          targetWeight: 0,
          restSec: 60,
        };
    if (ui.activeWorkout) {
      ui.activeWorkout.entries.push(buildWorkoutEntry(cfg, ui.activeWorkout.sessionId));
      ui.workoutMinimized = false;
      persistActiveWorkout();
      renderWorkoutOverlay({ focusExIdx: ui.activeWorkout.entries.length - 1 });
      updateActiveBanner();
      return;
    }
    stopRestTimer();
    stopSetTimer();
    ui.activeWorkout = {
      sessionId: "quick-workout",
      sessionName: "Quick Exercise",
      focusAreas: ex.focusArea ? [ex.focusArea] : ["Full Body"],
      startTime: Date.now(),
      restBetweenExSec: 60,
      warmup: { skipped: true, drills: [] },
      cooldown: { skipped: true, drills: [] },
      entries: [buildWorkoutEntry(cfg, "quick-workout")],
    };
    ui.workoutMinimized = false;
    pushBackGuard();
    persistActiveWorkout();
    ensureWorkoutTick();
    renderWorkoutOverlay({ focusExIdx: 0 });
    updateActiveBanner();
  }

  function openQuickStandaloneExercisePicker() {
    let q = "";
    const drawList = (root) => {
      const list = root.querySelector("#qse-list");
      if (!list) return;
      const ql = q.trim().toLowerCase();
      const hits = allExercises()
        .filter((e) => !e.isWarmup && !e.isStretch)
        .filter((e) => {
          if (!ql) return true;
          return (
            (e.name || "").toLowerCase().includes(ql) ||
            (e.focusArea || "").toLowerCase().includes(ql) ||
            (e.equipment || "").toLowerCase().includes(ql)
          );
        })
        .slice(0, 60);
      list.innerHTML = hits.length
        ? hits
            .map(
              (e) => `
              <button type="button" class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-qse-pick="${esc(e.id)}">
                <div class="thumb-mini">${Illu.renderThumb(e)}</div>
                <div style="min-width:0;flex:1">
                  <strong>${esc(e.name)}</strong>
                  <div class="small muted">${esc(e.focusArea)} • ${esc(e.equipment)} • ${isRunningEx(e) ? "Run/Walk" : e.countType === "timer" ? "Timer" : "Reps"}</div>
                </div>
                <span class="badge badge-accent">${ui.activeWorkout ? "+ Add" : "Start"}</span>
              </button>`
            )
            .join("")
        : '<div class="empty-state">No matching exercises found.</div>';
      list.querySelectorAll("[data-qse-pick]").forEach((b) => {
        b.onclick = () => {
          const ex = getExerciseById(b.dataset.qsePick);
          closeModal();
          startQuickWorkoutWithExercise(ex);
        };
      });
    };
    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${ui.activeWorkout ? "Add Extra Exercise" : "Quick Exercise"}</h3>
          <p class="small muted" style="margin:2px 0 0">${ui.activeWorkout ? `Add straight into "${esc(ui.activeWorkout.sessionName)}"` : "Train 1+ extra exercises today without creating a session"}</p>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        <div class="search-wrap picker-search-wrap">
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" class="text-input search-input" id="qse-search" placeholder="Search exercise, muscle, cardio..."/>
        </div>
        <div class="history-list" id="qse-list"></div>
      </div>
      `,
      (root) => {
        const sIn = root.querySelector("#qse-search");
        if (sIn) {
          sIn.oninput = () => {
            q = sIn.value;
            drawList(root);
          };
          setTimeout(() => sIn.focus(), 60);
        }
        drawList(root);
      }
    );
  }

  function getWorkoutAdvisoryData(wo) {
    if (!wo) return { hasAny: false, readyHtml: "", ibHtml: "", summaryText: "" };
    const readyHtml = window.FitHealthHub ? window.FitHealthHub.renderWorkoutReadinessBannerHtml(state) : "";
    const sessMeta = getSessionById(wo.sessionId) || { name: wo.sessionName };
    const ibHtml = window.FitNutritionUI ? window.FitNutritionUI.renderWorkoutAlertsBannerHtml(state, sessMeta) : "";
    if (!readyHtml && !ibHtml) return { hasAny: false, readyHtml: "", ibHtml: "", summaryText: "" };

    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
    const fmtArea = (id) =>
      String(id || "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    const summaryParts = [];
    const hLog = state.healthLogs && state.healthLogs[Storage.todayIsoDate()];
    if (hLog) {
      if (Array.isArray(hLog.soreness) && hLog.soreness.length) {
        const names = hLog.soreness.slice(0, 2).map(fmtArea).join(", ");
        summaryParts.push(`🩹 ${names}${hLog.soreness.length > 2 ? ` +${hLog.soreness.length - 2}` : ""}`);
      } else if (hLog.readiness != null && hLog.readiness <= 2) {
        summaryParts.push(`😴 ${isViMode ? "Sẵn sàng thấp" : "Low readiness"} (${hLog.readiness}/5)`);
      }
    }
    const ibSummary = state.nutrition && state.nutrition.latestInbodySummary;
    if (ibHtml && ibSummary && window.FitInBodyEngine && typeof window.FitInBodyEngine.getAlertsForWorkout === "function") {
      const rel = window.FitInBodyEngine.getAlertsForWorkout(ibSummary, sessMeta);
      if (rel.length) {
        summaryParts.push(`🩺 ${rel.length} ${isViMode ? "lưu ý InBody" : `InBody tip${rel.length > 1 ? "s" : ""}`}`);
      }
    }
    return {
      hasAny: true,
      readyHtml,
      ibHtml,
      summaryText: summaryParts.join(" · ") || (isViMode ? "Lưu ý buổi tập" : "Session notes"),
    };
  }

  function openWorkoutAdvisorySheet(wo, isInitialBrief = false) {
    const data = getWorkoutAdvisoryData(wo);
    if (!data.hasAny) return;
    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
    const ack = () => {
      if (wo) {
        wo.advisoryAcked = true;
        persistActiveWorkout();
      }
      closeModal();
    };
    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${isInitialBrief ? (isViMode ? "⚡ Lưu ý trước khi tập" : "⚡ Before You Start") : (isViMode ? "🩺 Lưu ý buổi tập" : "🩺 Session Notes & Warnings")}</h3>
          <div class="small muted">${esc(wo.sessionName)}</div>
        </div>
        <button type="button" class="icon-btn" id="wo-adv-close" aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:10px">
        ${data.readyHtml}
        ${data.ibHtml}
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-primary btn-block" id="wo-adv-ack">${
          isInitialBrief
            ? isViMode
              ? "✓ Đã hiểu, Bắt đầu tập"
              : "✓ Got it, Let's Train"
            : isViMode
              ? "Đóng"
              : "Done"
        }</button>
      </div>
      `,
      (root) => {
        const ackBtn = root.querySelector("#wo-adv-ack");
        if (ackBtn) ackBtn.onclick = ack;
        const xBtn = root.querySelector("#wo-adv-close");
        if (xBtn) xBtn.onclick = ack;
      }
    );
  }

  function startWorkout(sessionId) {
    const sess = getSessionById(sessionId);
    if (!sess) return;
    const launch = () => {
      stopRestTimer();
      stopSetTimer();
      const focusAreas = getSessionFocusAreas(sess);
      const wuList = Array.isArray(sess.warmup) && sess.warmup.length ? sess.warmup : getCombinedDrillsForFocus(focusAreas, "warmup");
      const cdList = Array.isArray(sess.cooldown) && sess.cooldown.length ? sess.cooldown : getCombinedDrillsForFocus(focusAreas, "cooldown");
      ui.activeWorkout = {
        sessionId: sess.id,
        sessionName: sess.name,
        focusAreas,
        startTime: Date.now(),
        restBetweenExSec: sess.restBetweenExSec ?? 90,
        warmup: { skipped: false, drills: wuList.map((d) => ({ ...d, completed: false })) },
        cooldown: { skipped: false, drills: cdList.map((d) => ({ ...d, completed: false })) },
        entries: sess.exercises.map((cfg) => buildWorkoutEntry(cfg, sess.id)),
      };
      ui.workoutMinimized = false;
      ui.woAdvisoryOpen = false;
      ui.woAdvisoryDismissed = false;
      // Auto-expand the first exercise (and its superset group if any) for zero-friction logging
      ui.woExpandedEx = {};
      if (ui.activeWorkout.entries.length > 0) {
        ui.woExpandedEx[0] = true;
        const firstSs = ui.activeWorkout.entries[0].supersetGroup;
        if (firstSs) {
          ui.activeWorkout.entries.forEach((en, idx) => {
            if (en.supersetGroup === firstSs) ui.woExpandedEx[idx] = true;
          });
        }
      }
      pushBackGuard();
      persistActiveWorkout();
      ensureWorkoutTick();
      if (Audio && typeof Audio.startKeepAlive === "function") {
        Audio.startKeepAlive({ title: sess.name, artist: "Fit Me • Active Workout" });
      }
      renderWorkoutOverlay();
      updateActiveBanner();
      if (!ui.activeWorkout.advisoryAcked && getWorkoutAdvisoryData(ui.activeWorkout).hasAny) {
        openWorkoutAdvisorySheet(ui.activeWorkout, true);
      }
    };
    if (ui.activeWorkout) {
      showConfirmModal({
        title: "Replace Active Workout?",
        message: `"${ui.activeWorkout.sessionName}" is still in progress. Start "${sess.name}" instead?`,
        confirmText: "Replace",
        danger: true,
        onConfirm: launch,
      });
      return;
    }
    launch();
  }

  // Computes what comes next (handles same-exercise sets, superset rotation, next exercise, or done)
  function computeUpNext(wo, exIdx, setIdx) {
    const current = wo.entries[exIdx];
    if (!current) return { type: "done" };

    // 1. Superset rotation: check if another exercise in the same superset has an unfinished set at this round
    if (current.supersetGroup) {
      const groupIndices = wo.entries
        .map((e, i) => (e.supersetGroup === current.supersetGroup ? i : -1))
        .filter((i) => i >= 0);
      const pos = groupIndices.indexOf(exIdx);

      // Next partner exercise in the SAME round
      for (let step = 1; step < groupIndices.length; step++) {
        const partnerIdx = groupIndices[(pos + step) % groupIndices.length];
        const partner = wo.entries[partnerIdx];
        if (partner.sets[setIdx] && !partner.sets[setIdx].completed) {
          return {
            type: "superset",
            exIdx: partnerIdx,
            setIdx,
            isBetweenEx: false,
            restSec: Number(current.supersetRestSec ?? wo.supersetRestSec ?? 15),
            label: `SUPERSET ${current.supersetGroup} • NEXT EXERCISE`,
          };
        }
      }

      // Otherwise full round finished -> rest and jump back to first unfinished set in superset
      for (const gi of groupIndices) {
        const sIdx = wo.entries[gi].sets.findIndex((s) => !s.completed);
        if (sIdx >= 0) {
          return {
            type: "set",
            exIdx: gi,
            setIdx: sIdx,
            isBetweenEx: false,
            restSec: current.restSec ?? 60,
            label: `SUPERSET ${current.supersetGroup} • NEXT ROUND`,
          };
        }
      }
    }

    // 2. Next unfinished set of the same exercise
    const nextSetSame = current.sets.findIndex((s, i) => i > setIdx && !s.completed);
    if (nextSetSame >= 0) {
      return {
        type: "set",
        exIdx,
        setIdx: nextSetSame,
        isBetweenEx: false,
        restSec: current.restSec ?? 60,
        label: `UP NEXT • SET ${nextSetSame + 1}`,
      };
    }
    const anyLeftSame = current.sets.findIndex((s) => !s.completed);
    if (anyLeftSame >= 0) {
      return {
        type: "set",
        exIdx,
        setIdx: anyLeftSame,
        isBetweenEx: false,
        restSec: current.restSec ?? 60,
        label: `UP NEXT • SET ${anyLeftSame + 1}`,
      };
    }

    // 3. Exercise finished -> move to next unfinished exercise (use restBetweenExSec!)
    for (let i = exIdx + 1; i < wo.entries.length; i++) {
      const sIdx = wo.entries[i].sets.findIndex((s) => !s.completed);
      if (sIdx >= 0) {
        return {
          type: "exercise",
          exIdx: i,
          setIdx: sIdx,
          isBetweenEx: true,
          restSec: wo.restBetweenExSec ?? 90,
          label: "NEXT EXERCISE",
        };
      }
    }
    for (let i = 0; i < exIdx; i++) {
      const sIdx = wo.entries[i].sets.findIndex((s) => !s.completed);
      if (sIdx >= 0) {
        return {
          type: "exercise",
          exIdx: i,
          setIdx: sIdx,
          isBetweenEx: true,
          restSec: wo.restBetweenExSec ?? 90,
          label: "NEXT EXERCISE",
        };
      }
    }

    return { type: "done" };
  }

  function startRestTimer(seconds, upNext = null) {
    stopRestTimer();
    const secs = Math.max(0, Number(seconds) || 0);
    if (secs <= 0) {
      renderWorkoutOverlay();
      return;
    }
    const endsAt = Date.now() + secs * 1000;
    const wo = ui.activeWorkout;
    const nextExObj =
      wo && upNext && upNext.exIdx != null && wo.entries[upNext.exIdx]
        ? getExerciseById(wo.entries[upNext.exIdx].exerciseId)
        : null;
    const nextName = nextExObj ? nextExObj.name : (wo && wo.sessionName) || "Next Set";

    if (Audio && typeof Audio.startKeepAlive === "function") {
      Audio.startKeepAlive({
        title: `Rest ${Storage.formatClock(secs)} — ${nextName}`,
        artist: (upNext && upNext.label) || "Fit Me",
        duration: secs,
        position: 0,
      });
    }

    let lastRestSec = secs;
    const syncRestClock = () => {
      if (!ui.restTimer) return;
      const rem = Math.max(0, Math.ceil((ui.restTimer.endsAt - Date.now()) / 1000));
      const changed = rem !== lastRestSec;
      ui.restTimer.remaining = rem;
      lastRestSec = rem;
      updateRestOverlayTick();
      if (Audio && typeof Audio.updateMediaSession === "function") {
        Audio.updateMediaSession({
          title: `Rest ${Storage.formatClock(rem)} — ${nextName}`,
          artist: (upNext && upNext.label) || "Fit Me",
          duration: ui.restTimer.total,
          position: Math.max(0, ui.restTimer.total - rem),
        });
      }
      if (changed && rem > 0 && state.settings.soundEnabled) {
        if (rem <= 5) Audio.playCountdownTick(rem);
        else if (typeof Audio.playRunTick === "function") Audio.playRunTick(false);
      }
      if (rem <= 0) {
        const focusExIdx = ui.restTimer.upNext && ui.restTimer.upNext.exIdx != null ? ui.restTimer.upNext.exIdx : ui.lastFocusExIdx;
        stopRestTimer();
        if (state.settings.soundEnabled) Audio.playGo();
        notifyIfEnabled("Rest Complete! 💪", `Up next: ${nextName}`, { tag: "fitme-timer-done", renotify: true });
        renderWorkoutOverlay({ focusExIdx });
      }
    };

    ui.restTimer = { remaining: secs, total: secs, endsAt, upNext, handle: null, syncFn: syncRestClock };
    getActiveTimerResumeHandlers().add(syncRestClock);
    ui.restTimer.handle = setInterval(syncRestClock, 500);
    renderWorkoutOverlay();
  }

  function updateRestOverlayTick() {
    if (!ui.restTimer) return;
    const t = ui.restTimer;
    const timeEl = document.getElementById("rest-time-big");
    if (timeEl) timeEl.textContent = Storage.formatClock(t.remaining);
    const ring = document.getElementById("rest-ring-fg");
    if (ring) {
      const circ = 2 * Math.PI * 98;
      const frac = Math.max(0, Math.min(1, t.remaining / Math.max(1, t.total)));
      ring.style.strokeDashoffset = String(circ * (1 - frac));
    }
  }

  function stopRestTimer() {
    if (ui.restTimer && ui.restTimer.handle) clearInterval(ui.restTimer.handle);
    if (ui.restTimer && ui.restTimer.syncFn) getActiveTimerResumeHandlers().delete(ui.restTimer.syncFn);
    ui.restTimer = null;
  }

  function stopSetTimer() {
    if (ui.setTimer && ui.setTimer.handle) clearInterval(ui.setTimer.handle);
    ui.setTimer = null;
  }

  function toggleSetTimer(exIdx, setIdx) {
    if (ui.setTimer && ui.setTimer.exIdx === exIdx && ui.setTimer.setIdx === setIdx) {
      stopSetTimer();
      renderWorkoutOverlay();
      return;
    }
    stopSetTimer();
    openHandsFreeSetTimer(exIdx, setIdx);
  }

  // Full-screen hands-free Set Timer with Get Ready countdown, Wake Lock, Vibration & Audio alert
  const SET_TIMER_PREP_KEY = "fit_me_set_timer_prep_sec";
  function getSetTimerPrepSec() {
    try {
      const raw = localStorage.getItem(SET_TIMER_PREP_KEY);
      if (raw === null || raw === "") return 5;
      const v = Number(raw);
      if (v === 0 || v === 5 || v === 10) return v;
    } catch {}
    return 5;
  }

  function openHandsFreeSetTimer(exIdx, setIdx, prepOverride) {
    const wo = ui.activeWorkout;
    if (!wo || !wo.entries[exIdx] || !wo.entries[exIdx].sets[setIdx]) return;
    const entry = wo.entries[exIdx];
    const st = entry.sets[setIdx];
    const ex = getExerciseById(entry.exerciseId);
    const workSecs = Math.max(5, Number(st.durationSec) || 45);
    let prepSecs = prepOverride != null ? prepOverride : getSetTimerPrepSec();
    let phase = prepSecs > 0 ? "prep" : "work"; // prep | work
    let remaining = phase === "prep" ? prepSecs : workSecs;
    let total = remaining;
    let phaseEndsAt = Date.now() + remaining * 1000;
    let paused = false;
    let wake = null;

    const reqWake = () => {
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request("screen").then((w) => (wake = w)).catch(() => {});
      }
    };
    reqWake();
    pushBackGuard();
    if (Audio && typeof Audio.startKeepAlive === "function") {
      Audio.startKeepAlive({ title: `${ex ? ex.name : "Set Timer"} — Set ${setIdx + 1}`, artist: "Fit Me", duration: total, position: 0 });
    }
    if (state.settings.soundEnabled) {
      if (phase === "work") Audio.playGo();
      else if (phase === "prep" && remaining <= 5) Audio.playCountdownTick(remaining);
    }

    const cleanup = () => {
      if (handle) clearInterval(handle);
      handle = null;
      getActiveTimerResumeHandlers().delete(tick);
      try { if (wake) wake.release(); } catch {}
      const old = document.getElementById("set-hf-root");
      if (old) old.remove();
      syncBodyScrollLock();
    };

    const completeSet = () => {
      cleanup();
      entry.sets[setIdx].completed = true;
      persistActiveWorkout();
      if (state.settings.soundEnabled) Audio.playTimerDone();
      notifyIfEnabled("Set Complete! ✓", `${ex ? ex.name : "Timer"} — Set ${setIdx + 1} done`, { tag: "fitme-timer-done", renotify: true });
      try { if (navigator.vibrate) navigator.vibrate([260, 120, 260, 120, 320]); } catch {}
      const upNext = computeUpNext(wo, exIdx, setIdx);
      if (upNext.type === "done") {
        toast("All sets complete! Tap Finish to save.");
        renderWorkoutOverlay({ focusExIdx: exIdx });
      } else {
        startRestTimer(upNext.restSec, upNext);
      }
    };

    const circ = 2 * Math.PI * 98;
    const draw = () => {
      let root = document.getElementById("set-hf-root");
      if (!root) {
        root = document.createElement("div");
        root.id = "set-hf-root";
        root.className = "guided-root";
        document.body.appendChild(root);
      }
      const frac = Math.max(0, Math.min(1, remaining / Math.max(1, total)));
      const kicker = phase === "prep" ? "GET READY" : `SET ${setIdx + 1}/${entry.sets.length} • HOLD / GO`;
      root.innerHTML = `
        <div class="guided-sheet mode-${phase}">
          <div class="guided-top">
            <button type="button" class="btn btn-ghost btn-sm" id="shf-exit">✕ Exit</button>
            <div class="guided-progress-label">Set ${setIdx + 1}/${entry.sets.length}</div>
            <div class="guided-total">${Storage.formatSecs(workSecs)}</div>
          </div>
          <div class="guided-bar"><span style="width:${(phase === "work" ? ((total - remaining) / Math.max(1, total)) * 100 : 0).toFixed(1)}%"></span></div>
          <div class="guided-center">
            <div class="guided-kicker">${esc(kicker)}</div>
            <div class="rest-ring-wrap">
              <svg viewBox="0 0 224 224" class="rest-ring-svg">
                <circle cx="112" cy="112" r="98" class="rest-ring-bg"/>
                <circle cx="112" cy="112" r="98" class="rest-ring-fg" id="shf-ring" style="stroke-dasharray:${circ.toFixed(1)};stroke-dashoffset:${(circ * (1 - frac)).toFixed(1)}"/>
              </svg>
              <div class="rest-ring-center">
                <div class="rest-time-big" id="shf-time">${Storage.formatClock(remaining)}</div>
                <div class="rest-time-sub">${phase === "prep" ? "Get into position" : "of " + esc(Storage.formatSecs(workSecs))}</div>
              </div>
            </div>
            <div class="guided-drill">
              <div class="guided-thumb">${ex ? Illu.renderThumb(ex) : ""}</div>
              <div class="guided-drill-info">
                <strong>${esc(ex ? ex.name : entry.exerciseId)}</strong>
                <div class="small muted">${phase === "prep" ? "Get ready — timer starts automatically" : "Hands-free • Alarm & vibrate when done"}</div>
              </div>
            </div>
            ${
              phase === "prep"
                ? `<div class="flex-row" style="gap:6px;margin-top:8px;justify-content:center;flex-wrap:wrap">
                    <span class="small dim">Prep:</span>
                    ${[0, 5, 10]
                      .map(
                        (s) =>
                          `<button type="button" class="filter-chip ${prepSecs === s ? "active" : ""}" data-shf-prep="${s}">${s === 0 ? "Off" : `${s}s`}</button>`
                      )
                      .join("")}
                  </div>`
                : `<div class="flex-row" style="gap:8px;margin-top:8px;justify-content:center">
                    <button type="button" class="btn btn-secondary btn-sm" id="shf-minus">−15s</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="shf-plus">+15s</button>
                  </div>`
            }
          </div>
          <div class="guided-controls">
            <button type="button" class="btn btn-secondary guided-ctl" id="shf-restart">↺ Restart</button>
            <button type="button" class="btn btn-primary guided-ctl guided-main" id="shf-pause">${paused ? "▶ Resume" : "⏸ Pause"}</button>
            <button type="button" class="btn btn-secondary guided-ctl" id="shf-skip">${phase === "prep" ? "Start Now →" : "Done ✓"}</button>
          </div>
        </div>
      `;

      root.querySelector("#shf-exit").onclick = () => {
        cleanup();
        renderWorkoutOverlay({ focusExIdx: exIdx });
      };
      root.querySelector("#shf-restart").onclick = () => {
        phase = prepSecs > 0 ? "prep" : "work";
        remaining = phase === "prep" ? prepSecs : workSecs;
        total = remaining;
        phaseEndsAt = Date.now() + remaining * 1000;
        paused = false;
        draw();
      };
      root.querySelector("#shf-skip").onclick = () => {
        if (phase === "prep") {
          phase = "work";
          remaining = workSecs;
          total = workSecs;
          phaseEndsAt = Date.now() + workSecs * 1000;
          if (state.settings.soundEnabled) Audio.playGo();
          draw();
        } else {
          completeSet();
        }
      };
      const pauseBtn = root.querySelector("#shf-pause");
      if (pauseBtn) {
        pauseBtn.onclick = () => {
          paused = !paused;
          if (!paused) phaseEndsAt = Date.now() + remaining * 1000;
          draw();
        };
      }
      const minus = root.querySelector("#shf-minus");
      if (minus) minus.onclick = () => { remaining = Math.max(1, remaining - 15); phaseEndsAt = Date.now() + remaining * 1000; draw(); };
      const plus = root.querySelector("#shf-plus");
      if (plus) plus.onclick = () => { remaining += 15; total = Math.max(total, remaining); phaseEndsAt = Date.now() + remaining * 1000; draw(); };
      root.querySelectorAll("[data-shf-prep]").forEach((pb) => {
        pb.onclick = () => {
          const val = Number(pb.dataset.shfPrep);
          try { localStorage.setItem(SET_TIMER_PREP_KEY, String(val)); } catch {}
          cleanup();
          openHandsFreeSetTimer(exIdx, setIdx, val);
        };
      });
      syncBodyScrollLock();
    };

    let lastSetSec = remaining;
    const tick = () => {
      if (paused) return;
      if (document.visibilityState === "visible") reqWake();
      const now = Date.now();
      if (phaseEndsAt <= now) {
        const overshoot = now - phaseEndsAt;
        if (phase === "prep") {
          phase = "work";
          total = workSecs;
          phaseEndsAt = Date.now() + workSecs * 1000 - overshoot;
          remaining = Math.max(0, Math.ceil((phaseEndsAt - Date.now()) / 1000));
          if (remaining <= 0) {
            completeSet();
            return;
          }
          if (state.settings.soundEnabled && overshoot < 1500) Audio.playGo();
          try { if (navigator.vibrate) navigator.vibrate(140); } catch {}
          draw();
          return;
        } else {
          completeSet();
          return;
        }
      }
      const nextRem = Math.max(0, Math.ceil((phaseEndsAt - now) / 1000));
      const changed = nextRem !== lastSetSec;
      remaining = nextRem;
      lastSetSec = nextRem;
      if (changed && remaining > 0 && state.settings.soundEnabled) {
        if (remaining <= 5) Audio.playCountdownTick(remaining);
        else if (typeof Audio.playRunTick === "function") Audio.playRunTick(phase === "work");
      }
      if (Audio && typeof Audio.updateMediaSession === "function") {
        Audio.updateMediaSession({
          title: `${phase === "prep" ? "Get Ready" : ex ? ex.name : "Hold"} ${Storage.formatClock(remaining)}`,
          artist: `Fit Me • Set ${setIdx + 1}/${entry.sets.length}`,
          duration: total,
          position: Math.max(0, total - remaining),
        });
      }
      const tEl = document.getElementById("shf-time");
      if (tEl) tEl.textContent = Storage.formatClock(remaining);
      const rEl = document.getElementById("shf-ring");
      if (rEl) {
        const frac = Math.max(0, Math.min(1, remaining / Math.max(1, total)));
        rEl.style.strokeDashoffset = String(circ * (1 - frac));
      }
      const bar = document.querySelector("#set-hf-root .guided-bar span");
      if (bar && phase === "work") {
        bar.style.width = `${(((total - remaining) / Math.max(1, total)) * 100).toFixed(1)}%`;
      }
    };

    getActiveTimerResumeHandlers().add(tick);
    draw();
    let handle = setInterval(tick, 500);
  }

  // Replace / Add Warm-Up or Stretch drill mid-workout & save to session (#5)
  function openReplaceDrillModal(phaseKey, drillIdx = null) {
    const wo = ui.activeWorkout;
    if (!wo || !wo[phaseKey]) return;
    const isWarmup = phaseKey === "warmup";
    const catalog = isWarmup ? Defaults.ALL_WARMUPS : Defaults.ALL_STRETCHES;
    const existingDrill = drillIdx != null ? wo[phaseKey].drills[drillIdx] : null;
    let q = "";
    let saveToSession = true;

    function applyDrill(item) {
      const enriched = { ...Defaults.enrichDrill(item, phaseKey), completed: false };
      if (drillIdx != null) wo[phaseKey].drills[drillIdx] = enriched;
      else wo[phaseKey].drills.push(enriched);
      persistActiveWorkout();

      if (saveToSession) {
        const sess = getSessionById(wo.sessionId);
        if (sess) {
          if (!Array.isArray(sess[phaseKey])) sess[phaseKey] = [];
          const clean = { ...enriched };
          delete clean.completed;
          if (drillIdx != null && sess[phaseKey][drillIdx]) sess[phaseKey][drillIdx] = clean;
          else if (drillIdx != null && existingDrill) {
            const matchIdx = sess[phaseKey].findIndex((d) => d.name === existingDrill.name);
            if (matchIdx >= 0) sess[phaseKey][matchIdx] = clean;
            else sess[phaseKey].push(clean);
          } else {
            sess[phaseKey].push(clean);
          }
          save();
        }
      }
      closeModal();
      renderWorkoutOverlay();
    }

    function renderHits(root) {
      const list = root.querySelector("#rep-drill-list");
      if (!list) return;
      const hits = catalog.filter(
        (d) => !q || `${d.name} ${d.focusArea || ""} ${d.tip || ""}`.toLowerCase().includes(q)
      );
      list.innerHTML = hits.length
        ? hits
            .map((raw, ci) => {
              const d = Defaults.enrichDrill(raw, phaseKey);
              const fake = { name: d.name, focusArea: d.focusArea, equipment: d.equipment, pattern: d.pattern };
              return `
                <button type="button" class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-pick-drill="${catalog.indexOf(raw)}">
                  <div class="thumb-mini">${Illu.renderThumb(fake)}</div>
                  <div style="min-width:0;flex:1">
                    <strong>${esc(d.name)}</strong>
                    <div class="small muted">${d.durationSec || 40}s • ${esc(d.tip || "")}</div>
                  </div>
                  <span class="badge badge-accent">${drillIdx != null ? "Swap" : "+ Add"}</span>
                </button>`;
            })
            .join("")
        : '<div class="small muted">No matching drills found.</div>';

      list.querySelectorAll("[data-pick-drill]").forEach((btn) => {
        btn.onclick = () => {
          const item = JSON.parse(JSON.stringify(catalog[Number(btn.dataset.pickDrill)]));
          applyDrill(item);
        };
      });
    }

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">${drillIdx != null ? "Replace" : "Add"} ${isWarmup ? "Warm-Up" : "Stretch"}</h3>
          ${existingDrill ? `<div class="small muted">Swapping: ${esc(existingDrill.name)}</div>` : ""}
        </div>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="overflow:hidden;padding-bottom:10px">
        <div class="picker-body-flex">
          <label class="ss-pick-row selected" style="padding:9px 12px">
            <input type="checkbox" id="rd-save-sess" checked/>
            <span class="small bold">Save change to "${esc(wo.sessionName)}" for next time</span>
          </label>
          <input type="search" class="text-input" id="rd-search" placeholder="Search ${isWarmup ? "warm-up" : "stretch"} drills..."/>
          <div class="phase-custom-row">
            <input type="text" class="text-input" id="rd-custom-name" placeholder="Or custom drill name..."/>
            <input type="text" inputmode="none" readonly class="text-input numpad-field" id="rd-custom-sec" value="${existingDrill ? existingDrill.durationSec || 40 : 40}" style="text-align:center;padding:8px 4px"/>
            <button type="button" class="btn btn-primary btn-sm" id="rd-custom-add">${drillIdx != null ? "Set" : "Add"}</button>
          </div>
          <div class="history-list picker-scroll-list" id="rep-drill-list"></div>
        </div>
      </div>
      <div class="modal-footer" style="justify-content:space-between">
        <div>
          ${
            drillIdx != null && wo[phaseKey].drills.length > 1
              ? `<button type="button" class="btn btn-danger btn-sm" id="rd-remove">Remove</button>`
              : ""
          }
        </div>
        <button class="btn btn-secondary btn-sm" data-close-modal>Cancel</button>
      </div>
      `,
      (root) => {
        const chk = root.querySelector("#rd-save-sess");
        chk.onchange = () => (saveToSession = chk.checked);
        const si = root.querySelector("#rd-search");
        si.oninput = () => {
          q = si.value.trim().toLowerCase();
          renderHits(root);
        };
        const rdSecIn = root.querySelector("#rd-custom-sec");
        if (rdSecIn) rdSecIn.onclick = () => openNumpad({ label: "Custom Drill Duration (sec)", value: rdSecIn.value, unitSuffix: "s", allowDecimal: false, step: 5, inputEl: rdSecIn, onDone: (n) => { rdSecIn.value = String(Math.max(5, Math.min(600, Math.round(Number(n) || 40)))); } });
        const customAdd = root.querySelector("#rd-custom-add");
        customAdd.onclick = () => {
          const name = root.querySelector("#rd-custom-name").value.trim();
          const sec = Math.max(5, Math.min(600, Number(root.querySelector("#rd-custom-sec").value) || 40));
          if (!name) return toast("Enter a custom drill name");
          applyDrill({ name, durationSec: sec, tip: "Custom mobility drill" });
        };
        const rmBtn = root.querySelector("#rd-remove");
        if (rmBtn) {
          rmBtn.onclick = () => {
            wo[phaseKey].drills.splice(drillIdx, 1);
            persistActiveWorkout();
            if (saveToSession) {
              const sess = getSessionById(wo.sessionId);
              if (sess && Array.isArray(sess[phaseKey])) {
                sess[phaseKey] = wo[phaseKey].drills.map((d) => {
                  const c = { ...d };
                  delete c.completed;
                  return c;
                });
                save();
              }
            }
            closeModal();
            renderWorkoutOverlay();
          };
        }
        renderHits(root);
      },
      { sheetClass: "modal-picker-tall" }
    );
  }

  // Smooth pointer/touch drag-and-drop reordering for mobile & desktop
  let activeDragCleanup = null;
  function bindDragReorder(container, rowSelector, onReorder, opts = {}) {
    const targets = opts.wholeRow
      ? container.querySelectorAll(rowSelector)
      : container.querySelectorAll("[data-drag-handle]");
    targets.forEach((handle) => {
      handle.onpointerdown = (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        if (opts.wholeRow && e.target.closest("button[data-move-up], button[data-move-dn]")) return;
        // Always clean up any previous stuck drag state first
        if (activeDragCleanup) {
          activeDragCleanup();
          activeDragCleanup = null;
        }
        e.preventDefault();
        const rows = Array.from(container.querySelectorAll(rowSelector));
        if (rows.length < 2) return;
        rows.forEach((r) => {
          r.style.transform = "";
          r.style.zIndex = "";
          r.classList.remove("is-dragging", "drag-over-top", "drag-over-bottom");
        });
        const fromIdx = Number(opts.wholeRow ? handle.dataset.dragIdx : handle.dataset.dragHandle);
        const dragEl = rows[fromIdx];
        if (!dragEl) return;
        const startY = e.clientY;
        const pointerId = e.pointerId;
        // Cache row midpoints before moving anything so gap detection is rock-solid
        const rects = rows.map((r) => {
          const rc = r.getBoundingClientRect();
          return { top: rc.top, bottom: rc.bottom, mid: rc.top + rc.height / 2 };
        });
        let insertIdx = fromIdx; // 0..rows.length slot where item will be inserted
        let moved = false;
        let finished = false;

        dragEl.classList.add("is-dragging");
        dragEl.style.zIndex = "50";
        if (navigator.vibrate) try { navigator.vibrate(12); } catch {}

        const clearMarks = () => {
          rows.forEach((r) => r.classList.remove("drag-over-top", "drag-over-bottom"));
        };

        const cleanup = () => {
          if (finished) return;
          finished = true;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onCancel);
          window.removeEventListener("blur", onCancel);
          rows.forEach((r) => {
            r.style.transform = "";
            r.style.zIndex = "";
            r.classList.remove("is-dragging", "drag-over-top", "drag-over-bottom");
          });
          if (activeDragCleanup === cleanup) activeDragCleanup = null;
        };
        activeDragCleanup = cleanup;

        const onMove = (ev) => {
          if (ev.pointerId !== pointerId) return;
          const dy = ev.clientY - startY;
          if (Math.abs(dy) > 4) moved = true;
          dragEl.style.transform = `translate3d(0, ${dy}px, 0)`;
          clearMarks();
          // Find exact insertion slot between rows using cached midpoints
          let slot = rows.length;
          for (let i = 0; i < rects.length; i++) {
            if (ev.clientY < rects[i].mid) {
              slot = i;
              break;
            }
          }
          insertIdx = slot;
          // Show unmistakable insertion bar in the exact gap (skip no-op slots next to self)
          if (slot !== fromIdx && slot !== fromIdx + 1) {
            if (slot < rows.length) {
              rows[slot].classList.add("drag-over-top");
            } else {
              rows[rows.length - 1].classList.add("drag-over-bottom");
            }
          }
        };

        const onUp = (ev) => {
          if (ev.pointerId !== pointerId) return;
          const targetIdx = insertIdx > fromIdx ? insertIdx - 1 : insertIdx;
          const shouldMove = moved && targetIdx !== fromIdx;
          cleanup();
          if (shouldMove) {
            onReorder(fromIdx, targetIdx);
          }
        };

        const onCancel = () => cleanup();

        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onCancel);
        window.addEventListener("blur", onCancel);
      };
    });
  }

  // Inline replace picker overlay inside Session Builder (keeps draft intact)
  function openBuilderReplaceOverlay(draft, exIdx, onDone) {
    const existing = document.getElementById("sb-replace-root");
    if (existing) existing.remove();
    const cfg = draft.exercises[exIdx];
    if (!cfg) return;
    const currentEx = getExerciseById(cfg.exerciseId);
    const oldIsTimer = currentEx ? currentEx.countType === "timer" : typeof cfg.targetSec === "number";
    let filterArea = currentEx ? currentEx.focusArea : "All";
    let filterEquip = "All";
    let q = "";

    const root = document.createElement("div");
    root.id = "sb-replace-root";
    root.className = "sb-replace-root";
    document.body.appendChild(root);
    pushBackGuard();

    const close = () => root.remove();
    root.innerHTML = `
      <div class="sb-replace-sheet modal-sheet modal-picker-tall">
        <div class="modal-header">
          <div>
            <h3 class="modal-title">Replace Exercise</h3>
            <div class="small muted">Swapping "${esc(currentEx ? currentEx.name : cfg.exerciseId)}" • keeps weight &amp; reps if same type</div>
          </div>
          <button type="button" class="icon-btn" id="sbr-close" aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          <div class="picker-controls">
            <input type="search" class="text-input" id="sbr-search" placeholder="Search exercises..."/>
            <div class="filter-select-row">
              <select class="select-input" id="sbr-area-sel">
                <option value="All">All Focus Areas</option>
                ${FOCUS_AREAS.map((a) => `<option value="${esc(a)}" ${filterArea === a ? "selected" : ""}>${esc(a)}</option>`).join("")}
              </select>
              <select class="select-input" id="sbr-equip-sel">
                <option value="All">All Equipment</option>
                ${EQUIPMENT_LIST.map((eq) => `<option value="${esc(eq)}" ${filterEquip === eq ? "selected" : ""}>${esc(eq)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="history-list picker-scroll-list" id="sbr-list"></div>
        </div>
      </div>`;

    const renderHits = () => {
      const list = root.querySelector("#sbr-list");
      const effArea = q && !root.dataset.areaPicked ? "All" : filterArea;
      const hits = allExercises()
        .filter((e) => {
          if (e.id === cfg.exerciseId) return false;
          if (effArea !== "All" && e.focusArea !== effArea) return false;
          if (filterEquip !== "All" && e.equipment !== filterEquip) return false;
          if (q) {
            const hay = `${e.name} ${e.focusArea} ${e.equipment}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .slice(0, 50);
      list.innerHTML = hits.length
        ? hits
            .map(
              (e) => `
              <button type="button" class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-sbr-pick="${esc(e.id)}">
                <div class="thumb-mini">${Illu.renderThumb(e)}</div>
                <div style="min-width:0;flex:1">
                  <strong>${esc(e.name)}</strong>
                  <div class="small muted">${esc(e.focusArea)} • ${esc(e.equipment)} • ${e.countType === "timer" ? "Timer" : "Reps"}</div>
                </div>
                <span class="badge badge-accent">Swap</span>
              </button>`
            )
            .join("")
        : '<div class="empty-state">No matching exercises.</div>';

      list.querySelectorAll("[data-sbr-pick]").forEach((btn) => {
        btn.onclick = () => {
          const newEx = getExerciseById(btn.dataset.sbrPick);
          if (!newEx) return;
          const newIsTimer = newEx.countType === "timer";
          const sameMech = oldIsTimer === newIsTimer;
          const next = {
            ...cfg,
            exerciseId: newEx.id,
            sets: cfg.sets || 3,
            targetWeight: cfg.targetWeight || 0,
            setWeights: Array.isArray(cfg.setWeights) ? cfg.setWeights.slice() : undefined,
            restSec: cfg.restSec ?? 60,
          };
          if (sameMech) {
            // Preserve reps / timer duration & per-set targets when mechanism matches
            if (newIsTimer) {
              next.targetSec = cfg.targetSec || 45;
              if (Array.isArray(cfg.setSecs)) next.setSecs = cfg.setSecs.slice();
            } else {
              next.targetReps = cfg.targetReps || 10;
              if (Array.isArray(cfg.setReps)) next.setReps = cfg.setReps.slice();
            }
          } else {
            if (newIsTimer) {
              next.targetSec = 45;
              delete next.targetReps;
              delete next.setReps;
            } else {
              next.targetReps = 10;
              delete next.targetSec;
              delete next.setSecs;
            }
          }
          draft.exercises[exIdx] = next;
          close();
          if (onDone) onDone();
        };
      });
    };

    root.querySelector("#sbr-close").onclick = close;
    root.onclick = (e) => { if (e.target === root) close(); };
    root.querySelector("#sbr-search").oninput = (e) => { q = e.target.value.trim().toLowerCase(); renderHits(); };
    root.querySelector("#sbr-area-sel").onchange = (e) => { filterArea = e.target.value; root.dataset.areaPicked = "1"; renderHits(); };
    root.querySelector("#sbr-equip-sel").onchange = (e) => { filterEquip = e.target.value; renderHits(); };
    renderHits();
    enhanceSelects(root);
  }

  function openReplaceExerciseModal(exIdx) {
    const wo = ui.activeWorkout;
    if (!wo) return;
    const currentEntry = wo.entries[exIdx];
    const currentEx = getExerciseById(currentEntry.exerciseId);
    let filterArea = currentEx ? currentEx.focusArea : "All";
    let areaPickedByUser = false;
    let filterEquip = "All";
    let q = "";
    let saveToSession = true;

    function renderHits(root) {
      const list = root.querySelector("#rep-list");
      if (!list) return;
      const effArea = q && !areaPickedByUser ? "All" : filterArea;
      const hits = allExercises()
        .filter((e) => {
          if (e.id === currentEntry.exerciseId) return false;
          if (effArea !== "All" && e.focusArea !== effArea) return false;
          if (filterEquip !== "All" && e.equipment !== filterEquip) return false;
          if (q) {
            const hay = `${e.name} ${e.focusArea} ${e.equipment}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .slice(0, 50);

      list.innerHTML = hits.length
        ? hits
            .map(
              (e) => `
              <button class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-rep-pick="${esc(e.id)}">
                <div class="thumb-mini">
                  ${Illu.renderThumb(e)}
                </div>
                <div style="min-width:0;flex:1">
                  <strong>${esc(e.name)}</strong>
                  <div class="small muted">${esc(e.focusArea)} • ${esc(e.equipment)} • ${e.countType === "timer" ? "Timer" : "Reps"}</div>
                </div>
                <span class="badge badge-accent">Swap</span>
              </button>`
            )
            .join("")
        : '<div class="empty-state">No matching exercises. Try switching focus area or equipment to All.</div>';

      list.querySelectorAll("[data-rep-pick]").forEach((btn) => {
        btn.onclick = () => {
          const newId = btn.dataset.repPick;
          const newEx = getExerciseById(newId);
          if (!newEx) return;
          const setsCount = currentEntry.sets.length;
          const sameMechanism = currentEntry.countType === newEx.countType;
          const preservedWeights = currentEntry.sets.map((s) => Number(s.weight) || 0);
          const preservedReps = sameMechanism && newEx.countType !== "timer"
            ? currentEntry.sets.map((s) => Number(s.reps) || 10)
            : null;
          const preservedSecs = sameMechanism && newEx.countType === "timer"
            ? currentEntry.sets.map((s) => Number(s.durationSec) || 45)
            : null;
          const newCfg = {
            exerciseId: newEx.id,
            sets: setsCount,
            targetReps: newEx.countType === "timer" ? undefined : (preservedReps ? preservedReps[0] : 10),
            targetSec: newEx.countType === "timer" ? (preservedSecs ? preservedSecs[0] : 45) : undefined,
            targetWeight: preservedWeights[0] || 0,
            setWeights: preservedWeights,
            restSec: currentEntry.restSec ?? 60,
            supersetGroup: currentEntry.supersetGroup || null,
          };
          if (preservedReps) newCfg.setReps = preservedReps;
          if (preservedSecs) newCfg.setSecs = preservedSecs;

          const newEntry = buildWorkoutEntry(newCfg, wo.sessionId);
          // Preserve current workout weights & reps/duration when mechanisms match
          newEntry.sets.forEach((s, i) => {
            if (preservedWeights[i] != null) s.weight = preservedWeights[i];
            if (preservedReps && preservedReps[i] != null) s.reps = preservedReps[i];
            if (preservedSecs && preservedSecs[i] != null) s.durationSec = preservedSecs[i];
          });
          wo.entries[exIdx] = newEntry;
          persistActiveWorkout();

          // Persist replacement directly into session template so next time tracks it!
          if (saveToSession) {
            const sess = getSessionById(wo.sessionId);
            if (sess && sess.exercises) {
              const targetIdx = sess.exercises.findIndex((c) => c.exerciseId === currentEntry.exerciseId);
              const applyAt = targetIdx >= 0 ? targetIdx : (sess.exercises[exIdx] ? exIdx : -1);
              if (applyAt >= 0) {
                const updated = { ...sess.exercises[applyAt], ...newCfg };
                if (!preservedReps) delete updated.setReps;
                if (!preservedSecs) delete updated.setSecs;
                sess.exercises[applyAt] = updated;
              }
              save();
            }
          }

          closeModal();
          renderWorkoutOverlay();
        };
      });
    }

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Replace Exercise</h3>
          <div class="small muted">Swapping: ${esc(currentEx ? currentEx.name : currentEntry.exerciseId)}</div>
        </div>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="overflow:hidden;padding-bottom:10px">
        <div class="picker-body-flex">
          <label class="ss-pick-row selected" style="padding:9px 12px">
            <input type="checkbox" id="rep-save-sess" checked/>
            <span class="small bold">Save replacement to "${esc(wo.sessionName)}" for next time</span>
          </label>
          <input type="search" class="text-input" id="rep-search" placeholder="Search exercises..."/>
          <div class="filter-select-row">
            <select class="select-input" id="rep-area-sel" aria-label="Filter by focus area">
              <option value="All" ${filterArea === "All" ? "selected" : ""}>All Focus Areas</option>
              ${FOCUS_AREAS.map((f) => `<option value="${esc(f)}" ${filterArea === f ? "selected" : ""}>${esc(f)}</option>`).join("")}
            </select>
            <select class="select-input" id="rep-equip-sel" aria-label="Filter by equipment">
              <option value="All" ${filterEquip === "All" ? "selected" : ""}>All Equipment</option>
              ${EQUIPMENT_LIST.map((eq) => `<option value="${esc(eq)}" ${filterEquip === eq ? "selected" : ""}>${esc(eq)}</option>`).join("")}
            </select>
          </div>
          <div class="history-list picker-scroll-list" id="rep-list"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close-modal>Cancel</button>
      </div>
      `,
      (root) => {
        const si = root.querySelector("#rep-search");
        const saveChk = root.querySelector("#rep-save-sess");
        const areaSel = root.querySelector("#rep-area-sel");
        const equipSel = root.querySelector("#rep-equip-sel");
        saveChk.onchange = () => (saveToSession = saveChk.checked);
        si.oninput = () => {
          q = si.value.trim().toLowerCase();
          renderHits(root);
        };
        areaSel.onchange = () => {
          filterArea = areaSel.value;
          areaPickedByUser = true;
          renderHits(root);
        };
        equipSel.onchange = () => {
          filterEquip = equipSel.value;
          renderHits(root);
        };
        renderHits(root);
      },
      { sheetClass: "modal-picker-tall" }
    );
  }

  // ---------------------------------------------------------------------------
  // Hands-free guided Warm-Up / Stretching runner
  // Auto-advances: get-ready -> drill (each side) -> switch side -> rest -> next drill
  // ---------------------------------------------------------------------------
  const GUIDED_PREP_SEC = 8;
  const GUIDED_SWITCH_SEC = 5;

  function isBilateralDrill(d) {
    const txt = `${d.name || ""} ${d.tip || ""}`.toLowerCase();
    return /per side|each side|each arm|each leg|switch (arms|sides|legs)|both sides|left.*right|one side/.test(txt);
  }

  function buildGuidedSteps(phaseKey, drills, restSec) {
    const steps = [];
    drills.forEach((raw, i) => {
      const d = Defaults.enrichDrill(raw, phaseKey);
      const total = Math.max(5, Number(d.durationSec) || 30);
      const bilateral = isBilateralDrill(d);
      const split = bilateral && /halfway/i.test(`${d.tip || ""} ${(d.keyTips || []).join(" ")}`);
      const per = bilateral ? (split ? Math.max(5, Math.round(total / 2)) : total) : total;
      if (i === 0) {
        steps.push({ kind: "prep", drillIdx: i, secs: GUIDED_PREP_SEC, label: "GET READY" });
      } else if (restSec > 0) {
        steps.push({ kind: "rest", drillIdx: i, secs: restSec, label: "REST — NEXT UP" });
      }
      if (bilateral) {
        steps.push({ kind: "work", drillIdx: i, secs: per, side: "Left side", label: "GO", sideNo: 1 });
        steps.push({ kind: "switch", drillIdx: i, secs: GUIDED_SWITCH_SEC, label: "SWITCH SIDES", side: "Right side" });
        steps.push({ kind: "work", drillIdx: i, secs: per, side: "Right side", label: "GO", sideNo: 2, last: true });
      } else {
        steps.push({ kind: "work", drillIdx: i, secs: total, side: null, label: "GO", last: true });
      }
    });
    return steps;
  }

  function openGuidedSetupModal(phaseKey) {
    const wo = ui.activeWorkout;
    if (!wo || !wo[phaseKey]) return;
    const phase = wo[phaseKey];
    const pending = phase.drills.filter((d) => !d.completed);
    if (!pending.length) {
      toast("All drills already completed");
      return;
    }
    let rest = Number(state.settings.guidedRestSec ?? 10);
    const isWarm = phaseKey === "warmup";
    const probeSteps = buildGuidedSteps(phaseKey, pending, rest);
    const totalSec = () => buildGuidedSteps(phaseKey, pending, rest).reduce((a, x) => a + x.secs, 0);
    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Hands-Free ${isWarm ? "Warm-Up" : "Stretching"}</h3>
          <p class="small muted" style="margin:2px 0 0">${pending.length} drill${pending.length > 1 ? "s" : ""} • timer, side switch &amp; rest</p>
        </div>
        <button type="button" class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body" style="gap:12px">
        <div class="flex-between" style="gap:8px;flex-wrap:wrap">
          <span class="small muted bold">Rest between drills</span>
          <strong class="small" style="color:var(--accent)" id="gd-total">Total: ${esc(Storage.formatSecs(totalSec()))}</strong>
        </div>
        <div class="gd-rest-pills" id="gd-rest-pills">
          ${[5, 10, 15, 20, 30]
            .map(
              (s) =>
                `<button type="button" class="btn ${rest === s ? "btn-primary" : "btn-secondary"} btn-sm" data-gd-rest="${s}">${s}s</button>`
            )
            .join("")}
        </div>
        <div class="gd-btn-row">
          <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
          <button type="button" class="btn btn-primary" id="gd-start">▶ Start Hands-Free</button>
        </div>
      </div>`,
      (root) => {
        const pills = root.querySelectorAll("[data-gd-rest]");
        pills.forEach((p) => {
          p.onclick = () => {
            rest = Number(p.dataset.gdRest) || 0;
            pills.forEach((x) => {
              x.classList.toggle("btn-primary", x === p);
              x.classList.toggle("btn-secondary", x !== p);
            });
            root.querySelector("#gd-total").textContent = `Total: ${Storage.formatSecs(totalSec())}`;
          };
        });
        root.querySelector("#gd-start").onclick = () => {
          state.settings.guidedRestSec = rest;
          save();
          closeModal();
          startGuided(phaseKey, rest);
        };
      }
    );
    void probeSteps;
  }

  function startGuided(phaseKey, restSec) {
    const wo = ui.activeWorkout;
    if (!wo) return;
    if (ui.phaseTimer && ui.phaseTimer.handle) clearInterval(ui.phaseTimer.handle);
    ui.phaseTimer = null;
    stopRestTimer();
    stopSetTimer();
    const idxs = [];
    wo[phaseKey].drills.forEach((d, i) => {
      if (!d.completed) idxs.push(i);
    });
    const drills = idxs.map((i) => wo[phaseKey].drills[i]);
    const steps = buildGuidedSteps(phaseKey, drills, restSec).map((st) => ({ ...st, realIdx: idxs[st.drillIdx] }));
    if (!steps.length) return;
    ui.guided = {
      phaseKey,
      steps,
      i: 0,
      remaining: steps[0].secs,
      stepEndsAt: Date.now() + steps[0].secs * 1000,
      lastSec: steps[0].secs,
      restSec,
      paused: false,
      handle: null,
    };
    pushBackGuard();
    try {
      if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => (ui.guided && (ui.guided.wake = l))).catch(() => {});
    } catch {}
    if (Audio && typeof Audio.startKeepAlive === "function") {
      Audio.startKeepAlive({ title: phaseKey === "warmup" ? "Hands-Free Warm-Up" : "Hands-Free Stretching", artist: "Fit Me", duration: steps[0].secs, position: 0 });
    }
    getActiveTimerResumeHandlers().add(guidedTick);
    ui.guided.handle = setInterval(guidedTick, 500);
    if (state.settings.soundEnabled) {
      if (steps[0].kind === "work") Audio.playGo();
      else if (steps[0].kind === "prep" && steps[0].secs <= 5) Audio.playCountdownTick(steps[0].secs);
    }
    drawGuided();
  }

  function guidedTick() {
    const g = ui.guided;
    if (!g || g.paused) return;
    if (document.visibilityState === "visible" && !g.wake) {
      try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => (ui.guided && (ui.guided.wake = l))).catch(() => {}); } catch {}
    }
    const now = Date.now();
    while (ui.guided && ui.guided.stepEndsAt <= now) {
      const overshoot = now - ui.guided.stepEndsAt;
      const done = guidedAdvance(1, overshoot);
      if (done) return;
    }
    if (!ui.guided) return;
    const step = g.steps[g.i];
    const nextRem = Math.max(0, Math.ceil((g.stepEndsAt - now) / 1000));
    const changed = nextRem !== g.lastSec;
    g.remaining = nextRem;
    g.lastSec = nextRem;
    if (changed && g.remaining > 0 && state.settings.soundEnabled) {
      if (g.remaining <= 5) Audio.playCountdownTick(g.remaining);
      else if (typeof Audio.playRunTick === "function") Audio.playRunTick(step.kind === "work");
    }
    if (Audio && typeof Audio.updateMediaSession === "function") {
      Audio.updateMediaSession({
        title: `${step.label} ${Storage.formatClock(g.remaining)}`,
        artist: `Fit Me • ${g.phaseKey === "warmup" ? "Warm-Up" : "Stretching"}`,
        duration: step.secs,
        position: Math.max(0, step.secs - g.remaining),
      });
    }
    updateGuidedTick(step);
  }

  function guidedAdvance(dir, carryOverMs = 0) {
    const g = ui.guided;
    if (!g) return true;
    const wo = ui.activeWorkout;
    const cur = g.steps[g.i];
    if (dir > 0 && cur.kind === "work" && cur.last && wo) {
      const d = wo[g.phaseKey].drills[cur.realIdx];
      if (d) d.completed = true;
      persistActiveWorkout();
    }
    const next = g.i + dir;
    if (next >= g.steps.length) {
      finishGuided();
      return true;
    }
    g.i = Math.max(0, next);
    g.stepEndsAt = Date.now() + g.steps[g.i].secs * 1000 - carryOverMs;
    g.remaining = Math.max(0, Math.ceil((g.stepEndsAt - Date.now()) / 1000));
    g.lastSec = g.remaining;
    const ns = g.steps[g.i];
    if (state.settings.soundEnabled && carryOverMs < 1500) {
      if (ns.kind === "work") Audio.playGo();
      else Audio.playBeep();
    }
    if (carryOverMs < 1500) drawGuided();
    return false;
  }

  function finishGuided() {
    const g = ui.guided;
    if (!g) return;
    const pk = g.phaseKey;
    const transitionRest = Number(g.restSec) || 0;
    closeGuided(false);
    if (state.settings.soundEnabled) Audio.playTimerDone();
    notifyIfEnabled("Fit Me", pk === "warmup" ? "Warm-up complete — time to lift!" : "Stretching complete — great job!", { tag: "fitme-timer-done", renotify: true });
    const wo = ui.activeWorkout;
    if (wo && wo[pk]) wo[pk].drills.forEach((d) => (d.completed = true));
    persistActiveWorkout();
    if (pk === "warmup" && wo && wo.entries && wo.entries.length > 0 && transitionRest > 0) {
      startRestTimer(transitionRest, {
        type: "exercise",
        exIdx: 0,
        setIdx: 0,
        isBetweenEx: true,
        restSec: transitionRest,
        label: "UP NEXT • EXERCISE 1",
      });
      return;
    }
    renderWorkoutOverlay(pk === "warmup" ? { focusExIdx: 0 } : {});
  }

  function closeGuided(rerender) {
    const g = ui.guided;
    if (g) {
      if (g.handle) clearInterval(g.handle);
      getActiveTimerResumeHandlers().delete(guidedTick);
      try {
        if (g.wake) g.wake.release();
      } catch {}
    }
    ui.guided = null;
    const root = document.getElementById("guided-root");
    if (root) root.remove();
    syncBodyScrollLock();
    if (rerender) renderWorkoutOverlay();
  }

  function updateGuidedTick(step) {
    const g = ui.guided;
    if (!g) return;
    const t = document.getElementById("gd-time");
    if (t) t.textContent = Storage.formatClock(g.remaining);
    const ring = document.getElementById("gd-ring-fg");
    if (ring) {
      const circ = 2 * Math.PI * 98;
      const frac = Math.max(0, Math.min(1, g.remaining / Math.max(1, step.secs)));
      ring.style.strokeDashoffset = String(circ * (1 - frac));
    }
  }

  function drawGuided() {
    const g = ui.guided;
    const wo = ui.activeWorkout;
    if (!g || !wo) return;
    let root = document.getElementById("guided-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "guided-root";
      root.className = "guided-root";
      document.body.appendChild(root);
    }
    const step = g.steps[g.i];
    const raw = wo[g.phaseKey].drills[step.realIdx];
    const d = Defaults.enrichDrill(raw, g.phaseKey);
    const fake = { name: d.name, focusArea: d.focusArea, equipment: d.equipment, pattern: d.pattern };
    const drillOrder = [...new Set(g.steps.map((x) => x.realIdx))];
    const pos = drillOrder.indexOf(step.realIdx) + 1;
    const nextDrillStep = g.steps.slice(g.i + 1).find((x) => x.realIdx !== step.realIdx);
    const nextDrill = nextDrillStep ? Defaults.enrichDrill(wo[g.phaseKey].drills[nextDrillStep.realIdx], g.phaseKey) : null;
    const circ = 2 * Math.PI * 98;
    const frac = Math.max(0, Math.min(1, g.remaining / Math.max(1, step.secs)));
    const mode = step.kind; // prep | rest | work | switch
    const kicker =
      mode === "work" ? (step.side ? `${step.side.toUpperCase()}` : g.phaseKey === "warmup" ? "WARM-UP" : "STRETCH")
      : mode === "switch" ? `SWITCH → ${step.side.toUpperCase()}`
      : step.label;
    const nameShown = mode === "rest" ? d.name : d.name;
    const allSecs = g.steps.reduce((a, x) => a + x.secs, 0);
    const doneSecs = g.steps.slice(0, g.i).reduce((a, x) => a + x.secs, 0) + (step.secs - g.remaining);
    root.innerHTML = `
      <div class="guided-sheet mode-${mode}">
        <div class="guided-top">
          <button type="button" class="btn btn-ghost btn-sm" id="gd-exit">✕ Exit</button>
          <div class="guided-progress-label">Drill ${pos}/${drillOrder.length}</div>
          <div class="guided-total">${esc(Storage.formatSecs(Math.max(0, allSecs - doneSecs)))} left</div>
        </div>
        <div class="guided-bar"><span style="width:${Math.min(100, (doneSecs / Math.max(1, allSecs)) * 100).toFixed(1)}%"></span></div>
        <div class="guided-center">
          <div class="guided-kicker">${esc(kicker)}</div>
          <div class="rest-ring-wrap">
            <svg viewBox="0 0 224 224" class="rest-ring-svg">
              <circle cx="112" cy="112" r="98" class="rest-ring-bg"/>
              <circle cx="112" cy="112" r="98" class="rest-ring-fg" id="gd-ring-fg" style="stroke-dasharray:${circ.toFixed(1)};stroke-dashoffset:${(circ * (1 - frac)).toFixed(1)}"/>
            </svg>
            <div class="rest-ring-center">
              <div class="rest-time-big" id="gd-time">${Storage.formatClock(g.remaining)}</div>
              <div class="rest-time-sub">${mode === "work" ? "of " + esc(Storage.formatSecs(step.secs)) : esc(Storage.formatSecs(step.secs)) + (mode === "prep" ? " start" : " break")}</div>
            </div>
          </div>
          <button type="button" class="guided-drill" id="gd-open-guide" style="width:100%;text-align:left;cursor:pointer;border:none">
            <div class="guided-thumb">${Illu.renderThumb(fake)}</div>
            <div class="guided-drill-info">
              <strong>${esc(nameShown)}</strong>
              <div class="small muted">${esc(d.tip || "")}</div>
              <div class="small" style="color:var(--accent);margin-top:2px">Tap for full guide (?)</div>
            </div>
          </button>
          <div class="guided-cue-box">
            ${d.preparation ? `<div class="small"><strong>Setup:</strong> ${esc(d.preparation)}</div>` : ""}
            ${
              Array.isArray(d.execution) && d.execution.length
                ? `<ol class="guided-cue-steps">${d.execution.slice(0, 2).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`
                : ""
            }
          </div>
          ${
            mode === "work" || mode === "switch"
              ? ""
              : `<div class="guided-next small muted">${mode === "rest" ? "Up next" : "First drill"}: <strong>${esc(d.name)}</strong></div>`
          }
          ${
            mode === "work" && nextDrill
              ? `<div class="guided-next small muted">Next: <strong>${esc(nextDrill.name)}</strong></div>`
              : ""
          }
        </div>
        <div class="guided-controls">
          <button type="button" class="btn btn-secondary guided-ctl" id="gd-prev" ${g.i === 0 ? "disabled" : ""} aria-label="Previous">← Prev</button>
          <button type="button" class="btn btn-primary guided-ctl guided-main" id="gd-pause">${g.paused ? "▶ Resume" : "⏸ Pause"}</button>
          <button type="button" class="btn btn-secondary guided-ctl" id="gd-skip" aria-label="Next drill">${g.i >= g.steps.length - 1 ? "Done ✓" : "Next →"}</button>
        </div>
      </div>`;
    root.querySelector("#gd-exit").onclick = () => closeGuided(true);
    const guideBtn = root.querySelector("#gd-open-guide");
    if (guideBtn) {
      guideBtn.onclick = () => {
        g.paused = true;
        drawGuided();
        openDrillGuideModal(raw, g.phaseKey);
      };
    }
    root.querySelector("#gd-pause").onclick = () => {
      g.paused = !g.paused;
      if (!g.paused) {
        g.stepEndsAt = Date.now() + g.remaining * 1000;
        g.lastSec = g.remaining;
      }
      drawGuided();
    };
    root.querySelector("#gd-skip").onclick = () => guidedAdvance(1);
    root.querySelector("#gd-prev").onclick = () => {
      // restart current step if it has progressed, otherwise go to previous step
      if (g.remaining < step.secs - 1) {
        g.remaining = step.secs;
        g.lastSec = step.secs;
        g.stepEndsAt = Date.now() + step.secs * 1000;
        drawGuided();
      } else guidedAdvance(-1);
    };
    syncBodyScrollLock();
  }

  function renderRestOverlayHtml(wo, unit) {
    if (!ui.restTimer) return "";
    const t = ui.restTimer;
    const circ = 2 * Math.PI * 98;
    const frac = Math.max(0, Math.min(1, t.remaining / Math.max(1, t.total)));
    const offset = circ * (1 - frac);

    let upNextHtml = "";
    if (t.upNext && t.upNext.type !== "done") {
      const nextEntry = wo.entries[t.upNext.exIdx];
      const nextEx = nextEntry ? getExerciseById(nextEntry.exerciseId) : null;
      const nextSet = nextEntry && nextEntry.sets[t.upNext.setIdx];
      const nextUnit = nextEntry ? getExerciseUnit(nextEntry.exerciseId) : unit;
      let targetStr = "";
      if (nextSet) {
        targetStr =
          nextEntry.countType === "timer"
            ? `Set ${t.upNext.setIdx + 1} • ${Storage.formatSecs(nextSet.durationSec)} hold${nextSet.weight > 0 ? ` @ ${Storage.formatWeight(nextSet.weight, nextUnit)}` : ""}`
            : `Set ${t.upNext.setIdx + 1} • ${nextSet.weight > 0 ? Storage.formatWeight(nextSet.weight, nextUnit) : "Bodyweight"} × ${nextSet.reps} reps`;
      }
      upNextHtml = `
        <div class="rest-up-next">
          <div class="rest-up-next-thumb">${nextEx ? Illu.renderThumb(nextEx) : ""}</div>
          <div class="rest-up-next-info">
            <div class="rest-up-next-label">${esc(t.upNext.label || "UP NEXT")}</div>
            <div class="rest-up-next-name">${esc(nextEx ? nextEx.name : "")}</div>
            <div class="rest-up-next-target">${esc(targetStr)}</div>
          </div>
        </div>
      `;
    }

    return `
      <div class="rest-overlay" role="alertdialog" aria-label="Rest timer">
        <div class="rest-overlay-top">
          <div class="rest-overlay-kicker">${t.upNext && t.upNext.isBetweenEx ? "REST BETWEEN EXERCISES" : "REST TIME — RECOVER"}</div>
        </div>
        <div class="rest-overlay-center">
          <div class="rest-ring-wrap">
            <svg viewBox="0 0 224 224" class="rest-ring-svg">
              <circle cx="112" cy="112" r="98" class="rest-ring-bg"/>
              <circle cx="112" cy="112" r="98" class="rest-ring-fg" id="rest-ring-fg"
                style="stroke-dasharray:${circ.toFixed(1)};stroke-dashoffset:${offset.toFixed(1)}"/>
            </svg>
            <div class="rest-ring-center">
              <div class="rest-time-big" id="rest-time-big">${Storage.formatClock(t.remaining)}</div>
              <div class="rest-time-sub">of ${Storage.formatClock(t.total)}</div>
            </div>
          </div>
          ${upNextHtml}
        </div>
        <div class="guided-controls rest-controls">
          <button type="button" class="btn btn-secondary guided-ctl" id="rest-minus">−15s</button>
          <button type="button" class="btn btn-secondary guided-ctl" id="rest-plus">+15s</button>
          <button type="button" class="btn btn-primary guided-ctl guided-main" id="rest-skip">Skip Rest →</button>
        </div>
      </div>
    `;
  }

  function renderWorkoutOverlay(opts = {}) {
    const ov = document.getElementById("workout-overlay");
    if (!ui.activeWorkout || ui.workoutMinimized) {
      ov.classList.add("hidden");
      syncBodyScrollLock();
      return;
    }
    const prevBody = ov.querySelector(".wo-body");
    const prevScroll = prevBody ? prevBody.scrollTop : 0;

    ov.classList.remove("hidden");
    syncBodyScrollLock();
    const wo = ui.activeWorkout;
    const unit = state.settings.unit;
    if (opts.focusExIdx != null && ui.woExpandedEx) {
      ui.woExpandedEx[opts.focusExIdx] = true;
    }
    const elapsed = Math.floor((Date.now() - wo.startTime) / 1000);

    const exCards = wo.entries
      .map((entry, exIdx) => {
        const ex = getExerciseById(entry.exerciseId);
        const exUnit = getExerciseUnit(entry.exerciseId);
        const isRun = isRunningEx(ex);
        const isTread = isTreadmillEx(ex);
        const isCalis = isCalisthenicsEx(ex);
        const rDef = isRun ? getRunningDefaults(ex) : null;
        const isTimer = isRun || entry.countType === "timer";
        const ssCol = entry.supersetGroup ? getSupersetColor(entry.supersetGroup) : "";
        const nextEntry = wo.entries[exIdx + 1];
        const sameSupersetNext = entry.supersetGroup && nextEntry && nextEntry.supersetGroup === entry.supersetGroup;
        const plateHint = isRun ? "" : formatPlateHint(ex, entry, exUnit);
        const paceHint = isRun && entry.sets[0] ? formatPaceFromKph(entry.sets[0].speedKph ?? rDef.speedKph) : "";
        const distHint = isRun ? formatKm(calcEntryDistanceKm(entry.sets)) : "";
        const exRec = getExerciseRecords(entry.exerciseId);
        const progHint = getProgressionHint(ex, entry, exUnit);
        const lastNote = getExerciseLastNote(entry.exerciseId);

        const rows = entry.sets
          .map((st, sIdx) => {
            const running = ui.setTimer && ui.setTimer.exIdx === exIdx && ui.setTimer.setIdx === sIdx;
            const tag = st.tag || "";
            const tagLbl = tag || String(sIdx + 1);
            const tagCls = tag === "W" ? "tag-w" : tag === "D" ? "tag-d" : tag === "F" ? "tag-f" : "";
            const isPR =
              st.completed &&
              tag !== "W" &&
              (isRun
                ? Number(st.speedKph) > 0 && Number(st.speedKph) > exRec.bestSpeedKph
                : isTimer
                  ? Number(st.durationSec) > 0 && Number(st.durationSec) > exRec.bestSec
                  : Number(st.weight) > 0 && Number(st.weight) > exRec.bestWeightKg);
            const setNumBtn = `<button type="button" class="wo-set-num ${tagCls}" data-wo-tag="${exIdx}:${sIdx}" title="Tap to cycle: Normal / Warm-up (W) / Drop (D) / Failure (F)">${esc(tagLbl)}</button>`;
            const rpeVal = st.rpe || "";
            const rpeBtn = `<button type="button" class="wo-rpe-btn ${rpeVal ? `rpe-${rpeVal}` : ""}" data-wo-rpe="${exIdx}:${sIdx}" title="Tap to cycle RPE (6–10)">${rpeVal || "—"}</button>`;
            if (isRun) {
              const spd = st.speedKph ?? rDef.speedKph;
              const inc = st.inclinePct ?? rDef.inclinePct;
              return `
                <div class="wo-set-row ${st.completed ? "done" : ""}">
                  ${setNumBtn}
                  ${
                    isTread
                      ? `<input type="text" inputmode="none" readonly class="wo-set-input numpad-field" value="${spd}" data-wo-spd="${exIdx}:${sIdx}" aria-label="Speed kph"/>
                         <input type="text" inputmode="none" readonly class="wo-set-input numpad-field" value="${inc}" data-wo-inc="${exIdx}:${sIdx}" aria-label="Incline percent"/>`
                      : `<span class="wo-prev-cell" title="Last logged">${formatPrevSet(st.prev, unit)}</span>
                         <input type="text" inputmode="none" readonly class="wo-set-input numpad-field" value="${spd}" data-wo-spd="${exIdx}:${sIdx}" aria-label="Speed kph"/>`
                  }
                  <button class="timer-set-btn ${running ? "running" : ""}" data-st-btn="${exIdx}:${sIdx}">${running ? `⏸ ${Storage.formatSecs(ui.setTimer.remaining)}` : `▶ ${Storage.formatSecs(st.durationSec)}`}</button>
                  ${rpeBtn}
                  <button class="check-btn ${st.completed ? "done" : ""}" data-wo-check="${exIdx}:${sIdx}" aria-label="Complete set">✓</button>
                </div>
              `;
            }
            const wtDisp = isCalis ? formatCalisWeightInput(st.weight || 0, exUnit) : Storage.fromKg(st.weight || 0, exUnit);
            return `
              <div class="wo-set-row ${st.completed ? "done" : ""}">
                ${setNumBtn}
                <span class="wo-prev-cell" title="Last logged">${formatPrevSet(st.prev, exUnit)}</span>
                <input type="text" inputmode="none" readonly class="wo-set-input numpad-field" value="${wtDisp}" data-wo-wt="${exIdx}:${sIdx}" aria-label="${isCalis ? "Added or assisted weight" : "Weight"}"/>
                ${
                  isTimer
                    ? `<button class="timer-set-btn ${running ? "running" : ""}" data-st-btn="${exIdx}:${sIdx}">${running ? `⏸ ${Storage.formatSecs(ui.setTimer.remaining)}` : `▶ ${Storage.formatSecs(st.durationSec)}`}</button>`
                    : `<input type="text" inputmode="none" readonly class="wo-set-input numpad-field" value="${st.reps ?? 10}" data-wo-rep="${exIdx}:${sIdx}" aria-label="Reps"/>`
                }
                ${rpeBtn}
                <button class="check-btn ${st.completed ? "done" : ""}" data-wo-check="${exIdx}:${sIdx}" aria-label="Complete set">✓</button>
              </div>
            `;
          })
          .join("");

        const woSsMembers = entry.supersetGroup ? wo.entries.filter((e) => e.supersetGroup === entry.supersetGroup) : [];
        const woSsDiffSets = woSsMembers.length > 1 && new Set(woSsMembers.map((m) => m.sets.length)).size > 1;
        const ssGroupIndices = entry.supersetGroup
          ? wo.entries.map((e, gi) => (e.supersetGroup === entry.supersetGroup ? gi : -1)).filter((gi) => gi >= 0)
          : [];
        const ssPos = ssGroupIndices.indexOf(exIdx);
        const ssLabel = entry.supersetGroup
          ? `${esc(entry.supersetGroup)}${ssGroupIndices.length > 1 ? ssPos + 1 : ""}`
          : "";
        const prevEntry = wo.entries[exIdx - 1];
        const sameSsPrev = entry.supersetGroup && prevEntry && prevEntry.supersetGroup === entry.supersetGroup;
        const isSsStart = Boolean(entry.supersetGroup && !sameSsPrev);
        const isSsEnd = Boolean(entry.supersetGroup && !sameSupersetNext);
        const inSsBlock = Boolean(entry.supersetGroup && ssGroupIndices.length > 1);
        const ssBetweenSec = Number(entry.supersetRestSec ?? wo.supersetRestSec ?? 15);
        const ssRoundRestSec = Math.max(...woSsMembers.map((m) => Number(m.restSec ?? 60)));
        const doneSetCount = entry.sets.filter((s) => s.completed).length;
        const allSetsDone = doneSetCount === entry.sets.length && entry.sets.length > 0;
        const isExpanded = Boolean(ui.woExpandedEx && ui.woExpandedEx[exIdx]);

        // Dedicated flat Reorder mode (same rock-solid UX as Session Builder)
        if (ui.woCompactReorder) {
          const cTarget = isRun
            ? `${entry.sets.length} × ${Storage.formatSecs(entry.sets[0]?.durationSec || rDef.sec)} • ${entry.sets[0]?.speedKph ?? rDef.speedKph} kph`
            : isTimer
              ? `${entry.sets.length} × ${Storage.formatSecs(entry.sets[0]?.durationSec || 45)}`
              : `${entry.sets.length} × ${entry.sets[0]?.reps ?? 10}`;
          return `
            <div class="builder-ex-row compact-reorder-row ${entry.supersetGroup ? "is-superset" : ""}" data-drag-idx="${exIdx}" style="${ssCol ? `--ss-color:${ssCol};border-left:4px solid ${ssCol}` : ""}">
              <div class="builder-ex-top" style="align-items:center">
                <button type="button" class="drag-handle" data-drag-handle="${exIdx}" aria-label="Drag to reorder" title="Drag to reorder">⋮⋮</button>
                <div class="compact-ex-thumb">${ex ? Illu.renderThumb(ex) : ""}</div>
                <div class="builder-ex-title-wrap">
                  <strong class="small">${esc(ex ? ex.name : entry.exerciseId)}</strong>
                  <div class="small dim">${entry.supersetGroup ? `<span class="badge badge-ss" style="padding:1px 6px;font-size:9.5px;border-color:${ssCol};color:${ssCol}">${ssLabel}</span> ` : ""}${esc(cTarget)}</div>
                </div>
                <div class="flex-row" style="gap:3px;flex-shrink:0">
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 7px;min-height:28px" data-wo-move-up="${exIdx}" ${exIdx === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 7px;min-height:28px" data-wo-move-dn="${exIdx}" ${exIdx === wo.entries.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
                </div>
              </div>
            </div>
          `;
        }

        const ssBlockOpen = isSsStart
          ? `<div class="ss-group-box" style="--ss-color:${ssCol}">
              <div class="ss-group-head">
                <span class="ss-group-title" style="display:inline-flex;align-items:center;gap:5px"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> Superset ${esc(entry.supersetGroup)}</span>
                <div class="ss-group-actions">
                  ${woSsDiffSets ? `<button type="button" class="ss-action-chip" data-wo-ss-sync="${esc(entry.supersetGroup)}">Sync Sets</button>` : ""}
                  <button type="button" class="ss-action-chip danger" data-wo-ss-ungroup="${esc(entry.supersetGroup)}">Ungroup</button>
                </div>
              </div>`
          : "";
        const ssInnerDivider = sameSupersetNext
          ? `<div class="ss-inner-divider">
              <button type="button" class="ss-inline-rest" data-wo-ss-rest="${esc(entry.supersetGroup)}">
                ↓ Transition rest: <strong>${Storage.formatSecs(ssBetweenSec)}</strong> ✎
              </button>
            </div>`
          : "";
        const ssBlockClose = isSsEnd
          ? `<div class="ss-group-foot">
              <button type="button" class="ss-round-rest" data-wo-ss-round="${esc(entry.supersetGroup)}">
                ↻ Rest after round: <strong>${Storage.formatSecs(ssRoundRestSec)}</strong> ✎
              </button>
            </div>
            </div>`
          : "";
        const betweenExConnector =
          !sameSupersetNext && exIdx < wo.entries.length - 1
            ? `<div class="ex-rest-connector"><button type="button" class="ex-rest-pill" data-edit-between-rest title="Tap to edit rest between exercises">${TIMER_ICON_SVG}<span>Rest between exercises: <strong>${Storage.formatSecs(wo.restBetweenExSec ?? 90)}</strong></span>${CHEVRON_EDIT_SVG}</button></div>`
            : "";

        return `
          ${ssBlockOpen}
          <div class="wo-ex-card ${inSsBlock ? "in-ss-group" : entry.supersetGroup ? "is-superset" : ""} ${isExpanded ? "is-expanded" : "is-collapsed"} ${opts.focusExIdx === exIdx ? "just-active" : ""}" data-ex-card="${exIdx}" style="${ssCol ? `--ss-color:${ssCol}` : ""}">
            <div class="wo-ex-head wo-ex-head-toggle" data-wo-toggle="${exIdx}" role="button" tabindex="0" aria-expanded="${isExpanded}">
              <button type="button" class="guide-avatar-btn" data-wo-info="${esc(entry.exerciseId)}" title="Tap for exercise guide">
                ${ex ? Illu.renderThumb(ex) : ""}
                <span class="guide-avatar-badge">?</span>
              </button>
              <div style="min-width:0;flex:1">
                <div class="flex-row flex-wrap" style="gap:5px;align-items:center">
                  <strong>${esc(ex ? ex.name : entry.exerciseId)}</strong>
                  ${entry.supersetGroup ? `<span class="badge badge-ss" style="border-color:${ssCol};color:${ssCol};font-size:10px;padding:1px 6px">${ssLabel}</span>` : ""}
                </div>
                <div class="small muted">
                  ${allSetsDone ? `<span style="color:var(--accent);font-weight:700">✓ ${doneSetCount}/${entry.sets.length} sets</span>` : `${doneSetCount}/${entry.sets.length} sets`}
                  ${isRun ? ` • ${entry.sets[0]?.speedKph ?? rDef.speedKph} kph${isTread ? ` • ${entry.sets[0]?.inclinePct ?? rDef.inclinePct}%` : ""} • ~${distHint}` : ex ? ` • ${esc(ex.equipment)}` : ""}
                </div>
              </div>
              <div class="wo-head-actions">
                ${
                  (isRun || (ex && (ex.trackingMode === "time" || (entry.sets || []).some((s) => Number(s.durationSec) > 0)))) && !allSetsDone
                    ? `<button type="button" class="btn btn-primary btn-sm" ${isRun ? `data-wo-quick-run="${exIdx}"` : `data-wo-quick-timed="${exIdx}"`} title="Start hands-free for all remaining sets" style="flex-shrink:0">▶ Start</button>`
                    : ""
                }
                <button type="button" class="icon-btn wo-replace-head-btn" data-wo-replace="${exIdx}" title="Replace exercise" aria-label="Replace exercise">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>
                </button>
                <span class="wo-chevron" aria-hidden="true">${isExpanded ? "▴" : "▾"}</span>
              </div>
            </div>
            ${
              isExpanded
                ? `<div class="wo-ex-body">
                    <div class="wo-meta-row">
                      <div class="wo-meta-chips">
                        ${plateHint ? `<button type="button" class="plate-hint-btn" data-open-plates="${exIdx}">◎ ${esc(plateHint)}</button>` : ""}
                        ${isRun ? `<button type="button" class="inline-rest-link" data-wo-pace-calc="${exIdx}">Pace ≈ <strong style="color:var(--accent)" data-wo-pace="${exIdx}">${paceHint}</strong> ⇄</button><button type="button" class="inline-rest-link" data-wo-interval="${exIdx}">⏱ Interval</button>` : ""}
                        ${!inSsBlock ? `<button type="button" class="inline-rest-link is-rest-editable" data-wo-set-rest="${exIdx}" title="Tap to edit rest between sets">${TIMER_ICON_SVG}<span>Set Rest: <strong>${Storage.formatSecs(entry.restSec)}</strong></span>${CHEVRON_EDIT_SVG}</button>` : ""}
                        <button type="button" class="inline-rest-link wo-history-pill" data-wo-history="${esc(entry.exerciseId)}" title="View exercise history &amp; 1RM trend">${HISTORY_ICON_SVG}<span>History</span></button>
                        <button type="button" class="inline-rest-link ${entry.note || lastNote ? "has-note" : ""}" data-wo-note-toggle="${exIdx}"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>Note</span></button>
                      </div>
                    </div>
                    ${progHint ? `<div class="prog-hint-pill">↗ ${esc(progHint)}</div>` : ""}
                    ${
                      ui.woExpandedNote && ui.woExpandedNote[exIdx]
                        ? `<input type="text" class="wo-ex-note-in" data-wo-note="${exIdx}" value="${esc(entry.note || "")}" placeholder="${lastNote ? `Prev: ${esc(lastNote)}` : "Add note..."}"/>`
                        : ""
                    }
                    <div class="set-tag-legend">Tap set #: <span class="tag-pill-w">W Warm-up</span> <span class="tag-pill-d">D Drop</span> <span class="tag-pill-f">F Failure</span></div>
                    <div class="wo-set-header">
                      <span>Set</span>
                      ${
                        isRun
                          ? isTread
                            ? `<span style="text-align:center">KPH</span><span style="text-align:center">INCL %</span><span style="text-align:center">Time</span>`
                            : `<span style="text-align:center">Prev</span><span style="text-align:center">KPH</span><span style="text-align:center">Time</span>`
                          : `<span style="text-align:center">Prev</span><button type="button" class="wo-unit-pill ${exUnit !== unit ? "is-override" : ""}" data-wo-ex-unit="${esc(entry.exerciseId)}" title="Tap to switch kg / lb for this exercise">${isCalis ? `+${exUnit.toUpperCase()}` : exUnit.toUpperCase()} ⇄</button><span style="text-align:center">${isTimer ? "Timer" : "Reps"}</span>`
                      }
                      <span style="text-align:center">RPE</span>
                      <span style="text-align:center">✓</span>
                    </div>
                    ${rows}
                    <div class="flex-between">
                      <button class="btn btn-ghost btn-sm" data-wo-addset="${exIdx}">+ Add Set</button>
                      ${entry.sets.length > 1 ? `<button class="btn btn-ghost btn-sm dim" data-wo-rmset="${exIdx}">− Remove Set</button>` : ""}
                    </div>
                  </div>`
                : ""
            }
          </div>
          ${ssInnerDivider}
          ${ssBlockClose}
          ${betweenExConnector}
        `;
      })
      .join("");

    const renderPhaseCard = (phaseKey, title, kicker) => {
      const phase = wo[phaseKey];
      if (!phase || !Array.isArray(phase.drills) || !phase.drills.length) return "";
      const doneCount = phase.drills.filter((d) => d.completed).length;
      const allDone = doneCount === phase.drills.length;
      const cls = phaseKey === "warmup" ? "warmup" : "stretch";
      if (phase.skipped || allDone) {
        return `
          <div class="phase-card ${cls} collapsed">
            <span class="small bold">${title}: ${phase.skipped ? "Skipped" : `Complete (${doneCount}/${phase.drills.length}) ✓`}</span>
            <button type="button" class="btn btn-ghost btn-sm" data-phase-undo="${phaseKey}">Undo</button>
          </div>`;
      }
      const rows = phase.drills
        .map((raw, i) => {
          const d = Defaults.enrichDrill(raw, phaseKey);
          const running = ui.phaseTimer && ui.phaseTimer.phaseKey === phaseKey && ui.phaseTimer.idx === i;
          const fake = { name: d.name, focusArea: d.focusArea, equipment: d.equipment, pattern: d.pattern };
          return `
            <div class="phase-drill-row ${d.completed ? "done" : ""}">
              <button type="button" class="guide-avatar-btn" data-phase-guide="${phaseKey}:${i}" title="Tap for guide">
                ${Illu.renderThumb(fake)}
                <span class="guide-avatar-badge">?</span>
              </button>
              <div class="phase-drill-info">
                <strong class="small">${esc(d.name)}</strong>
                <div class="small dim">${esc(d.tip || "")}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm phase-drill-swap-btn" data-phase-swap="${phaseKey}:${i}" title="Replace drill" aria-label="Replace drill"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg></button>
              <button type="button" class="timer-set-btn ${running ? "running" : ""}" style="min-width:58px" data-phase-timer="${phaseKey}:${i}">${running ? `⏸ ${Storage.formatSecs(ui.phaseTimer.remaining)}` : `▶ ${Storage.formatSecs(d.durationSec)}`}</button>
              <button type="button" class="check-btn ${d.completed ? "done" : ""}" data-phase-chk="${phaseKey}:${i}" aria-label="Done">✓</button>
            </div>`;
        })
        .join("");

      const phaseExpanded = Boolean(ui.woExpandedPhase && ui.woExpandedPhase[phaseKey]);
      return `
        <div class="phase-card ${cls}" data-phase-card="${phaseKey}">
          <div class="flex-between flex-wrap wo-ex-head-toggle" data-phase-toggle="${phaseKey}" role="button" tabindex="0" aria-expanded="${phaseExpanded}" style="gap:6px">
            <div style="min-width:0;flex:1">
              <div class="phase-kicker">${kicker} (${doneCount}/${phase.drills.length})</div>
              <strong style="font-size:15px">${title}</strong>
            </div>
            <div class="flex-row" style="gap:6px;align-items:center;flex-shrink:0">
              <button type="button" class="btn btn-primary btn-sm" data-phase-start="${phaseKey}">▶ Start</button>
              <span class="wo-chevron" aria-hidden="true">${phaseExpanded ? "▴" : "▾"}</span>
            </div>
          </div>
          ${
            phaseExpanded
              ? `<div class="flex-row flex-wrap" style="gap:4px;margin-top:4px">
                  <button type="button" class="btn btn-secondary btn-sm" data-phase-add="${phaseKey}">+ Add</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-phase-all="${phaseKey}">Done All</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-phase-skip="${phaseKey}">Skip</button>
                </div>
                ${rows}`
              : ""
          }
        </div>`;
    };

    ov.innerHTML = `
      <header class="wo-header">
        <button class="btn btn-ghost btn-sm" id="wo-min" title="Minimize">↓</button>
        <div class="wo-title-wrap">
          <h2>${esc(wo.sessionName)}</h2>
          <span class="wo-clock" id="wo-clock">${Storage.formatClock(elapsed)}</span>
        </div>
        <button class="btn btn-primary btn-sm" id="wo-finish">Finish</button>
      </header>
      <div class="wo-body">
        <div class="wo-toolbar">
          <div class="flex-row" style="gap:6px">
            ${wo.entries.length >= 2 ? `<button type="button" class="btn ${ui.woCompactReorder ? "btn-primary" : "btn-secondary"} btn-sm" id="wo-compact-toggle">${ui.woCompactReorder ? "✓ Done" : "⋮⋮ Reorder"}</button>` : ""}
          </div>
          <div class="flex-row flex-wrap" style="gap:6px">
            ${wo.entries.length >= 2 && !ui.woCompactReorder ? `<button class="btn btn-secondary btn-sm" id="wo-superset-btn" style="gap:5px"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> Superset</button>` : ""}
            <button class="btn btn-secondary btn-sm" id="wo-add-ex-top">+ Exercise</button>
          </div>
        </div>
        ${(() => {
          if (ui.woAdvisoryDismissed) return "";
          const adv = getWorkoutAdvisoryData(wo);
          if (!adv.hasAny) return "";
          const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
          return `
            <div class="wo-advisory-wrap">
              <div class="wo-advisory-bar">
                <button type="button" class="wo-advisory-toggle" id="wo-advisory-toggle">
                  <span class="wo-advisory-text">${esc(adv.summaryText)}</span>
                  <span class="small muted" style="flex-shrink:0;font-weight:600">${isViMode ? "Xem ›" : "View ›"}</span>
                </button>
                <button type="button" class="wo-advisory-dismiss" id="wo-advisory-dismiss" title="Hide for this workout" aria-label="Hide notes">✕</button>
              </div>
            </div>
          `;
        })()}
        ${renderPhaseCard("warmup", "Pre-Workout Warm-Up", "WARM-UP")}
        ${exCards}
        ${renderPhaseCard("cooldown", "Post-Workout Stretching", "COOL-DOWN & STRETCH")}
        <div class="flex-between" style="margin-top:4px">
          <button class="btn btn-danger btn-sm" id="wo-cancel">Cancel Workout</button>
          <button class="btn btn-secondary btn-sm" id="wo-add-ex">+ Add Exercise</button>
        </div>
      </div>
      ${renderRestOverlayHtml(wo, unit)}
    `;

    // Restore scroll position or smoothly scroll to the focused/next exercise card
    const newBody = ov.querySelector(".wo-body");
    if (newBody) {
      newBody.scrollTop = prevScroll;
      if (opts.focusExIdx != null) {
        const card = newBody.querySelector(`[data-ex-card="${opts.focusExIdx}"]`);
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => card.classList.remove("just-active"), 1800);
        }
      }
    }

    ov.querySelector("#wo-min").onclick = () => {
      ui.workoutMinimized = true;
      renderWorkoutOverlay();
      updateActiveBanner();
    };
    ov.querySelector("#wo-cancel").onclick = () => {
      showConfirmModal({
        title: "Discard Workout?",
        message: "Your sets from this active session will not be saved.",
        confirmText: "Discard",
        cancelText: "Keep Going",
        danger: true,
        onConfirm: () => {
          stopRestTimer();
          stopSetTimer();
          if (ui.phaseTimer && ui.phaseTimer.handle) clearInterval(ui.phaseTimer.handle);
          if (ui.phaseTimer && ui.phaseTimer.syncFn) getActiveTimerResumeHandlers().delete(ui.phaseTimer.syncFn);
          ui.phaseTimer = null;
          if (Audio && typeof Audio.stopKeepAlive === "function") Audio.stopKeepAlive();
          closeNumpad();
          clearInterval(ui.workoutTickHandle);
          ui.activeWorkout = null;
          persistActiveWorkout();
          renderWorkoutOverlay();
          updateActiveBanner();
        },
      });
    };
    ov.querySelector("#wo-finish").onclick = finishWorkout;
    ov.querySelector("#wo-add-ex").onclick = () => openQuickAddExerciseToWorkout();
    const topAdd = ov.querySelector("#wo-add-ex-top");
    if (topAdd) topAdd.onclick = () => openQuickAddExerciseToWorkout();

    const saveBetweenRest = (val) => {
      const clean = Math.max(0, Math.min(3600, Number(val) || 0));
      wo.restBetweenExSec = clean;
      const sess = getSessionById(wo.sessionId);
      if (sess) sess.restBetweenExSec = clean;
      persistActiveWorkout();
      ov.querySelectorAll("[data-edit-between-rest]").forEach((el) => {
        el.innerHTML = `${TIMER_ICON_SVG}<span>Rest between exercises: <strong>${Storage.formatSecs(clean)}</strong></span>${CHEVRON_EDIT_SVG}`;
      });
    };
    const inlineRest = ov.querySelector("#wo-between-rest-in");
    const openBetweenRestPicker = () =>
      openDurationPicker({
        title: "Rest Between Exercises",
        hint: "Applies after finishing an exercise. Tap the button below to also apply to every exercise's set rest.",
        value: wo.restBetweenExSec ?? 90,
        max: 3600,
        onApply: (sec) => {
          saveBetweenRest(sec);
          if (inlineRest) inlineRest.value = Storage.formatSecs(wo.restBetweenExSec);
        },
        secondaryLabel: "Also apply to all exercises' sets",
        onApplySecondary: (sec) => {
          saveBetweenRest(sec);
          const clean = wo.restBetweenExSec;
          wo.entries.forEach((en) => {
            en.restSec = clean;
          });
          const sess = getSessionById(wo.sessionId);
          if (sess && sess.exercises) {
            sess.restBetweenExSec = clean;
            sess.exercises.forEach((c) => {
              c.restSec = clean;
            });
            save();
          }
          persistActiveWorkout();
          if (inlineRest) inlineRest.value = Storage.formatSecs(clean);
          renderWorkoutOverlay();
        },
      });
    if (inlineRest) {
      inlineRest.onclick = () => openBetweenRestPicker();
    }

    // Warm-up & Stretching phase handlers
    const stopPhaseTimer = () => {
      if (ui.phaseTimer && ui.phaseTimer.handle) clearInterval(ui.phaseTimer.handle);
      if (ui.phaseTimer && ui.phaseTimer.syncFn) getActiveTimerResumeHandlers().delete(ui.phaseTimer.syncFn);
      ui.phaseTimer = null;
    };
    ov.querySelectorAll("[data-phase-guide]").forEach((b) => {
      b.onclick = () => {
        const [pk, idxStr] = b.dataset.phaseGuide.split(":");
        const d = wo[pk] && wo[pk].drills[Number(idxStr)];
        if (d) openDrillGuideModal(d, pk);
      };
    });
    ov.querySelectorAll("[data-phase-swap]").forEach((b) => {
      b.onclick = () => {
        const [pk, idxStr] = b.dataset.phaseSwap.split(":");
        stopPhaseTimer();
        openReplaceDrillModal(pk, Number(idxStr));
      };
    });
    ov.querySelectorAll("[data-phase-start]").forEach((b) => {
      b.onclick = () => {
        stopPhaseTimer();
        openGuidedSetupModal(b.dataset.phaseStart);
      };
    });
    ov.querySelectorAll("[data-phase-add]").forEach((b) => {
      b.onclick = () => {
        const pk = b.dataset.phaseAdd;
        stopPhaseTimer();
        openReplaceDrillModal(pk, null);
      };
    });
    ov.querySelectorAll("[data-phase-skip]").forEach((b) => {
      b.onclick = () => {
        const pk = b.dataset.phaseSkip;
        stopPhaseTimer();
        wo[pk].skipped = true;
        persistActiveWorkout();
        renderWorkoutOverlay(pk === "warmup" ? { focusExIdx: 0 } : {});
      };
    });
    ov.querySelectorAll("[data-phase-all]").forEach((b) => {
      b.onclick = () => {
        const pk = b.dataset.phaseAll;
        stopPhaseTimer();
        wo[pk].drills.forEach((d) => (d.completed = true));
        persistActiveWorkout();
        if (state.settings.soundEnabled) Audio.playBeep();
        renderWorkoutOverlay(pk === "warmup" ? { focusExIdx: 0 } : {});
      };
    });
    ov.querySelectorAll("[data-phase-undo]").forEach((b) => {
      b.onclick = () => {
        const pk = b.dataset.phaseUndo;
        wo[pk].skipped = false;
        wo[pk].drills.forEach((d) => (d.completed = false));
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-phase-chk]").forEach((b) => {
      b.onclick = () => {
        const [pk, idxStr] = b.dataset.phaseChk.split(":");
        const d = wo[pk].drills[Number(idxStr)];
        d.completed = !d.completed;
        stopPhaseTimer();
        persistActiveWorkout();
        if (d.completed && state.settings.soundEnabled) Audio.playBeep();
        const allDone = wo[pk].drills.every((x) => x.completed);
        renderWorkoutOverlay(pk === "warmup" && allDone ? { focusExIdx: 0 } : {});
      };
    });
    ov.querySelectorAll("[data-phase-timer]").forEach((b) => {
      b.onclick = () => {
        const [pk, idxStr] = b.dataset.phaseTimer.split(":");
        const idx = Number(idxStr);
        if (ui.phaseTimer && ui.phaseTimer.phaseKey === pk && ui.phaseTimer.idx === idx) {
          stopPhaseTimer();
          renderWorkoutOverlay();
          return;
        }
        stopPhaseTimer();
        const d = wo[pk].drills[idx];
        const dur = Math.max(5, Number(d.durationSec) || 30);
        const endsAt = Date.now() + dur * 1000;
        if (Audio && typeof Audio.startKeepAlive === "function") {
          Audio.startKeepAlive({ title: d.name || "Drill Timer", artist: "Fit Me", duration: dur, position: 0 });
        }
        if (state.settings.soundEnabled) Audio.playGo();
        let lastPhaseSec = dur;
        const syncPhase = () => {
          if (!ui.phaseTimer) return;
          const rem = Math.max(0, Math.ceil((ui.phaseTimer.endsAt - Date.now()) / 1000));
          const changed = rem !== lastPhaseSec;
          ui.phaseTimer.remaining = rem;
          lastPhaseSec = rem;
          const btnEl = ov.querySelector(`[data-phase-timer="${pk}:${idx}"]`);
          if (btnEl) btnEl.textContent = `⏸ ${Storage.formatSecs(rem)}`;
          if (changed && rem > 0 && state.settings.soundEnabled) {
            if (rem <= 5) Audio.playCountdownTick(rem);
            else if (typeof Audio.playRunTick === "function") Audio.playRunTick(true);
          }
          if (Audio && typeof Audio.updateMediaSession === "function") {
            Audio.updateMediaSession({
              title: `${d.name || "Drill"} • ${Storage.formatSecs(rem)}`,
              artist: "Fit Me",
              duration: dur,
              position: Math.max(0, dur - rem),
            });
          }
          if (rem <= 0) {
            d.completed = true;
            stopPhaseTimer();
            persistActiveWorkout();
            if (state.settings.soundEnabled) Audio.playTimerDone();
            notifyIfEnabled("Drill Complete ✓", d.name || "Move to the next drill", { tag: "fitme-timer-done", renotify: true });
            const allDone = wo[pk].drills.every((x) => x.completed);
            renderWorkoutOverlay(pk === "warmup" && allDone ? { focusExIdx: 0 } : {});
          }
        };
        ui.phaseTimer = { phaseKey: pk, idx, remaining: dur, endsAt, handle: null, syncFn: syncPhase };
        getActiveTimerResumeHandlers().add(syncPhase);
        ui.phaseTimer.handle = setInterval(syncPhase, 500);
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-edit-between-rest]").forEach((b) => {
      b.onclick = () => openBetweenRestPicker();
    });
    ov.querySelectorAll("[data-wo-ss-rest]").forEach((b) => {
      b.onclick = () => {
        const grp = b.dataset.woSsRest;
        const members = wo.entries.filter((e) => e.supersetGroup === grp);
        const cur = Number((members[0] && members[0].supersetRestSec) ?? wo.supersetRestSec ?? 15);
        openDurationPicker({
          title: `Superset ${grp} Transition Rest`,
          hint: "Rest time between exercises inside this superset (0s = back-to-back).",
          value: cur,
          min: 0,
          max: 300,
          onApply: (sec) => {
            members.forEach((m) => (m.supersetRestSec = sec));
            const sess = getSessionById(wo.sessionId);
            if (sess && sess.exercises) {
              sess.exercises.forEach((c) => {
                if (c.supersetGroup === grp) c.supersetRestSec = sec;
              });
              save();
            }
            persistActiveWorkout();
            renderWorkoutOverlay();
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-ss-sync]").forEach((b) => {
      b.onclick = () => {
        const grp = b.dataset.woSsSync;
        const members = wo.entries.filter((e) => e.supersetGroup === grp);
        const maxSets = Math.max(...members.map((m) => m.sets.length));
        members.forEach((m) => {
          while (m.sets.length < maxSets) {
            const last = m.sets[m.sets.length - 1] || { weight: 0, reps: 10, durationSec: 45, completed: false };
            m.sets.push({ ...last, completed: false });
          }
        });
        const sess = getSessionById(wo.sessionId);
        if (sess && sess.exercises) {
          sess.exercises.forEach((c) => {
            if (c.supersetGroup === grp) {
              c.sets = maxSets;
              ensureSetWeights(c);
            }
          });
          save();
        }
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-ss-ungroup]").forEach((b) => {
      b.onclick = () => {
        const grp = b.dataset.woSsUngroup;
        wo.entries.forEach((m) => {
          if (m.supersetGroup === grp) {
            m.supersetGroup = null;
            delete m.supersetRestSec;
          }
        });
        const sess = getSessionById(wo.sessionId);
        if (sess && sess.exercises) {
          sess.exercises.forEach((c) => {
            if (c.supersetGroup === grp) {
              delete c.supersetGroup;
              delete c.supersetRestSec;
            }
          });
          save();
        }
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-set-rest]").forEach((b) => {
      b.onclick = () => {
        const eI = Number(b.dataset.woSetRest);
        const entry = wo.entries[eI];
        if (!entry) return;
        const ex = getExerciseById(entry.exerciseId);
        openDurationPicker({
          title: entry.supersetGroup ? `Rest Between Rounds (${entry.supersetGroup})` : `Rest Between Sets`,
          hint: ex ? ex.name : "",
          value: entry.restSec ?? 60,
          min: 0,
          max: 600,
          onApply: (sec) => {
            entry.restSec = sec;
            const sess = getSessionById(wo.sessionId);
            if (sess && sess.exercises) {
              const cfg =
                (sess.exercises[eI] && sess.exercises[eI].exerciseId === entry.exerciseId && sess.exercises[eI]) ||
                sess.exercises.find((c) => c.exerciseId === entry.exerciseId);
              if (cfg) cfg.restSec = sec;
              save();
            }
            persistActiveWorkout();
            renderWorkoutOverlay({ focusExIdx: eI });
          },
        });
      };
    });

    const woCompactBtn = ov.querySelector("#wo-compact-toggle");
    if (woCompactBtn) {
      woCompactBtn.onclick = () => {
        ui.woCompactReorder = !ui.woCompactReorder;
        renderWorkoutOverlay();
      };
    }
    ov.querySelectorAll("[data-phase-toggle]").forEach((head) => {
      head.onclick = (e) => {
        if (e.target.closest("[data-phase-start]")) return;
        const pk = head.dataset.phaseToggle;
        if (!ui.woExpandedPhase) ui.woExpandedPhase = {};
        ui.woExpandedPhase[pk] = !ui.woExpandedPhase[pk];
        renderWorkoutOverlay();
      };
    });
    // Helper: after a hands-free exercise finishes all its sets, auto-trigger transition rest to the next exercise
    const finishHandsFreeExercise = (eI) => {
      const entry = wo.entries[eI];
      persistActiveWorkout();
      if (!entry) {
        renderWorkoutOverlay();
        return;
      }
      const allDone = entry.sets.length > 0 && entry.sets.every((s) => s.completed);
      if (!allDone) {
        renderWorkoutOverlay({ focusExIdx: eI });
        return;
      }
      if (!ui.woExpandedEx) ui.woExpandedEx = {};
      if (entry.supersetGroup) {
        const groupIdx = wo.entries
          .map((en, gi) => (en.supersetGroup === entry.supersetGroup ? gi : -1))
          .filter((gi) => gi >= 0);
        if (groupIdx.every((gi) => wo.entries[gi].sets.every((s) => s.completed))) {
          groupIdx.forEach((gi) => { ui.woExpandedEx[gi] = false; });
        }
      } else {
        ui.woExpandedEx[eI] = false;
      }
      const lastSetIdx = Math.max(0, entry.sets.length - 1);
      const upNext = computeUpNext(wo, eI, lastSetIdx);
      if (upNext && upNext.exIdx != null) {
        ui.woExpandedEx[upNext.exIdx] = true;
        const nextSs = wo.entries[upNext.exIdx] && wo.entries[upNext.exIdx].supersetGroup;
        if (nextSs) {
          wo.entries.forEach((en, gi) => {
            if (en.supersetGroup === nextSs) ui.woExpandedEx[gi] = true;
          });
        }
      }
      if (upNext.type === "done") {
        toast("All sets complete! Tap Finish to save.");
        renderWorkoutOverlay({ focusExIdx: eI });
      } else if (upNext.restSec > 0) {
        startRestTimer(upNext.restSec, upNext);
      } else {
        renderWorkoutOverlay({ focusExIdx: upNext.exIdx != null ? upNext.exIdx : eI });
      }
    };

    ov.querySelectorAll("[data-wo-quick-run]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const eI = Number(btn.dataset.woQuickRun);
        const entry = wo.entries[eI];
        if (!entry) return;
        const ex = getExerciseById(entry.exerciseId);
        const pendingIdx = entry.sets
          .map((s, idx) => (!s.completed ? idx : -1))
          .filter((idx) => idx >= 0);
        const targetIdx = pendingIdx.length ? pendingIdx : entry.sets.map((_, idx) => idx);
        const firstSet = entry.sets[targetIdx[0]] || entry.sets[0] || {};
        const wS = Math.max(5, Number(firstSet.durationSec) || 45);
        const rS = Math.max(0, Number(entry.restSec ?? 60));
        const rN = targetIdx.length;
        const spd = firstSet.speedKph;
        const inc = firstSet.inclinePct;
        const sub = spd ? `${spd} kph${inc != null ? ` • ${inc}%` : ""}` : "";
        launchGuidedInterval(wS, rS, rN, () => {
          finishHandsFreeExercise(eI);
        }, {
          title: ex ? ex.name : "Running Interval",
          sub,
          exercise: ex,
          onRoundDone: (roundPos) => {
            const sIdx = targetIdx[roundPos];
            if (entry.sets[sIdx]) {
              entry.sets[sIdx].completed = true;
              persistActiveWorkout();
            }
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-quick-timed]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const eI = Number(btn.dataset.woQuickTimed);
        const entry = wo.entries[eI];
        if (!entry) return;
        const ex = getExerciseById(entry.exerciseId);
        const pendingIdx = entry.sets
          .map((s, idx) => (!s.completed ? idx : -1))
          .filter((idx) => idx >= 0);
        const targetIdx = pendingIdx.length ? pendingIdx : entry.sets.map((_, idx) => idx);
        const firstSet = entry.sets[targetIdx[0]] || entry.sets[0] || {};
        const wS = Math.max(5, Number(firstSet.durationSec) || 45);
        const rS = Math.max(0, Number(entry.restSec ?? 60));
        const rN = targetIdx.length;
        launchGuidedInterval(wS, rS, rN, () => {
          finishHandsFreeExercise(eI);
        }, {
          title: ex ? ex.name : "Timed Exercise",
          sub: `${rN} set${rN > 1 ? "s" : ""} • ${Storage.formatSecs(wS)} hold`,
          exercise: ex,
          onRoundDone: (roundPos) => {
            const sIdx = targetIdx[roundPos];
            if (entry.sets[sIdx]) {
              entry.sets[sIdx].completed = true;
              persistActiveWorkout();
            }
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-toggle]").forEach((head) => {
      head.onclick = (e) => {
        if (e.target.closest("[data-wo-info], [data-wo-quick-run], [data-wo-quick-timed], [data-wo-replace]")) return;
        const idx = Number(head.dataset.woToggle);
        if (!ui.woExpandedEx) ui.woExpandedEx = {};
        ui.woExpandedEx[idx] = !ui.woExpandedEx[idx];
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-ss-round]").forEach((b) => {
      b.onclick = () => {
        const grp = b.dataset.woSsRound;
        const members = wo.entries.filter((e) => e.supersetGroup === grp);
        if (!members.length) return;
        const cur = Math.max(...members.map((m) => Number(m.restSec ?? 60)));
        openDurationPicker({
          title: `Rest After Round (${grp})`,
          hint: "Applies to all exercises in this superset",
          value: cur,
          min: 0,
          max: 600,
          onApply: (sec) => {
            members.forEach((m) => (m.restSec = sec));
            persistActiveWorkout();
            renderWorkoutOverlay();
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-move-up]").forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.woMoveUp);
        if (i <= 0) return;
        const [m] = wo.entries.splice(i, 1);
        wo.entries.splice(i - 1, 0, m);
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-move-dn]").forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.woMoveDn);
        if (i >= wo.entries.length - 1) return;
        const [m] = wo.entries.splice(i, 1);
        wo.entries.splice(i + 1, 0, m);
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    const ssBtn = ov.querySelector("#wo-superset-btn");
    if (ssBtn) {
      ssBtn.onclick = () =>
        openSupersetModal(wo.entries, () => {
          const sess = getSessionById(wo.sessionId);
          if (sess) {
            wo.entries.forEach((en) => {
              const cfg = sess.exercises.find((c) => c.exerciseId === en.exerciseId);
              if (cfg) {
                if (en.supersetGroup) cfg.supersetGroup = en.supersetGroup;
                else delete cfg.supersetGroup;
              }
            });
          }
          persistActiveWorkout();
          renderWorkoutOverlay();
        });
    }

    ov.querySelectorAll("[data-wo-info]").forEach((b) => (b.onclick = () => openExerciseDetail(b.dataset.woInfo)));
    ov.querySelectorAll("[data-wo-history]").forEach((b) => (b.onclick = () => openExerciseDetail(b.dataset.woHistory, "records")));
    const advToggle = ov.querySelector("#wo-advisory-toggle");
    if (advToggle) {
      advToggle.onclick = () => openWorkoutAdvisorySheet(wo, false);
    }
    const advDismiss = ov.querySelector("#wo-advisory-dismiss");
    if (advDismiss) {
      advDismiss.onclick = () => {
        ui.woAdvisoryDismissed = true;
        ui.woAdvisoryOpen = false;
        renderWorkoutOverlay();
      };
    }
    if (ui.woCompactReorder) {
      bindDragReorder(ov, ".compact-reorder-row", (fromIdx, toIdx) => {
        const [moved] = wo.entries.splice(fromIdx, 1);
        wo.entries.splice(toIdx, 0, moved);
        persistActiveWorkout();
        renderWorkoutOverlay();
      }, { wholeRow: true });
    }
    ov.querySelectorAll("[data-open-plates]").forEach((b) => {
      b.onclick = () => {
        const eI = Number(b.dataset.openPlates);
        const ex = getExerciseById(wo.entries[eI].exerciseId);
        const firstUnfinished = wo.entries[eI].sets.findIndex((s) => !s.completed);
        const sI = firstUnfinished >= 0 ? firstUnfinished : 0;
        if (isKettlebellLike(ex)) openKettlebellPickerModal(eI, sI);
        else openPlateCalculatorModal(eI, sI);
      };
    });
    ov.querySelectorAll("[data-wo-replace]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); openReplaceExerciseModal(Number(b.dataset.woReplace)); }));
    ov.querySelectorAll("[data-wo-rpe]").forEach((b) => {
      b.onclick = () => {
        const [eI, sI] = b.dataset.woRpe.split(":").map(Number);
        const st = wo.entries[eI] && wo.entries[eI].sets[sI];
        if (!st) return;
        const order = [0, 7, 8, 9, 10, 6];
        const cur = order.indexOf(Number(st.rpe) || 0);
        const next = order[(cur + 1) % order.length];
        st.rpe = next || undefined;
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-tag]").forEach((b) => {
      b.onclick = () => {
        const [eI, sI] = b.dataset.woTag.split(":").map(Number);
        const st = wo.entries[eI] && wo.entries[eI].sets[sI];
        if (!st) return;
        const order = ["", "W", "D", "F"];
        const cur = order.indexOf(st.tag || "");
        st.tag = order[(cur + 1) % order.length];
        persistActiveWorkout();
        renderWorkoutOverlay();
      };
    });
    ov.querySelectorAll("[data-wo-note-toggle]").forEach((btn) => {
      btn.onclick = () => {
        const eI = Number(btn.dataset.woNoteToggle);
        if (!ui.woExpandedNote) ui.woExpandedNote = {};
        ui.woExpandedNote[eI] = !ui.woExpandedNote[eI];
        renderWorkoutOverlay();
        if (ui.woExpandedNote[eI]) {
          setTimeout(() => {
            const inp = ov.querySelector(`[data-wo-note="${eI}"]`);
            if (inp) inp.focus();
          }, 30);
        }
      };
    });
    ov.querySelectorAll("[data-wo-note]").forEach((inp) => {
      inp.oninput = () => {
        const eI = Number(inp.dataset.woNote);
        if (wo.entries[eI]) {
          wo.entries[eI].note = inp.value;
          persistActiveWorkout();
        }
      };
    });
    ov.querySelectorAll("[data-wo-pace-calc]").forEach((b) => {
      b.onclick = () => {
        const eI = Number(b.dataset.woPaceCalc);
        const entry = wo.entries[eI];
        if (!entry) return;
        const curKph = entry.sets[0] && entry.sets[0].speedKph != null ? entry.sets[0].speedKph : 8;
        openPaceCalculatorModal(curKph, (newKph) => {
          entry.sets.forEach((s) => (s.speedKph = newKph));
          persistActiveWorkout();
          renderWorkoutOverlay();
        });
      };
    });
    ov.querySelectorAll("[data-wo-interval]").forEach((b) => {
      b.onclick = () => {
        const eI = Number(b.dataset.woInterval);
        const entry = wo.entries[eI];
        if (!entry) return;
        const ex = getExerciseById(entry.exerciseId);
        const firstSet = entry.sets[0] || {};
        const spd = firstSet.speedKph;
        const inc = firstSet.inclinePct;
        const sub = spd ? `${spd} kph${inc != null ? ` • ${inc}%` : ""}` : "";
        const defWork = Math.max(5, Number(firstSet.durationSec) || 45);
        const defRest = Math.max(0, Number(entry.restSec ?? 60));
        const defRounds = Math.max(1, entry.sets.length || 1);
        openIntervalTimerModal(defWork, defRest, defRounds, (totalSec) => {
          if (entry.sets[0]) {
            entry.sets[0].durationSec = totalSec;
            persistActiveWorkout();
          }
          finishHandsFreeExercise(eI);
        }, {
          title: ex ? ex.name : "Running Interval",
          sub,
          onRoundDone: (roundPos) => {
            if (entry.sets[roundPos]) {
              entry.sets[roundPos].completed = true;
              persistActiveWorkout();
            }
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-spd]").forEach((inp) => {
      inp.onclick = () => {
        const [eI, sI] = inp.dataset.woSpd.split(":").map(Number);
        const ex = getExerciseById(wo.entries[eI].exerciseId);
        openNumpad({
          label: `${ex ? ex.name : ""} • Speed (kph)`,
          value: inp.value,
          unitSuffix: "kph",
          allowDecimal: true,
          step: 0.5,
          inputEl: inp,
          onDone: (num) => {
            const v = Math.max(0.5, Math.min(40, Number(num) || 0));
            wo.entries[eI].sets[sI].speedKph = v;
            inp.value = String(v);
            const paceEl = ov.querySelector(`[data-wo-pace="${eI}"]`);
            if (paceEl) paceEl.textContent = formatPaceFromKph(v);
            const distEl = ov.querySelector(`[data-wo-dist="${eI}"]`);
            if (distEl) distEl.textContent = formatKm(calcEntryDistanceKm(wo.entries[eI].sets));
            persistActiveWorkout();
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-inc]").forEach((inp) => {
      inp.onclick = () => {
        const [eI, sI] = inp.dataset.woInc.split(":").map(Number);
        const ex = getExerciseById(wo.entries[eI].exerciseId);
        openNumpad({
          label: `${ex ? ex.name : ""} • Incline (%)`,
          value: inp.value,
          unitSuffix: "%",
          allowDecimal: true,
          step: 0.5,
          inputEl: inp,
          onDone: (num) => {
            const v = Math.max(0, Math.min(30, Number(num) || 0));
            wo.entries[eI].sets[sI].inclinePct = v;
            inp.value = String(v);
            persistActiveWorkout();
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-ex-unit]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const exId = btn.dataset.woExUnit;
        const card = btn.closest("[data-ex-card]");
        const focusExIdx = card ? Number(card.dataset.exCard) : ui.lastFocusExIdx;
        const nextU = toggleExerciseUnit(exId);
        renderWorkoutOverlay({ focusExIdx });
      };
    });
    ov.querySelectorAll("[data-wo-wt]").forEach((inp) => {
      inp.onclick = () => {
        const [eI, sI] = inp.dataset.woWt.split(":").map(Number);
        ui.lastFocusExIdx = eI;
        const ex = getExerciseById(wo.entries[eI].exerciseId);
        const exUnit = getExerciseUnit(wo.entries[eI].exerciseId);
        const equipButton = isBarbellLike(ex)
          ? { label: "Barbell Plates", onClick: () => openPlateCalculatorModal(eI, sI) }
          : isDumbbellLike(ex)
          ? { label: "Dumbbell Load", onClick: () => openPlateCalculatorModal(eI, sI) }
          : isKettlebellLike(ex)
          ? { label: "Kettlebell", onClick: () => openKettlebellPickerModal(eI, sI) }
          : null;

        const isCalis = isCalisthenicsEx(ex);
        const rawCur = Storage.fromKg((wo.entries[eI].sets[sI] && wo.entries[eI].sets[sI].weight) || 0, exUnit);
        openNumpad({
          label: isCalis
            ? `${ex ? ex.name : ""} • Set ${sI + 1} (+Weighted / -Assisted)`
            : `${ex ? ex.name : ""} • Set ${sI + 1} Weight`,
          value: String(rawCur),
          unitSuffix: exUnit,
          allowDecimal: true,
          allowNegative: isCalis,
          step: exUnit === "lb" ? 5 : 2.5,
          inputEl: inp,
          equipButton,
          onChange: (num) => {
            wo.entries[eI].sets[sI].weight = Storage.toKg(num, exUnit);
            if (isCalis) inp.value = formatCalisWeightInput(wo.entries[eI].sets[sI].weight, exUnit);
            persistActiveWorkout();
            const card = ov.querySelector(`[data-ex-card="${eI}"]`);
            const hintBtn = card && card.querySelector("[data-open-plates]");
            if (hintBtn && ex) hintBtn.textContent = `◎ ${formatPlateHint(ex, wo.entries[eI], exUnit)}`;
          },
          onDone: (num) => {
            wo.entries[eI].sets[sI].weight = Storage.toKg(num, exUnit);
            if (isCalis) inp.value = formatCalisWeightInput(wo.entries[eI].sets[sI].weight, exUnit);
            persistActiveWorkout();
          },
        });
      };
    });
    ov.querySelectorAll("[data-wo-rep]").forEach((inp) => {
      inp.onclick = () => {
        const [eI, sI] = inp.dataset.woRep.split(":").map(Number);
        ui.lastFocusExIdx = eI;
        const ex = getExerciseById(wo.entries[eI].exerciseId);
        openNumpad({
          label: `${ex ? ex.name : ""} • Set ${sI + 1} Reps`,
          value: inp.value,
          unitSuffix: "reps",
          allowDecimal: false,
          step: 1,
          inputEl: inp,
          onChange: (num) => {
            wo.entries[eI].sets[sI].reps = Math.max(0, Math.round(num));
            persistActiveWorkout();
          },
        });
      };
    });
    ov.querySelectorAll("[data-st-btn]").forEach((btn) => {
      btn.onclick = () => {
        const [eI, sI] = btn.dataset.stBtn.split(":").map(Number);
        ui.lastFocusExIdx = eI;
        toggleSetTimer(eI, sI);
      };
    });
    ov.querySelectorAll("[data-wo-check]").forEach((btn) => {
      btn.onclick = () => {
        const [eI, sI] = btn.dataset.woCheck.split(":").map(Number);
        ui.lastFocusExIdx = eI;
        const entry = wo.entries[eI];
        const st = entry.sets[sI];
        st.completed = !st.completed;
        persistActiveWorkout();
        if (st.completed) {
          if (state.settings.soundEnabled) Audio.playBeep();
          const upNext = computeUpNext(wo, eI, sI);
          // Auto-collapse completed exercise (or completed superset group) and expand the next active exercise
          if (!ui.woExpandedEx) ui.woExpandedEx = {};
          const entryAllDone = entry.sets.every((s) => s.completed);
          if (entryAllDone) {
            if (entry.supersetGroup) {
              const groupIdx = wo.entries
                .map((en, gi) => (en.supersetGroup === entry.supersetGroup ? gi : -1))
                .filter((gi) => gi >= 0);
              const groupAllDone = groupIdx.every((gi) => wo.entries[gi].sets.every((s) => s.completed));
              if (groupAllDone) {
                groupIdx.forEach((gi) => { ui.woExpandedEx[gi] = false; });
              }
            } else {
              ui.woExpandedEx[eI] = false;
            }
          }
          if (upNext && upNext.exIdx != null) {
            ui.woExpandedEx[upNext.exIdx] = true;
            const nextSs = wo.entries[upNext.exIdx] && wo.entries[upNext.exIdx].supersetGroup;
            if (nextSs) {
              wo.entries.forEach((en, gi) => {
                if (en.supersetGroup === nextSs) ui.woExpandedEx[gi] = true;
              });
            }
          }
          if (upNext.type === "done") {
            toast("All sets complete! Tap Finish to save.");
            renderWorkoutOverlay({ focusExIdx: eI });
          } else {
            startRestTimer(upNext.restSec, upNext);
          }
        } else {
          renderWorkoutOverlay({ focusExIdx: eI });
        }
      };
    });
    ov.querySelectorAll("[data-wo-addset]").forEach((btn) => {
      btn.onclick = () => {
        const eI = Number(btn.dataset.woAddset);
        const entry = wo.entries[eI];
        const last = entry.sets[entry.sets.length - 1] || {};
        entry.sets.push({ ...last, completed: false });
        persistActiveWorkout();
        renderWorkoutOverlay({ focusExIdx: eI });
      };
    });
    ov.querySelectorAll("[data-wo-rmset]").forEach((btn) => {
      btn.onclick = () => {
        const eI = Number(btn.dataset.woRmset);
        wo.entries[eI].sets.pop();
        persistActiveWorkout();
        renderWorkoutOverlay({ focusExIdx: eI });
      };
    });
    const rm = ov.querySelector("#rest-minus");
    if (rm) rm.onclick = () => {
      if (!ui.restTimer) return;
      const nextRem = Math.max(1, ui.restTimer.remaining - 15);
      ui.restTimer.remaining = nextRem;
      ui.restTimer.endsAt = Date.now() + nextRem * 1000;
      updateRestOverlayTick();
    };
    const rp = ov.querySelector("#rest-plus");
    if (rp) rp.onclick = () => {
      if (!ui.restTimer) return;
      const nextRem = ui.restTimer.remaining + 15;
      ui.restTimer.remaining = nextRem;
      ui.restTimer.endsAt = Date.now() + nextRem * 1000;
      ui.restTimer.total = Math.max(ui.restTimer.total, nextRem);
      updateRestOverlayTick();
    };
    const rs = ov.querySelector("#rest-skip");
    if (rs) rs.onclick = () => {
      const focusExIdx = ui.restTimer && ui.restTimer.upNext && ui.restTimer.upNext.exIdx != null
        ? ui.restTimer.upNext.exIdx
        : ui.lastFocusExIdx;
      stopRestTimer();
      renderWorkoutOverlay({ focusExIdx });
    };
  }

  function openQuickAddExerciseToWorkout() {
    const wo = ui.activeWorkout;
    if (!wo) return;
    const sess = getSessionById(wo.sessionId);
    const focusAreas = Array.isArray(wo.focusAreas) && wo.focusAreas.length ? wo.focusAreas : getSessionFocusAreas(sess);
    let q = "";
    let filterArea = "All";
    let filterEquip = "All";

    function renderHits(root) {
      const list = root.querySelector("#qa-list");
      if (!list) return;
      const filtered = allExercises().filter((e) => {
        if (filterArea !== "All" && e.focusArea !== filterArea) return false;
        if (filterEquip !== "All" && e.equipment !== filterEquip) return false;
        if (q && !`${e.name} ${e.focusArea} ${e.equipment}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const ranked = rankExercisesForSession(filtered, focusAreas, wo.entries).slice(0, 50);
      list.innerHTML = ranked.length
        ? ranked
            .map(({ ex: e, reason, tagType, isAdded }) => {
              const tag = reason
                ? `<span class="smart-tag ${tagType === "added" ? "added" : tagType === "synergy" ? "synergy" : ""}">${esc(reason)}</span>`
                : "";
              return `
                <button type="button" class="history-item" style="width:100%;text-align:left;cursor:pointer;gap:10px" data-qa-pick="${esc(e.id)}">
                  <div class="thumb-mini">${Illu.renderThumb(e)}</div>
                  <div style="min-width:0;flex:1">
                    <div class="flex-row flex-wrap" style="gap:4px">
                      <strong>${esc(e.name)}</strong>
                      ${tag}
                    </div>
                    <div class="small muted">${esc(e.focusArea)} • ${esc(e.equipment)} • ${e.countType === "timer" ? "Timer" : "Reps"}</div>
                  </div>
                  <span class="badge ${isAdded ? "" : "badge-accent"}">${isAdded ? "+ Again" : "+ Add"}</span>
                </button>`;
            })
            .join("")
        : '<div class="empty-state">No matching exercises found.</div>';

      list.querySelectorAll("[data-qa-pick]").forEach((b) => {
        b.onclick = () => {
          const ex = getExerciseById(b.dataset.qaPick);
          if (!ex) return;
          wo.entries.push(
            buildWorkoutEntry(
              {
                exerciseId: ex.id,
                sets: 3,
                targetReps: ex.countType === "timer" ? undefined : 10,
                targetSec: ex.countType === "timer" ? 45 : undefined,
                targetWeight: 0,
                restSec: 60,
              },
              wo.sessionId
            )
          );
          persistActiveWorkout();
          closeModal();
          renderWorkoutOverlay({ focusExIdx: wo.entries.length - 1 });
        };
      });
    }

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Add Exercise to Workout</h3>
          <div class="small muted">Suggested for: ${esc(focusAreas.slice(0, 3).join(", "))}</div>
        </div>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="overflow:hidden;padding-bottom:10px">
        <div class="picker-body-flex">
          <input type="search" class="text-input" id="qa-search" placeholder="Search exercises..."/>
          <div class="filter-select-row">
            <select class="select-input" id="qa-area-sel" aria-label="Filter by focus area">
              <option value="All">All Focus Areas</option>
              ${FOCUS_AREAS.map((f) => `<option value="${esc(f)}">${esc(f)}</option>`).join("")}
            </select>
            <select class="select-input" id="qa-equip-sel" aria-label="Filter by equipment">
              <option value="All">All Equipment</option>
              ${EQUIPMENT_LIST.map((eq) => `<option value="${esc(eq)}">${esc(eq)}</option>`).join("")}
            </select>
          </div>
          <div class="history-list picker-scroll-list" id="qa-list"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close-modal>Cancel</button>
      </div>
      `,
      (root) => {
        const si = root.querySelector("#qa-search");
        const areaSel = root.querySelector("#qa-area-sel");
        const equipSel = root.querySelector("#qa-equip-sel");
        si.oninput = () => {
          q = si.value.trim().toLowerCase();
          renderHits(root);
        };
        areaSel.onchange = () => {
          filterArea = areaSel.value;
          renderHits(root);
        };
        equipSel.onchange = () => {
          filterEquip = equipSel.value;
          renderHits(root);
        };
        renderHits(root);
      },
      { sheetClass: "modal-picker-tall" }
    );
  }

  function detectSessionTargetChanges(wo) {
    const sess = getSessionById(wo.sessionId);
    if (!sess || !Array.isArray(sess.exercises)) return [];
    const changes = [];
    wo.entries.forEach((en) => {
      const cfg = sess.exercises.find((c) => c.exerciseId === en.exerciseId);
      if (!cfg) return;
      const doneSets = en.sets.filter((s) => s.completed);
      if (!doneSets.length) return;
      const ex = getExerciseById(en.exerciseId);
      const isRun = isRunningEx(ex);
      const isTread = isTreadmillEx(ex);
      const rDef = isRun ? getRunningDefaults(ex) : null;
      const isTimer = isRun || en.countType === "timer";
      const totalSetsCount = Math.max(Number(cfg.sets) || en.sets.length, en.sets.length);

      if (isRun) {
        const oldSpeeds = Array.isArray(cfg.setSpeeds) && cfg.setSpeeds.length
          ? cfg.setSpeeds.map((v) => Number(v) || rDef.speedKph)
          : Array.from({ length: totalSetsCount }, () => Number(cfg.targetSpeedKph ?? rDef.speedKph));
        const oldInclines = isTread
          ? (Array.isArray(cfg.setInclines) && cfg.setInclines.length
              ? cfg.setInclines.map((v) => Number(v) || 0)
              : Array.from({ length: totalSetsCount }, () => Number(cfg.targetInclinePct ?? rDef.inclinePct)))
          : [];
        const oldVals = Array.isArray(cfg.setSecs) && cfg.setSecs.length
          ? cfg.setSecs.map((v) => Number(v) || rDef.sec)
          : Array.from({ length: totalSetsCount }, () => Number(cfg.targetSec) || rDef.sec);

        const nextSpeeds = Array.from({ length: totalSetsCount }, (_, i) =>
          oldSpeeds[i] != null ? oldSpeeds[i] : oldSpeeds[oldSpeeds.length - 1] || rDef.speedKph
        );
        const nextInclines = isTread
          ? Array.from({ length: totalSetsCount }, (_, i) =>
              oldInclines[i] != null ? oldInclines[i] : oldInclines[oldInclines.length - 1] || 0
            )
          : [];
        const nextVals = Array.from({ length: totalSetsCount }, (_, i) =>
          oldVals[i] != null ? oldVals[i] : oldVals[oldVals.length - 1] || rDef.sec
        );

        const setDiffs = [];
        for (let i = 0; i < en.sets.length; i++) {
          const s = en.sets[i];
          if (!s.completed) continue;
          const oldSpd = nextSpeeds[i];
          const newSpd = Number(s.speedKph ?? oldSpd);
          const oldInc = isTread ? nextInclines[i] : 0;
          const newInc = isTread ? Number(s.inclinePct ?? oldInc) : 0;
          const oldV = nextVals[i];
          const newV = Number(s.durationSec) || 0;

          const spdChanged = Math.abs(newSpd - oldSpd) >= 0.05;
          const incChanged = isTread && Math.abs(newInc - oldInc) >= 0.1;
          const vChanged = newV > 0 && newV !== oldV;

          if (spdChanged || incChanged || vChanged) {
            if (spdChanged) nextSpeeds[i] = newSpd;
            if (incChanged) nextInclines[i] = newInc;
            if (vChanged) nextVals[i] = newV;
            setDiffs.push({
              setNum: i + 1,
              oldSpd,
              newSpd,
              spdChanged,
              oldInc,
              newInc,
              incChanged,
              oldV,
              newV,
              vChanged,
            });
          }
        }
        if (setDiffs.length) {
          changes.push({
            cfg,
            isRun: true,
            isTread,
            isTimer: true,
            name: ex ? ex.name : en.exerciseId,
            setDiffs,
            nextSpeeds,
            nextInclines,
            nextVals,
            newSetsCount: totalSetsCount,
          });
        }
        return;
      }

      const oldWeights = Array.isArray(cfg.setWeights) && cfg.setWeights.length
        ? cfg.setWeights.map((w) => Number(w) || 0)
        : Array.from({ length: totalSetsCount }, () => Number(cfg.targetWeight) || 0);
      const oldVals = isTimer
        ? Array.isArray(cfg.setSecs) && cfg.setSecs.length
          ? cfg.setSecs.map((v) => Number(v) || 45)
          : Array.from({ length: totalSetsCount }, () => Number(cfg.targetSec) || 45)
        : Array.isArray(cfg.setReps) && cfg.setReps.length
        ? cfg.setReps.map((v) => Number(v) || 10)
        : Array.from({ length: totalSetsCount }, () => Number(cfg.targetReps) || 10);

      const nextWeights = Array.from({ length: totalSetsCount }, (_, i) =>
        oldWeights[i] != null ? oldWeights[i] : oldWeights[oldWeights.length - 1] || 0
      );
      const nextVals = Array.from({ length: totalSetsCount }, (_, i) =>
        oldVals[i] != null ? oldVals[i] : oldVals[oldVals.length - 1] || (isTimer ? 45 : 10)
      );

      const setDiffs = [];
      for (let i = 0; i < en.sets.length; i++) {
        const s = en.sets[i];
        if (!s.completed) continue;
        const oldW = nextWeights[i] || 0;
        const newW = Number(s.weight) || 0;
        const oldV = nextVals[i] || (isTimer ? 45 : 10);
        const newV = Number(isTimer ? s.durationSec : s.reps) || 0;

        const wChanged = Math.abs(newW - oldW) >= 0.05;
        const vChanged = newV > 0 && newV !== oldV;

        if (wChanged || vChanged) {
          if (wChanged) nextWeights[i] = newW;
          if (vChanged) nextVals[i] = newV;
          setDiffs.push({
            setNum: i + 1,
            oldW,
            newW,
            wChanged,
            oldV,
            newV,
            vChanged,
          });
        }
      }

      if (setDiffs.length) {
        changes.push({
          cfg,
          isRun: false,
          isTread: false,
          isTimer,
          name: ex ? ex.name : en.exerciseId,
          setDiffs,
          nextWeights,
          nextVals,
          newSetsCount: totalSetsCount,
        });
      }
    });
    return changes;
  }

  function promptWeightUpdatesThenFinish(wo, totalSets, totalVolume) {
    const changes = detectSessionTargetChanges(wo);
    if (!changes.length) {
      commitFinishWorkout(wo, totalSets, totalVolume);
      return;
    }
    const unit = state.settings.unit;
    const fmtWt = (kg) => `${Storage.fromKg(kg, unit)} ${unit}`;
    const fmtPair = (kg, val, isTimer, wHi, vHi) => {
      const wtHtml = wHi ? `<span class="diff-hi">${esc(fmtWt(kg))}</span>` : `<span>${esc(fmtWt(kg))}</span>`;
      const vText = isTimer ? Storage.formatSecs(val) : `${val} reps`;
      const vHtml = vHi ? `<span class="diff-hi">${esc(vText)}</span>` : `<span>${esc(vText)}</span>`;
      return isTimer ? `${wtHtml} <span class="dim">•</span> ${vHtml}` : `${wtHtml} <span class="dim">×</span> ${vHtml}`;
    };
    const fmtRunPair = (spd, inc, sec, isTread, spdHi, incHi, vHi) => {
      const spdHtml = spdHi ? `<span class="diff-hi">${esc(`${spd} kph`)}</span>` : `<span>${esc(`${spd} kph`)}</span>`;
      const incPart = isTread
        ? ` <span class="dim">•</span> ${incHi ? `<span class="diff-hi">${esc(`${inc}%`)}</span>` : `<span>${esc(`${inc}%`)}</span>`}`
        : "";
      const vHtml = vHi ? `<span class="diff-hi">${esc(Storage.formatSecs(sec))}</span>` : `<span>${esc(Storage.formatSecs(sec))}</span>`;
      return `${spdHtml}${incPart} <span class="dim">•</span> ${vHtml}`;
    };

    const diffHtml = changes
      .map(
        (c, ci) => `
        <div class="wt-diff-card">
          <label class="wt-diff-head">
            <input type="checkbox" class="wt-diff-chk" data-diff-idx="${ci}" checked/>
            <strong>${esc(c.name)}</strong>
            <span class="badge">${c.setDiffs.length} ${c.setDiffs.length === 1 ? "set" : "sets"}</span>
          </label>
          <div class="wt-diff-table">
            <div class="wt-diff-tr wt-diff-th">
              <span>Set</span>
              <span>Old</span>
              <span>New</span>
            </div>
            ${c.setDiffs
              .map(
                (d) => `
              <div class="wt-diff-tr">
                <span class="wt-diff-set">Set ${d.setNum}</span>
                <span class="wt-diff-old">${c.isRun ? fmtRunPair(d.oldSpd, d.oldInc, d.oldV, c.isTread, false, false, false) : fmtPair(d.oldW, d.oldV, c.isTimer, false, false)}</span>
                <span class="wt-diff-new">${c.isRun ? fmtRunPair(d.newSpd, d.newInc, d.newV, c.isTread, d.spdChanged, d.incChanged, d.vChanged) : fmtPair(d.newW, d.newV, c.isTimer, d.wChanged, d.vChanged)}</span>
              </div>`
              )
              .join("")}
          </div>
        </div>`
      )
      .join("");

    openModal(
      `
      <div class="modal-header">
        <div>
          <h3 class="modal-title">Update Session Targets?</h3>
          <div class="small muted">Save your updated targets to "${esc(wo.sessionName)}" for next time.</div>
        </div>
        <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
      </div>
      <div class="modal-body">
        <div class="wt-diff-list">${diffHtml}</div>
      </div>
      <div class="modal-footer" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button class="btn btn-secondary" id="wu-keep-old">Keep Old</button>
        <button class="btn btn-primary" id="wu-save-new">Save Changes</button>
      </div>
      `,
      (root) => {
        root.querySelector("#wu-keep-old").onclick = () => {
          closeModal();
          commitFinishWorkout(wo, totalSets, totalVolume);
        };
        root.querySelector("#wu-save-new").onclick = () => {
          let updatedCount = 0;
          root.querySelectorAll(".wt-diff-chk").forEach((chk) => {
            if (!chk.checked) return;
            const c = changes[Number(chk.dataset.diffIdx)];
            if (!c) return;
            if (c.isRun) {
              c.cfg.setSpeeds = c.nextSpeeds.slice();
              c.cfg.targetSpeedKph = c.nextSpeeds[0];
              if (c.isTread) {
                c.cfg.setInclines = c.nextInclines.slice();
                c.cfg.targetInclinePct = c.nextInclines[0];
              }
              c.cfg.setSecs = c.nextVals.slice();
              c.cfg.targetSec = c.nextVals[0] || 60;
            } else {
              c.cfg.setWeights = c.nextWeights.slice();
              c.cfg.targetWeight = c.nextWeights[0] || 0;
              if (c.isTimer) {
                c.cfg.setSecs = c.nextVals.slice();
                c.cfg.targetSec = c.nextVals[0] || 45;
              } else {
                c.cfg.setReps = c.nextVals.slice();
                c.cfg.targetReps = c.nextVals[0] || 10;
              }
            }
            if (c.newSetsCount > (c.cfg.sets || 0)) c.cfg.sets = c.newSetsCount;
            updatedCount += 1;
          });
          if (updatedCount > 0) {
            save();
          }
          closeModal();
          commitFinishWorkout(wo, totalSets, totalVolume);
        };
      },
      { isDialog: true }
    );
  }

  function finishWorkout() {
    const wo = ui.activeWorkout;
    if (!wo) return;
    let totalSets = 0;
    let totalPlanned = 0;
    let totalVolume = 0;
    wo.entries.forEach((en) => {
      const ex = getExerciseById(en.exerciseId);
      totalPlanned += en.sets.length;
      en.sets.forEach((s) => {
        if (s.completed) {
          if (s.tag !== "W") totalSets += 1;
          if (s.reps && s.tag !== "W") {
            const effKg = getEffectiveLoadKg(ex, s.weight);
            totalVolume += effKg * s.reps;
          }
        }
      });
    });

    if (totalSets === 0) {
      showConfirmModal({
        title: "Save Empty Workout?",
        message: `0 of ${totalPlanned} sets are checked off yet. Save this workout anyway?`,
        confirmText: "Save Anyway",
        onConfirm: () => commitFinishWorkout(wo, totalSets, totalVolume),
      });
      return;
    }

    if (totalSets < totalPlanned) {
      const left = totalPlanned - totalSets;
      showConfirmModal({
        title: "Unfinished Sets Remaining",
        message: `You completed ${totalSets} of ${totalPlanned} sets (${left} remaining). Finish workout anyway?`,
        confirmText: "Finish Anyway",
        cancelText: "Keep Training",
        onConfirm: () => promptWeightUpdatesThenFinish(wo, totalSets, totalVolume),
      });
      return;
    }

    promptWeightUpdatesThenFinish(wo, totalSets, totalVolume);
  }

  function commitFinishWorkout(wo, totalSets, totalVolume) {
    const unit = state.settings.unit;
    // Detect PRs BEFORE appending this workout to history
    const newPrs = [];
    const sessionMuscles = new Set();
    (wo.entries || []).forEach((en) => {
      const ex = getExerciseById(en.exerciseId);
      if (!ex) return;
      const done = (en.sets || []).filter((s) => s.completed && s.tag !== "W");
      if (!done.length) return;
      if (ex.focusArea && ex.focusArea !== "Full Body") sessionMuscles.add(ex.focusArea);
      const prev = getExerciseRecords(en.exerciseId);
      if (!prev.points.length) return; // Require at least 1 prior session to celebrate a beaten PR
      if (isRunningEx(ex)) {
        const curSpd = Math.max(0, ...done.map((s) => Number(s.speedKph) || 0));
        if (curSpd > prev.bestSpeedKph + 0.05) {
          newPrs.push({ name: ex.name, detail: `${curSpd.toFixed(1)} kph (${formatPaceFromKph(curSpd)})` });
        }
      } else if (ex.countType === "timer") {
        const curSec = Math.max(0, ...done.map((s) => Number(s.durationSec) || 0));
        if (curSec > prev.bestSec) {
          newPrs.push({ name: ex.name, detail: `${Storage.formatSecs(curSec)} hold` });
        }
      } else {
        const isCalis = isCalisthenicsEx(ex);
        const cur1rm = Math.max(
          0,
          ...done.map((s) => {
            const effW = isCalis ? getEffectiveLoadKg(ex, s.weight) : Number(s.weight) || 0;
            return estimate1RM(effW, s.reps);
          })
        );
        const curReps = Math.max(0, ...done.map((s) => Number(s.reps) || 0));
        if (cur1rm > 0 && cur1rm > prev.best1RM + 0.4) {
          newPrs.push({ name: ex.name, detail: `Est. 1RM ${Storage.formatWeight(cur1rm, unit, 1)}` });
        } else if (prev.best1RM <= 0 && curReps > prev.bestReps) {
          newPrs.push({ name: ex.name, detail: `${curReps} reps` });
        }
      }
    });

    const durationSec = Math.max(10, Math.floor((Date.now() - wo.startTime) / 1000));
    const finishedDate = new Date().toISOString();
    const savedWorkout = {
      id: Storage.uid("wo"),
      sessionId: wo.sessionId,
      sessionName: wo.sessionName,
      date: finishedDate,
      durationSec,
      totalVolume,
      totalSets,
      entries: wo.entries,
    };
    state.workoutHistory.push(savedWorkout);
    save();
    if (window.FitFirebaseSync && typeof window.FitFirebaseSync.saveWorkoutMonthForDate === "function") {
      window.FitFirebaseSync.saveWorkoutMonthForDate(finishedDate, state.workoutHistory);
    }
    stopRestTimer();
    stopSetTimer();
    if (ui.phaseTimer && ui.phaseTimer.handle) clearInterval(ui.phaseTimer.handle);
    if (ui.phaseTimer && ui.phaseTimer.syncFn) getActiveTimerResumeHandlers().delete(ui.phaseTimer.syncFn);
    ui.phaseTimer = null;
    if (Audio && typeof Audio.stopKeepAlive === "function") Audio.stopKeepAlive();
    clearInterval(ui.workoutTickHandle);
    ui.activeWorkout = null;
    ui.workoutMinimized = false;
    persistActiveWorkout();
    renderWorkoutOverlay();
    updateActiveBanner();
    if (state.settings.soundEnabled) Audio.playWorkoutDone();

    // Weekly MAV muscle volume impact for muscles hit today
    const weekStart = startOfWeekSun();
    const weekWo = state.workoutHistory.filter((w) => new Date(w.date) >= weekStart);
    const weekFreq = computeMuscleFrequency(weekWo);
    const volChipsHtml = [...sessionMuscles]
      .map((m) => {
        const sets = weekFreq.counts[m] || 0;
        const zone = sets >= 20 ? "high" : sets >= 10 ? "opt" : "low";
        const lbl = sets >= 20 ? "High" : sets >= 10 ? "MAV ✓" : `${sets}/10`;
        return `<span class="post-wo-vol-pill is-${zone}"><strong>${esc(m)}</strong> ${sets}s · ${lbl}</span>`;
      })
      .join("");

    const prBannerHtml = newPrs.length
      ? `<div class="pr-celebration-card">
           <div class="small bold" style="color:var(--accent);margin-bottom:4px">🏆 ${newPrs.length} New PR${newPrs.length > 1 ? "s" : ""} Hit Today!</div>
           ${newPrs
             .slice(0, 4)
             .map((p) => `<div class="small"><strong>${esc(p.name)}</strong> — ${esc(p.detail)}</div>`)
             .join("")}
         </div>`
      : "";

    let cardioSec = 0;
    let cardioKm = 0;
    (wo.entries || []).forEach((en) => {
      const ex = getExerciseById(en.exerciseId);
      if (!isRunningEx(ex)) return;
      (en.sets || []).forEach((s) => {
        if (!s.completed || s.tag === "W") return;
        const sec = Number(s.durationSec) || 0;
        const spd = Number(s.speedKph) || 0;
        if (sec > 0) {
          cardioSec += sec;
          if (spd > 0) cardioKm += (spd * sec) / 3600;
        }
      });
    });
    const avgKph = cardioSec > 0 && cardioKm > 0 ? (cardioKm / cardioSec) * 3600 : 0;
    const pureCardio = totalVolume <= 0 && cardioSec > 0;
    const summaryKpis = pureCardio
      ? `<div class="kpi-grid-3" style="margin-top:8px">
           <div class="kpi-card">
             <div class="kpi-label">Duration</div>
             <div class="kpi-value">${Storage.formatDuration(durationSec)}</div>
           </div>
           <div class="kpi-card">
             <div class="kpi-label">Distance</div>
             <div class="kpi-value">${formatKm(cardioKm)}</div>
           </div>
           <div class="kpi-card">
             <div class="kpi-label">Avg Pace</div>
             <div class="kpi-value">${formatPaceFromKph(avgKph)}</div>
           </div>
         </div>`
      : `<div class="kpi-grid-2" style="margin-top:8px">
           <div class="kpi-card">
             <div class="kpi-label">Duration</div>
             <div class="kpi-value">${Storage.formatDuration(durationSec)}</div>
           </div>
           <div class="kpi-card">
             <div class="kpi-label">Volume</div>
             <div class="kpi-value">${Storage.formatWeight(totalVolume, state.settings.unit, 0)}</div>
           </div>
         </div>
         ${
           cardioSec > 0
             ? `<div class="kpi-grid-3" style="margin-top:8px">
                  <div class="kpi-card">
                    <div class="kpi-label">Run / Cardio</div>
                    <div class="kpi-value">${Storage.formatDuration(cardioSec)}</div>
                  </div>
                  <div class="kpi-card">
                    <div class="kpi-label">Est. Distance</div>
                    <div class="kpi-value">${formatKm(cardioKm)}</div>
                  </div>
                  <div class="kpi-card">
                    <div class="kpi-label">Avg Pace</div>
                    <div class="kpi-value">${formatPaceFromKph(avgKph)}</div>
                  </div>
                </div>`
             : ""
         }`;

    // Session muscle counts for Strava-style Body Map inside Workout Complete!
    const sessionFreq = computeMuscleFrequency([savedWorkout]);
    const hasSessionMuscles = Object.values(sessionFreq.counts || {}).some((v) => v > 0);
    const sessionBodyMapHtml = hasSessionMuscles
      ? `<div class="post-wo-bodymap-card">
           <div class="flex-between" style="margin-bottom:6px;align-items:center">
             <span class="small muted bold">🔥 Muscles Worked Today</span>
             <button type="button" class="btn btn-secondary btn-sm" id="wo-save-bodymap-card" style="min-height:28px;padding:4px 10px">📸 Save Card</button>
           </div>
           ${BodyMap.renderBodyMap(sessionFreq.counts, { hasHistory: true, palette: "session", compact: true, onClickAttr: "" })}
         </div>`
      : "";

    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">Workout Complete!</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body" style="text-align:center">
        <div style="font-size:44px;line-height:1">${newPrs.length ? "🏆" : pureCardio ? "🏃" : "💪"}</div>
        <h2 style="margin:4px 0 0">${esc(wo.sessionName)}</h2>
        ${summaryKpis}
        ${prBannerHtml}
        ${sessionBodyMapHtml}
        ${
          volChipsHtml
            ? `<div style="text-align:left;margin-top:4px">
                 <div class="small muted bold" style="margin-bottom:5px">Weekly Muscle Volume (MAV 10–20 sets)</div>
                 <div class="post-wo-vol-pills">${volChipsHtml}</div>
               </div>`
            : ""
        }
        ${(() => {
          const st = window.FitStravaSync ? window.FitStravaSync.getStatus() : null;
          if (!st || !st.connected) return "";
          if (st.autoSync) {
            return `<div class="strava-status-pill" id="wo-strava-status"><span>🔄 Syncing to Strava...</span></div>`;
          }
          return `<div class="strava-status-pill" id="wo-strava-status">
                    <button type="button" class="btn btn-strava-outline btn-sm btn-block" id="wo-strava-manual-btn">Sync to Strava</button>
                  </div>`;
        })()}
        <div class="small muted">${totalSets} completed ${totalSets === 1 ? "set" : "sets"} saved to your Exercise Records &amp; Body Map.</div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" data-close-modal>Close</button>
        <button class="btn btn-secondary" id="btn-go-hist-after">History</button>
        <button class="btn btn-primary" id="btn-go-report-after">View Report</button>
      </div>
      `,
      (root) => {
        const saveCardBtn = root.querySelector("#wo-save-bodymap-card");
        if (saveCardBtn && window.BodyMap && window.BodyMap.shareOrDownloadWorkoutCard) {
          saveCardBtn.onclick = async () => {
            saveCardBtn.disabled = true;
            const exLines = (savedWorkout.entries || []).slice(0, 3).map((en) => {
              const ex = getExerciseById(en.exerciseId);
              const done = (en.sets || []).filter((s) => s.completed !== false && s.tag !== "W");
              return `• ${ex ? ex.name : en.exerciseId} (${done.length} sets)`;
            });
            const cardStats = pureCardio
              ? [
                  { label: "Duration", value: Storage.formatDuration(durationSec) },
                  { label: "Distance", value: formatKm(cardioKm) },
                  { label: "Avg Pace", value: formatPaceFromKph(avgKph) },
                ]
              : [
                  { label: "Duration", value: Storage.formatDuration(durationSec) },
                  { label: "Volume", value: Storage.formatWeight(totalVolume, state.settings.unit, 0) },
                  { label: "Sets", value: String(totalSets) },
                ];
            await window.BodyMap.shareOrDownloadWorkoutCard(
              savedWorkout,
              sessionFreq.counts,
              { stats: cardStats, exerciseLines: exLines, prCount: newPrs.length },
              toast
            );
            saveCardBtn.disabled = false;
          };
        }
        const stBox = root.querySelector("#wo-strava-status");
        const runStravaUpload = async (manual = false) => {
          if (!window.FitStravaSync || !stBox) return;
          stBox.innerHTML = `<span>🔄 Syncing to Strava...</span>`;
          const res = await window.FitStravaSync.syncWorkoutToStrava(savedWorkout, getStravaCtx(), { silent: true, manual });
          if (res.ok) {
            const detail =
              res.structured && res.setCount > 0
                ? ` (${res.setCount} sets${res.unmappedExercises && res.unmappedExercises.length ? `, ${res.unmappedExercises.length} in notes` : ""})`
                : "";
            stBox.innerHTML = `<a href="${esc(res.url)}" target="_blank" rel="noopener" class="strava-synced-link">✓ Synced to Strava${esc(detail)} ↗</a>`;
          } else if (res.skipped) {
            stBox.innerHTML = `<div class="flex-between" style="width:100%;gap:8px"><span class="small muted">Skipped (Watch mode)</span><button type="button" class="btn btn-strava-outline btn-sm" id="wo-strava-force-btn">Sync Anyway</button></div>`;
            const forceBtn = stBox.querySelector("#wo-strava-force-btn");
            if (forceBtn) forceBtn.onclick = () => runStravaUpload(true);
          } else if (res.queuedOffline) {
            stBox.innerHTML = `<span class="small muted">${
              res.processing ? "⏳ Processing on Strava — will finalize automatically" : "⏳ Offline — queued to auto-sync to Strava when online"
            }</span>`;
          } else {
            stBox.innerHTML = `<div class="flex-between" style="width:100%;gap:8px"><span class="small" style="color:var(--danger)">Strava sync failed</span><button type="button" class="btn btn-secondary btn-sm" id="wo-strava-retry-btn">Retry</button></div>`;
            const retryBtn = stBox.querySelector("#wo-strava-retry-btn");
            if (retryBtn) retryBtn.onclick = () => runStravaUpload(true);
          }
        };
        if (window.FitStravaSync && stBox) {
          const st = window.FitStravaSync.getStatus();
          if (st.connected && st.autoSync) {
            runStravaUpload(false);
          } else {
            const manBtn = root.querySelector("#wo-strava-manual-btn");
            if (manBtn) manBtn.onclick = () => runStravaUpload(true);
          }
        }
        root.querySelector("#btn-go-hist-after").onclick = () => {
          closeModal();
          ui.reportTab = "history";
          switchTab("report");
        };
        root.querySelector("#btn-go-report-after").onclick = () => {
          closeModal();
          ui.reportTab = "overview";
          switchTab("report");
        };
      }
    );
    render();
  }

  // =========================================================================
  // 6. SETTINGS & BACKUP MODAL
  // =========================================================================
  function renderSyncCardHtml() {
    const sync = window.FitFirebaseSync;
    const st = sync ? sync.getStatus() : { state: "idle", user: null };
    const lastText = st.lastSyncAt
      ? `Last synced: ${new Date(st.lastSyncAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
      : "Not synced yet";
    const badgeMap = {
      synced: `<span class="badge badge-accent">Synced</span>`,
      syncing: `<span class="badge badge-orange">Syncing…</span>`,
      connecting: `<span class="badge">Connecting…</span>`,
      offline: `<span class="badge">Offline</span>`,
      error: `<span class="badge" style="color:#fb7185;border-color:rgba(244,63,94,0.35)">Error</span>`,
      signed_out: `<span class="badge">Local only</span>`,
      idle: `<span class="badge">Local only</span>`,
    };

    if (st.user) {
      const initial = (st.user.displayName || "G").slice(0, 1).toUpperCase();
      return `
        <div class="sync-card">
          <div class="flex-between">
            <strong class="small">Google Cloud Sync</strong>
            ${badgeMap[st.state] || ""}
          </div>
          <div class="sync-user-row">
            ${
              st.user.photoURL
                ? `<img src="${esc(st.user.photoURL)}" class="sync-avatar" alt="Avatar" referrerpolicy="no-referrer"/>`
                : `<div class="sync-avatar">${esc(initial)}</div>`
            }
            <div style="min-width:0;flex:1">
              <div class="bold small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(st.user.displayName)}</div>
              <div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(st.user.email)}</div>
              <div class="small dim">${esc(st.error || lastText)} • Auto-syncs automatically across devices</div>
            </div>
          </div>
          <div class="flex-row" style="gap:8px;justify-content:flex-end">
            <button type="button" class="btn btn-primary btn-sm" id="sync-now-btn">↻ Sync</button>
            <button type="button" class="btn btn-secondary btn-sm" id="sync-signout-btn">Sign Out</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="sync-card">
        <div class="flex-between">
          <strong class="small">Google Cloud Sync</strong>
          ${badgeMap[st.state] || ""}
        </div>
        <div class="small muted">Back up &amp; auto-sync your Fit Me account (plans, workout history, PRs, custom exercises &amp; settings) across devices.</div>
        ${st.error ? `<div class="small" style="color:#fb7185">${esc(st.error)}</div>` : ""}
        <div class="flex-row" style="justify-content:flex-end">
          <button type="button" class="btn btn-google btn-sm" id="sync-signin-btn">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Sign in with Google
          </button>
        </div>
      </div>
    `;
  }

  function renderGoogleSyncSettingsRowHtml(isViMode) {
    const sync = window.FitFirebaseSync;
    const st = sync ? sync.getStatus() : { state: "idle", user: null };
    const googleLogoSvg = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>`;

    if (st.user) {
      const initial = (st.user.displayName || "G").slice(0, 1).toUpperCase();
      const avatarHtml = st.user.photoURL
        ? `<img src="${esc(st.user.photoURL)}" class="google-badge-icon" alt="" referrerpolicy="no-referrer"/>`
        : `<span class="google-badge-icon" aria-hidden="true">${esc(initial)}</span>`;
      const timeTxt = st.lastSyncAt
        ? new Date(st.lastSyncAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
        : "";
      const subText = st.error
        ? `<span style="color:#fb7185">${esc(st.error)}</span>`
        : esc(`${st.user.displayName || st.user.email}${timeTxt ? ` · ${timeTxt}` : ""}`);
      const statusLbl =
        st.state === "syncing"
          ? isViMode ? "Đang sync…" : "Syncing…"
          : st.state === "offline"
            ? isViMode ? "Ngoại tuyến" : "Offline"
            : st.state === "error"
              ? isViMode ? "Lỗi" : "Error"
              : isViMode ? "Đã đồng bộ" : "Synced";
      return `
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div class="flex-row" style="gap:10px;align-items:center;min-width:0;flex:1">
            ${avatarHtml}
            <div style="min-width:0;flex:1">
              <strong>${esc(tr("sync.title") || "Google Cloud Sync")}</strong>
              <div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${subText}</div>
            </div>
          </div>
          <button type="button" class="btn btn-sync-outline btn-sm" id="set-google-sync">${esc(statusLbl)}</button>
        </div>
      `;
    }

    const subHtml = st.error
      ? `<span style="color:#fb7185">${esc(st.error)}</span>`
      : esc(
          isViMode
            ? "Sao lưu & tự đồng bộ toàn bộ dữ liệu Fit Me giữa các thiết bị"
            : "Back up & auto-sync your Fit Me account across devices"
        );
    return `
      <div class="flex-between card-flat" style="gap:10px;align-items:center">
        <div class="flex-row" style="gap:10px;align-items:center;min-width:0;flex:1">
          <span class="google-badge-icon" aria-hidden="true">${googleLogoSvg}</span>
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("sync.title") || "Google Cloud Sync")}</strong>
            <div class="small muted">${subHtml}</div>
          </div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="set-google-signin">${esc(isViMode ? "Đăng nhập" : "Sign In")}</button>
      </div>
    `;
  }

  function openGoogleSyncModal(onDone) {
    const draw = () => {
      openModal(
        `
        <div class="modal-header">
          <h3 class="modal-title">${esc(tr("sync.title") || "Google Cloud Sync")}</h3>
          <button class="icon-btn" data-close-modal aria-label="Close">✕</button>
        </div>
        <div class="modal-body">
          ${renderSyncCardHtml()}
        </div>
        `,
        (root) => {
          const signInBtn = root.querySelector("#sync-signin-btn");
          if (signInBtn && window.FitFirebaseSync) {
            signInBtn.onclick = async () => {
              await window.FitFirebaseSync.signInGoogle();
              if (typeof onDone === "function") onDone();
            };
          }
          const signOutBtn = root.querySelector("#sync-signout-btn");
          if (signOutBtn && window.FitFirebaseSync) {
            signOutBtn.onclick = async () => {
              await window.FitFirebaseSync.signOutGoogle();
              if (typeof onDone === "function") onDone();
              else draw();
            };
          }
          const syncNowBtn = root.querySelector("#sync-now-btn");
          if (syncNowBtn && window.FitFirebaseSync) {
            syncNowBtn.onclick = async () => {
              syncNowBtn.disabled = true;
              await window.FitFirebaseSync.syncNow();
              syncNowBtn.disabled = false;
              draw();
            };
          }
        }
      );
    };
    draw();
  }

  function openOnboardingModal() {
    const N = window.FitNutritionEngine;
    const isVi = () => Boolean(window.FitI18n && window.FitI18n.isVi());
    const prof = (state.nutrition && state.nutrition.profile) || {
      weight_kg: 70,
      height_cm: 170,
      age: 28,
      gender: "male",
      body_fat_pct: null,
      activity_level: 1.55,
    };
    const draft = {
      gender: prof.gender || "male",
      age: prof.age || 28,
      height_cm: prof.height_cm || 170,
      weight_kg: prof.weight_kg || 70,
      activity_level: prof.activity_level || 1.55,
      goal: (state.nutrition && state.nutrition.target && state.nutrition.target.goal) || "recomp",
      style: state.settings.trainingStyle || "hybrid",
    };
    let step = 1;

    const stylesList = [
      {
        id: "hybrid",
        icon: "⚡",
        title: isVi() ? "Hybrid (Gym + Chạy + Calis)" : "Hybrid (Gym + Run + Calis)",
        desc: isVi() ? "Kết hợp tạ nặng, kỹ năng calisthenics và chạy Zone 2 / Tempo" : "Strength lifting, calisthenics skill & Zone 2 / Tempo running",
      },
      {
        id: "gym",
        icon: "🏋️",
        title: isVi() ? "Gym (Sức mạnh & Tăng cơ)" : "Gym (Strength & Hypertrophy)",
        desc: isVi() ? "Lịch 5 buổi chia nhóm cơ cổ điển (Ngực, Lưng, Chân, Vai, Thân trên)" : "Balanced 5-day gym split across all major muscle groups",
      },
      {
        id: "calisthenics",
        icon: "🤸",
        title: isVi() ? "Calisthenics (Trọng lượng cơ thể)" : "Calisthenics & Bodyweight",
        desc: isVi() ? "Tập trung Pull-up, Dip, kỹ năng thân trên, core & bổ trợ chân" : "Pull-ups, dips, upper skill work, core & explosive lower body",
      },
      {
        id: "running",
        icon: "🏃",
        title: isVi() ? "Running (Chạy bộ & Bổ trợ)" : "Running & Strength Support",
        desc: isVi() ? "Tăng sức bền Zone 2, tốc độ Tempo kèm tập chân & core chống chấn thương" : "Build Zone 2 mileage, Tempo pace & injury-proof leg/core strength",
      },
    ];

    const finishOnboarding = (skipped = false) => {
      state.settings.onboardingDone = true;
      if (!skipped) {
        if (!state.nutrition) state.nutrition = {};
        state.nutrition.profile = {
          ...(state.nutrition.profile || {}),
          gender: draft.gender,
          age: Number(draft.age) || 28,
          height_cm: Number(draft.height_cm) || 170,
          weight_kg: Number(draft.weight_kg) || 70,
          activity_level: Number(draft.activity_level) || 1.55,
        };
        if (N && typeof N.calculateNutritionTarget === "function") {
          state.nutrition.target = N.calculateNutritionTarget(state.nutrition.profile, draft.goal);
        }
        state.settings.trainingStyle = draft.style;
        // Log baseline weight if user has no weigh-in yet
        if (!state.weightLog.length && Number(draft.weight_kg) > 20) {
          state.weightLog.push({
            id: Storage.uid("wt"),
            date: Storage.todayIsoDate(),
            weight: Number(draft.weight_kg),
            note: isVi() ? "Khởi tạo hồ sơ" : "Initial profile",
          });
        }
        // Apply selected training style preset plan & required hybrid/calis/run templates
        const preset = Defaults.PLAN_PRESETS && Defaults.PLAN_PRESETS[draft.style];
        if (preset) {
          (preset.requiredTemplates || []).forEach((tplId) => {
            if (!state.sessions.some((s) => s.id === tplId)) {
              const tpl = (Defaults.HYBRID_TEMPLATES || []).find((t) => t.id === tplId);
              if (tpl) state.sessions.push(JSON.parse(JSON.stringify(tpl)));
            }
          });
          const planId = `plan-${draft.style}`;
          let existingPlan = state.plans.find((p) => p.id === planId);
          if (!existingPlan) {
            existingPlan = {
              id: planId,
              name: isVi() && preset.name_vi ? preset.name_vi : preset.name,
              goal: preset.goal,
              schedule: JSON.parse(JSON.stringify(preset.schedule)),
              createdAt: new Date().toISOString(),
            };
            if (draft.style === "gym") {
              existingPlan = state.plans[0];
            } else {
              state.plans.unshift(existingPlan);
            }
          }
          if (existingPlan) state.settings.activePlanId = existingPlan.id;
        }
      }
      save();
      closeModal();
      render();
      if (!skipped) {
      }
    };

    const draw = () => {
      const preview =
        N && typeof N.calculateNutritionTarget === "function"
          ? N.calculateNutritionTarget(draft, draft.goal)
          : { bmr_kcal: 1650, tdee_kcal: 2550, daily_calorie_target: 2300, protein_g: 150, carbs_g: 260, fat_g: 65 };

      const dotsHtml = [1, 2, 3]
        .map((n) => `<span class="ob-dot ${n === step ? "active" : n < step ? "done" : ""}"></span>`)
        .join("");

      let bodyHtml = "";
      if (step === 1) {
        bodyHtml = `
          <div class="small muted">${isVi() ? "Bước 1/3 — Nhập thông số cơ thể để tính chính xác Calo & Tải trọng tập." : "Step 1/3 — Enter your body metrics for accurate Calories & Calisthenics load."}</div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">${isVi() ? "Giới tính" : "Gender"}</label>
              <select id="ob-gender" class="select-input">
                <option value="male" ${draft.gender !== "female" ? "selected" : ""}>${isVi() ? "Nam" : "Male"}</option>
                <option value="female" ${draft.gender === "female" ? "selected" : ""}>${isVi() ? "Nữ" : "Female"}</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">${isVi() ? "Tuổi" : "Age"}</label>
              <input type="number" min="12" max="95" id="ob-age" class="text-input" value="${draft.age}"/>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">${isVi() ? "Chiều cao (cm)" : "Height (cm)"}</label>
              <input type="number" min="110" max="230" id="ob-height" class="text-input" value="${draft.height_cm}"/>
            </div>
            <div class="form-group">
              <label class="form-label">${isVi() ? "Cân nặng (kg)" : "Weight (kg)"}</label>
              <input type="number" step="0.5" min="30" max="220" id="ob-weight" class="text-input" value="${draft.weight_kg}"/>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">${isVi() ? "Mức độ vận động" : "Activity Level"}</label>
            <select id="ob-activity" class="select-input">
              ${((N && N.ACTIVITY_LEVELS) || [])
                .map((lv) => `<option value="${lv.value}" ${Number(draft.activity_level) === lv.value ? "selected" : ""}>${esc(N.getActivityLabel(lv))}</option>`)
                .join("")}
            </select>
          </div>
        `;
      } else if (step === 2) {
        bodyHtml = `
          <div class="small muted">${isVi() ? "Bước 2/3 — Chọn mục tiêu sức khoẻ để gợi ý Calo & Macro mỗi ngày." : "Step 2/3 — Choose your nutrition goal for daily calories & macros."}</div>
          <div class="goal-cards-grid">
            ${Object.values((N && N.GOALS) || {})
              .map(
                (g) => `
              <button type="button" class="goal-card ${draft.goal === g.id ? "active" : ""}" data-ob-goal="${g.id}" style="--goal-color:${g.color}">
                <strong class="small">${esc(N.getGoalLabel(g.id))}</strong>
                <span class="small muted">${esc(N.getGoalDesc(g.id))}</span>
              </button>`
              )
              .join("")}
          </div>
          <div class="card-flat" style="margin-top:4px">
            <div class="mini-stat-grid-3">
              <div class="mini-stat"><div class="mini-stat-label">BMR</div><div class="mini-stat-val">${preview.bmr_kcal}</div></div>
              <div class="mini-stat"><div class="mini-stat-label">TDEE</div><div class="mini-stat-val">${preview.tdee_kcal}</div></div>
              <div class="mini-stat"><div class="mini-stat-label">${isVi() ? "Mục tiêu" : "Target"}</div><div class="mini-stat-val" style="color:var(--accent)">${preview.daily_calorie_target}</div></div>
            </div>
            <div class="macro-pill-row" style="margin-top:8px">
              <span class="macro-pill p">Protein <strong>${preview.protein_g}g</strong></span>
              <span class="macro-pill c">Carbs <strong>${preview.carbs_g}g</strong></span>
              <span class="macro-pill f">Fat <strong>${preview.fat_g}g</strong></span>
            </div>
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="small muted">${isVi() ? "Bước 3/3 — Chọn phong cách tập luyện để tự tạo lịch tuần phù hợp." : "Step 3/3 — Pick your training style to set up a tailored weekly plan."}</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${stylesList
              .map(
                (st) => `
              <button type="button" class="ob-style-card ${draft.style === st.id ? "active" : ""}" data-ob-style="${st.id}">
                <span class="ob-style-icon">${st.icon}</span>
                <div style="min-width:0;flex:1;text-align:left">
                  <strong class="small" style="display:block">${esc(st.title)}</strong>
                  <span class="small muted">${esc(st.desc)}</span>
                </div>
              </button>`
              )
              .join("")}
          </div>
        `;
      }

      openModal(
        `
        <div class="modal-header">
          <div>
            <h3 class="modal-title">${isVi() ? "Chào mừng đến Fit Me" : "Welcome to Fit Me"}</h3>
            <div class="ob-dots">${dotsHtml}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="ob-skip">${isVi() ? "Bỏ qua" : "Skip"}</button>
        </div>
        <div class="modal-body" style="gap:10px">${bodyHtml}</div>
        <div class="modal-footer" style="display:grid;grid-template-columns:${step > 1 ? "1fr 1.5fr" : "1fr"};gap:8px">
          ${step > 1 ? `<button type="button" class="btn btn-secondary" id="ob-back">← ${isVi() ? "Quay lại" : "Back"}</button>` : ""}
          <button type="button" class="btn btn-primary" id="ob-next">${step < 3 ? (isVi() ? "Tiếp tục →" : "Continue →") : isVi() ? "Hoàn tất & Bắt đầu" : "Finish & Start"}</button>
        </div>
        `,
        (root) => {
          root.querySelector("#ob-skip").onclick = () => finishOnboarding(true);
          const syncStep1 = () => {
            const g = root.querySelector("#ob-gender");
            const a = root.querySelector("#ob-age");
            const h = root.querySelector("#ob-height");
            const w = root.querySelector("#ob-weight");
            const act = root.querySelector("#ob-activity");
            if (g) draft.gender = g.value;
            if (a) draft.age = Number(a.value) || draft.age;
            if (h) draft.height_cm = Number(h.value) || draft.height_cm;
            if (w) draft.weight_kg = Number(w.value) || draft.weight_kg;
            if (act) draft.activity_level = Number(act.value) || draft.activity_level;
          };
          root.querySelectorAll("[data-ob-goal]").forEach((b) => {
            b.onclick = () => {
              draft.goal = b.dataset.obGoal;
              draw();
            };
          });
          root.querySelectorAll("[data-ob-style]").forEach((b) => {
            b.onclick = () => {
              draft.style = b.dataset.obStyle;
              draw();
            };
          });
          const backBtn = root.querySelector("#ob-back");
          if (backBtn) {
            backBtn.onclick = () => {
              if (step === 1) syncStep1();
              step = Math.max(1, step - 1);
              draw();
            };
          }
          root.querySelector("#ob-next").onclick = () => {
            if (step === 1) syncStep1();
            if (step < 3) {
              step += 1;
              draw();
            } else {
              finishOnboarding(false);
            }
          };
        },
        { isDialog: true }
      );
    };
    draw();
  }

  function openSettingsModal() {
    const curLangMode = getLanguageMode();
    const isViMode = Boolean(window.FitI18n && window.FitI18n.isVi());
    const devIsVi = Boolean(window.FitI18n && window.FitI18n.detectDeviceLang() === "vi");
    const resolvedLangName = devIsVi ? "Tiếng Việt" : isViMode ? "Tiếng Anh" : "English";
    openModal(
      `
      <div class="modal-header">
        <h3 class="modal-title">${esc(tr("settings.title"))}</h3>
        <button class="icon-btn" data-close-modal>✕</button>
      </div>
      <div class="modal-body">
        ${renderGoogleSyncSettingsRowHtml(isViMode)}
        ${(() => {
          const st = window.FitStravaSync ? window.FitStravaSync.getStatus() : { connected: false, autoSync: false };
          const statusLbl = st.connected
            ? st.autoSync
              ? isViMode
                ? "Tự động"
                : "Auto On"
              : isViMode
                ? "Đã nối"
                : "Connected"
            : isViMode
              ? "Kết nối"
              : "Connect";
          return `
            <div class="flex-between card-flat" style="gap:10px;align-items:center">
              <div class="flex-row" style="gap:10px;align-items:center;min-width:0;flex:1">
                <span class="strava-badge-icon" aria-hidden="true">S</span>
                <div style="min-width:0;flex:1">
                  <strong>${esc(tr("settings.strava"))}</strong>
                  <div class="small muted">${
                    st.connected && st.athlete && st.athlete.name
                      ? esc(st.athlete.name)
                      : esc(tr("settings.stravaDesc"))
                  }</div>
                </div>
              </div>
              <button type="button" class="btn ${st.connected ? "btn-strava-outline" : "btn-secondary"} btn-sm" id="set-strava">${esc(statusLbl)}</button>
            </div>
          `;
        })()}
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.language"))}</strong>
            <div class="small muted">${esc(tr("settings.languageDesc", { lang: resolvedLangName }))}</div>
          </div>
          <div class="segmented settings-seg">
            ${["auto", "en", "vi"]
              .map(
                (m) =>
                  `<button type="button" data-set-lang="${m}" class="${curLangMode === m ? "active" : ""}">${esc(
                    m === "auto"
                      ? tr("settings.langAuto")
                      : m === "en"
                        ? "EN"
                        : "VI"
                  )}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.unit"))}</strong>
            <div class="small muted">${esc(tr("settings.unitDesc"))}</div>
          </div>
          <div class="segmented settings-seg">
            <button data-set-unit="kg" class="${state.settings.unit === "kg" ? "active" : ""}">kg</button>
            <button data-set-unit="lb" class="${state.settings.unit === "lb" ? "active" : ""}">lb</button>
          </div>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.appearance"))}</strong>
            <div class="small muted">${esc(tr("settings.appearanceDesc"))}</div>
          </div>
          <div class="segmented settings-seg">
            ${["auto", "light", "dark"]
              .map(
                (m) =>
                  `<button type="button" data-set-theme="${m}" class="${getThemeMode() === m ? "active" : ""}">${esc(
                    m === "auto" ? tr("settings.auto") : m === "light" ? tr("settings.light") : tr("settings.dark")
                  )}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.sound"))}</strong>
            <div class="small muted">${esc(tr("settings.soundDesc"))}</div>
          </div>
          <div class="flex-row" style="gap:6px;flex-shrink:0">
            <button type="button" class="btn btn-ghost btn-sm" id="set-sound-test" title="Test sound" aria-label="Test sound">🔊</button>
            <button class="btn ${state.settings.soundEnabled ? "btn-primary" : "btn-secondary"} btn-sm" id="set-sound">${esc(state.settings.soundEnabled ? tr("settings.on") : tr("settings.off"))}</button>
          </div>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.notifications"))}</strong>
            <div class="small muted">${esc(tr("settings.notificationsDesc"))}</div>
          </div>
          <button class="btn ${state.settings.notificationsEnabled !== false && typeof Notification !== "undefined" && Notification.permission === "granted" ? "btn-primary" : "btn-secondary"} btn-sm" id="set-notifications">${esc(
            state.settings.notificationsEnabled !== false && typeof Notification !== "undefined" && Notification.permission === "granted"
              ? tr("settings.on")
              : tr("settings.off")
          )}</button>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.nutritionMod"))}</strong>
            <div class="small muted">${esc(tr("settings.nutritionModDesc"))}</div>
          </div>
          <button class="btn ${state.settings.enableNutrition ? "btn-primary" : "btn-secondary"} btn-sm" id="set-nutrition-mod">${esc(state.settings.enableNutrition ? tr("settings.on") : tr("settings.off"))}</button>
        </div>
        <div class="flex-between card-flat" style="gap:10px;align-items:center">
          <div style="min-width:0;flex:1">
            <strong>${esc(tr("settings.onboarding"))}</strong>
            <div class="small muted">${esc(tr("settings.onboardingDesc"))}</div>
          </div>
          <button class="btn btn-secondary btn-sm" id="set-onboarding">${esc(tr("settings.onboardingBtn"))}</button>
        </div>
        <div class="flex-between card-flat">
          <div>
            <strong>${esc(tr("settings.export"))}</strong>
            <div class="small muted">${esc(tr("settings.exportDesc"))}</div>
          </div>
          <button class="btn btn-secondary btn-sm" id="set-export">${esc(tr("settings.exportBtn"))}</button>
        </div>
        <div class="flex-between card-flat">
          <div>
            <strong>${esc(tr("settings.import"))}</strong>
            <div class="small muted">${esc(tr("settings.importDesc"))}</div>
          </div>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer">
            ${esc(tr("settings.importBtn"))}<input type="file" accept="application/json" id="set-import" style="display:none"/>
          </label>
        </div>
        <div class="flex-between card-flat">
          <div>
            <strong>${esc(tr("settings.reset"))}</strong>
            <div class="small muted">${esc(tr("settings.resetDesc"))}</div>
          </div>
          <button class="btn btn-danger btn-sm" id="set-reset">${esc(tr("settings.resetBtn"))}</button>
        </div>
      </div>
      `,
      (root) => {
        const googleSyncBtn = root.querySelector("#set-google-sync");
        if (googleSyncBtn) {
          googleSyncBtn.onclick = () => openGoogleSyncModal(() => openSettingsModal());
        }
        const googleSignInBtn = root.querySelector("#set-google-signin");
        if (googleSignInBtn && window.FitFirebaseSync) {
          googleSignInBtn.onclick = () => window.FitFirebaseSync.signInGoogle();
        }
        const stravaBtn = root.querySelector("#set-strava");
        if (stravaBtn && window.FitStravaSync) {
          stravaBtn.onclick = () => window.FitStravaSync.openStravaModal(getStravaCtx(), () => openSettingsModal());
        }
        const instBtn = root.querySelector("#btn-pwa-install");
        if (instBtn && ui.deferredInstallPrompt) {
          instBtn.onclick = async () => {
            ui.deferredInstallPrompt.prompt();
            await ui.deferredInstallPrompt.userChoice;
            ui.deferredInstallPrompt = null;
            openSettingsModal();
          };
        }
        root.querySelectorAll("[data-set-lang]").forEach((b) => {
          b.onclick = () => {
            const m = b.dataset.setLang;
            setLanguageMode(m);
            openSettingsModal();
          };
        });
        root.querySelectorAll("[data-set-theme]").forEach((b) => {
          b.onclick = () => {
            const m = b.dataset.setTheme;
            setThemeMode(m);
            openSettingsModal();
          };
        });
        root.querySelectorAll("[data-set-unit]").forEach((b) => {
          b.onclick = () => {
            state.settings.unit = b.dataset.setUnit;
            save();
            openSettingsModal();
            render();
          };
        });
        root.querySelector("#set-sound").onclick = () => {
          state.settings.soundEnabled = !state.settings.soundEnabled;
          save();
          if (state.settings.soundEnabled && Audio && typeof Audio.playGo === "function") Audio.playGo();
          openSettingsModal();
        };
        const soundTestBtn = root.querySelector("#set-sound-test");
        if (soundTestBtn) {
          soundTestBtn.onclick = () => {
            if (Audio && typeof Audio.playPreviewSequence === "function") {
              Audio.playPreviewSequence();
            }
          };
        }
        const notifBtn = root.querySelector("#set-notifications");
        if (notifBtn) {
          notifBtn.onclick = async () => {
            const currentlyActive =
              state.settings.notificationsEnabled !== false &&
              typeof Notification !== "undefined" &&
              Notification.permission === "granted";
            if (currentlyActive) {
              state.settings.notificationsEnabled = false;
              save();
              openSettingsModal();
              return;
            }
            if (typeof Notification === "undefined") {
              toast(
                isViMode
                  ? "Trên iOS: Thêm Fit Me ra Màn hình chính (Share → Add to Home Screen) để bật thông báo."
                  : "On iOS: Add Fit Me to Home Screen (Share → Add to Home Screen) to enable notifications."
              );
              return;
            }
            const perm =
              Audio && typeof Audio.requestNotificationPermission === "function"
                ? await Audio.requestNotificationPermission()
                : await Notification.requestPermission();
            if (perm === "granted") {
              state.settings.notificationsEnabled = true;
              save();
              toast(isViMode ? "Đã bật thông báo timer khi chạy nền" : "Background timer alerts enabled");
            } else {
              state.settings.notificationsEnabled = false;
              save();
              toast(
                isViMode
                  ? "Thông báo bị chặn — mở Cài đặt thiết bị để cho phép Fit Me."
                  : "Notifications blocked — allow Fit Me in device settings."
              );
            }
            openSettingsModal();
          };
        }
        const nutModBtn = root.querySelector("#set-nutrition-mod");
        if (nutModBtn) {
          nutModBtn.onclick = () => {
            state.settings.enableNutrition = !state.settings.enableNutrition;
            save();
            syncBottomNavLayout();
            render();
            openSettingsModal();
          };
        }
        const obBtn = root.querySelector("#set-onboarding");
        if (obBtn) {
          obBtn.onclick = () => {
            closeModal();
            openOnboardingModal();
          };
        }
        root.querySelector("#set-export").onclick = () => {
          const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `fit-me-backup-${Storage.todayIsoDate()}.json`;
          a.click();
          URL.revokeObjectURL(url);
          toast("Backup exported");
        };
        root.querySelector("#set-import").onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(reader.result);
              if (!parsed || typeof parsed !== "object") throw new Error("Invalid file");
              localStorage.setItem(Storage.STORAGE_KEY, JSON.stringify(parsed));
              state = Storage.loadState();
              save();
              applyTheme();
              applyLanguage();
              closeModal();
              render();
              toast("Backup imported");
            } catch {
              toast("Could not read backup JSON");
            }
          };
          reader.readAsText(file);
        };
        root.querySelector("#set-reset").onclick = () => {
          const signedIn = Boolean(window.FitFirebaseSync && window.FitFirebaseSync.getStatus().user);
          showConfirmModal({
            title: "Reset All Data?",
            message: signedIn
              ? "You're signed in to Google — resetting clears this device and syncs the reset plans/settings to your Google Cloud account (sign out first to clear only this device). Tip: Export Backup (JSON) first."
              : "This clears all local workout history, weight logs, custom exercises, and plans back to defaults. Cannot be undone.",
            confirmText: "Reset Everything",
            danger: true,
            onConfirm: () => {
              localStorage.removeItem(Storage.STORAGE_KEY);
              state = Storage.createInitialState();
              save();
              applyTheme();
              applyLanguage();
              render();
              toast("App reset to defaults");
            },
          });
        };
      }
    );
  }

  // =========================================================================
  // INIT
  // =========================================================================
  function init() {
    applyTheme();
    applyLanguage();
    syncBottomNavLayout();
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.onclick = () => switchTab(btn.dataset.tab);
    });
    document.getElementById("btn-theme-toggle").onclick = () => {
      const order = ["auto", "light", "dark"];
      const next = order[(order.indexOf(getThemeMode()) + 1) % order.length];
      setThemeMode(next);
    };
    // Keep Auto theme synced with real time (every 5 min + on app return)
    setInterval(() => {
      if (getThemeMode() === "auto") {
        const expected = resolveThemeByTime();
        if (state.settings.theme !== expected) applyTheme();
      }
    }, 300000);
    const resumeActiveTimers = () => {
      if (document.hidden) return;
      if (getThemeMode() === "auto") applyTheme();
      if (ui.activeWorkout) {
        const elapsed = Math.floor((Date.now() - ui.activeWorkout.startTime) / 1000);
        const clock = document.getElementById("wo-clock");
        if (clock) clock.textContent = Storage.formatClock(elapsed);
        const bt = document.getElementById("active-banner-timer");
        if (bt) bt.textContent = Storage.formatClock(elapsed);
      }
      getActiveTimerResumeHandlers().forEach((fn) => {
        try {
          fn();
        } catch {}
      });
    };
    document.addEventListener("visibilitychange", resumeActiveTimers);
    window.addEventListener("pageshow", resumeActiveTimers);
    window.addEventListener("focus", resumeActiveTimers);
    document.getElementById("btn-settings").onclick = openSettingsModal;
    const syncHeaderBtn = document.getElementById("btn-sync-status");
    if (syncHeaderBtn) syncHeaderBtn.onclick = () => openGoogleSyncModal();

    // Handle Strava OAuth callback (1-time connect), silent offline retry queue & automatic 2-way Run Pull
    if (window.FitStravaSync) {
      window.FitStravaSync.handleOAuthCallback(toast).then((connectedNow) => {
        if (connectedNow) render();
        window.FitStravaSync.retryPendingSyncs(getStravaCtx());
        window.FitStravaSync.pullRecentRunsFromStrava(getStravaCtx(), { force: Boolean(connectedNow) });
      });
      window.addEventListener("online", () => {
        window.FitStravaSync.retryPendingSyncs(getStravaCtx());
        window.FitStravaSync.pullRecentRunsFromStrava(getStravaCtx());
      });
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          window.FitStravaSync.pullRecentRunsFromStrava(getStravaCtx());
        }
      });
    }

    // Initialize Firebase Google Auth + Firestore sync (lazy, offline-safe)
    if (window.FitFirebaseSync) {
      window.FitFirebaseSync.onStatusChange((st) => {
        const dot = document.getElementById("header-sync-dot");
        if (dot) {
          dot.className = `sync-dot ${st.state || ""}`;
        }
        const btn = document.getElementById("btn-sync-status");
        if (btn) {
          btn.title = st.user
            ? `Synced as ${st.user.email} (${st.state})`
            : `Cloud Sync (${st.state})`;
        }
        // Refresh Settings sync card live if modal is open
        const hasSyncCard = document.querySelector("#modal-root .sync-card");
        if (hasSyncCard) openSettingsModal();
      });
      window.FitFirebaseSync.init({
        getLocalState: () => state,
        applyRemoteState: (remotePayload) => {
          localStorage.setItem(Storage.STORAGE_KEY, JSON.stringify(remotePayload));
          state = Storage.loadState();
          applyTheme();
          applyLanguage();
          if (ui.activeWorkout && state.activeWorkout) {
            ui.activeWorkout = state.activeWorkout;
          }
          render();
          updateActiveBanner();
        },
        toast,
      });
    }
    document.getElementById("active-banner").onclick = () => {
      if (!ui.activeWorkout) return;
      ui.workoutMinimized = false;
      renderWorkoutOverlay();
      updateActiveBanner();
    };

    // Register Service Worker for offline mobile PWA support
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    const syncHeaderInstallBtn = () => {
      const btn = document.getElementById("btn-pwa-header-install");
      if (!btn) return;
      const isStandalone =
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
        window.navigator.standalone === true;
      btn.classList.toggle("hidden", isStandalone);
    };
    syncHeaderInstallBtn();
    const headerInstallBtn = document.getElementById("btn-pwa-header-install");
    if (headerInstallBtn) {
      headerInstallBtn.onclick = async () => {
        if (ui.deferredInstallPrompt) {
          try {
            ui.deferredInstallPrompt.prompt();
            await ui.deferredInstallPrompt.userChoice;
          } catch {}
          ui.deferredInstallPrompt = null;
          syncHeaderInstallBtn();
        } else {
          openModal(
            `
            <div class="modal-header">
              <h3 class="modal-title">Install Fit Me</h3>
              <button class="icon-btn" data-close-modal>✕</button>
            </div>
            <div class="modal-body" style="gap:10px">
              <div class="card-flat small">
                <strong>iPhone (Safari):</strong> Tap the <strong>Share</strong> icon, then choose <strong>Add to Home Screen</strong>.
              </div>
              <div class="card-flat small">
                <strong>Android (Chrome):</strong> Tap the <strong>⋮ Menu</strong> button, then choose <strong>Install App</strong> or <strong>Add to Home screen</strong>.
              </div>
              <button type="button" class="btn btn-primary btn-block" data-close-modal>Got it</button>
            </div>
            `
          );
        }
      };
    }
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      ui.deferredInstallPrompt = e;
      syncHeaderInstallBtn();
    });
    window.addEventListener("appinstalled", () => {
      ui.deferredInstallPrompt = null;
      syncHeaderInstallBtn();
      toast("Fit Me installed!");
    });

    // Resume an in-progress workout after browser reload / mobile app switch
    if (state.activeWorkout && Array.isArray(state.activeWorkout.entries)) {
      ui.activeWorkout = state.activeWorkout;
      ui.workoutMinimized = true;
      ensureWorkoutTick();
    }

    // Visual viewport tracking so virtual keyboard never covers Add Exercise lists (#12)
    const syncViewportHeight = () => {
      const vv = window.visualViewport;
      const vh = vv ? vv.height : window.innerHeight;
      document.documentElement.style.setProperty("--vvh", `${Math.round(vh)}px`);
      const kbOpen = vv ? vh < window.innerHeight * 0.78 : false;
      document.body.classList.toggle("kb-open", kbOpen);
    };
    syncViewportHeight();
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncViewportHeight);
      window.visualViewport.addEventListener("scroll", syncViewportHeight);
    }
    window.addEventListener("resize", syncViewportHeight);

    // Hardware / browser Back button handler so Back never accidentally exits the PWA (#9)
    try {
      window.history.replaceState({ fitmeBase: true }, "");
    } catch {}
    window.addEventListener("popstate", () => {
      if (exitingApp) {
        // Guard entry popped; leave the app for real (user confirmed)
        exitingApp = false;
        try {
          window.history.back();
        } catch {}
        return;
      }
      handleBackNavigation();
      // Always restore the guard so Back never closes the app by accident
      pushBackGuard();
    });
    pushBackGuard();

    try {
      let durQueued = false;
      new MutationObserver((mutations) => {
        if (durQueued) return;
        const hasNewDur = mutations.some((m) =>
          Array.from(m.addedNodes).some((n) => n.nodeType === 1 && ((n.matches && n.matches("input[data-dur]")) || (n.querySelector && n.querySelector("input[data-dur]:not([data-dur-ready])"))))
        );
        if (!hasNewDur) return;
        durQueued = true;
        requestAnimationFrame(() => {
          durQueued = false;
          enhanceDurationInputs(document);
        });
      }).observe(document.body, { childList: true, subtree: true });
    } catch {}

    // Lightweight re-entrancy-safe DOM translator observer (active only when language is Vietnamese)
    try {
      let i18nQueued = false;
      let i18nApplying = false;
      const I18N_DYNAMIC_IDS = [
        "app-main",
        "modal-root",
        "workout-overlay",
        "numpad-root",
        "active-banner",
        "dur-root",
        "guided-root",
        "guided-interval-root",
        "set-hf-root",
        "sb-replace-root",
      ];
      const getI18nTargets = () => {
        const list = I18N_DYNAMIC_IDS.map((id) => document.getElementById(id)).filter(Boolean);
        const hdr = document.querySelector(".app-header");
        if (hdr) list.push(hdr);
        return list;
      };
      const runI18nPass = () => {
        if (i18nApplying || !window.FitI18n || !window.FitI18n.isVi()) return;
        i18nApplying = true;
        try {
          getI18nTargets().forEach((el) => window.FitI18n.applyDom(el));
        } finally {
          i18nApplying = false;
        }
      };
      const i18nObs = new MutationObserver(() => {
        if (i18nApplying || i18nQueued || !window.FitI18n || !window.FitI18n.isVi()) return;
        i18nQueued = true;
        requestAnimationFrame(() => {
          i18nQueued = false;
          runI18nPass();
        });
      });
      i18nObs.observe(document.body, { childList: true, subtree: true });
      runI18nPass();
    } catch {}

    render();

    // Launch 3-step onboarding for brand-new users who haven't completed setup yet
    if (!state.settings.onboardingDone && state.workoutHistory.length === 0 && !ui.activeWorkout) {
      setTimeout(() => {
        if (!state.settings.onboardingDone) openOnboardingModal();
      }, 120);
    }
  }

  init();
})();
