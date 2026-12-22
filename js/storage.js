// LocalStorage persistence layer + unit helpers
(function () {
  const STORAGE_KEY = "fit_me_state_v1";

  function createInitialState() {
    const defaults = window.FitDefaults;
    return {
      version: 1,
      settings: {
        unit: "kg", // "kg" | "lb"
        theme: "dark", // "dark" | "light"
        targetWeight: null,
        soundEnabled: true,
        barbellWeightKg: 20,
        dumbbellHandleKg: 0,
        fitnessProfile: { deadliftKg: "", pushups: "", pullups: "" },
        activePlanId: defaults.DEFAULT_PLANS[0].id,
      },
      customExercises: [],
      exerciseNotes: {}, // { [exerciseId]: "user note" }
      sessions: JSON.parse(JSON.stringify(defaults.DEFAULT_SESSIONS)),
      plans: JSON.parse(JSON.stringify(defaults.DEFAULT_PLANS)),
      workoutHistory: [], // [{ id, sessionId, sessionName, date, durationSec, totalVolume, totalSets, entries }]
      weightLog: [], // [{ id, date: 'YYYY-MM-DD', weight: number (in kg), note }]
      activeWorkout: null, // persisted live workout so reloads / mobile switches keep progress
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      const sessions = Array.isArray(parsed.sessions) && parsed.sessions.length ? parsed.sessions : base.sessions;
      // Migrate existing sessions so warm-up, stretching, and difficulty always exist
      sessions.forEach((s) => {
        if (!Array.isArray(s.warmup) || !s.warmup.length) s.warmup = window.FitDefaults.getWarmupForFocus(s.focus);
        else s.warmup = s.warmup.map((d) => window.FitDefaults.enrichDrill(d, "warmup"));
        if (!Array.isArray(s.cooldown) || !s.cooldown.length) s.cooldown = window.FitDefaults.getStretchesForFocus(s.focus);
        else s.cooldown = s.cooldown.map((d) => window.FitDefaults.enrichDrill(d, "cooldown"));
        if (!s.difficulty) s.difficulty = "medium";
        if (s.restBetweenExSec == null) s.restBetweenExSec = 90;
        if (!Array.isArray(s.focusAreas) || !s.focusAreas.length) {
          s.focusAreas = s.focus ? [s.focus] : ["Full Body"];
        }
      });
      return {
        ...base,
        ...parsed,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
        exerciseNotes: parsed.exerciseNotes || {},
        sessions,
        plans: Array.isArray(parsed.plans) && parsed.plans.length ? parsed.plans : base.plans,
        workoutHistory: Array.isArray(parsed.workoutHistory) ? parsed.workoutHistory : [],
        weightLog: Array.isArray(parsed.weightLog) ? parsed.weightLog : [],
        activeWorkout: parsed.activeWorkout || null,
      };
    } catch (e) {
      console.warn("FitMe: failed to load saved state, using defaults.", e);
      return createInitialState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("FitMe: failed to save state.", e);
    }
  }

  function formatWeight(kg, unit = "kg", decimals = 1) {
    const val = unit === "lb" ? kg * 2.20462 : kg;
    const rounded = decimals === 0 ? Math.round(val) : Math.round(val * 10) / 10;
    return `${rounded.toLocaleString()} ${unit}`;
  }

  function toKg(displayWeight, unit = "kg") {
    const n = Number(displayWeight);
    if (!isFinite(n)) return 0;
    return unit === "lb" ? Math.round((n / 2.20462) * 100) / 100 : n;
  }

  function fromKg(kg, unit = "kg") {
    const n = Number(kg);
    if (!isFinite(n)) return 0;
    return unit === "lb" ? Math.round(n * 2.20462 * 10) / 10 : Math.round(n * 10) / 10;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${r ? r + "s" : ""}`.trim();
    return `${r}s`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function todayIsoDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function uid(prefix = "id") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  window.FitStorage = {
    STORAGE_KEY,
    createInitialState,
    loadState,
    saveState,
    formatWeight,
    toKg,
    fromKg,
    formatDuration,
    formatClock,
    todayIsoDate,
    uid,
  };
})();
