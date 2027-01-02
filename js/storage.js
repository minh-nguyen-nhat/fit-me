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
        language: "auto", // "auto" | "en" | "vi"
        targetWeight: null,
        soundEnabled: true,
        notificationsEnabled: true,
        showEco: false,
        enableNutrition: false,
        onboardingDone: false,
        trainingStyle: "hybrid",
        barbellWeightKg: 20,
        dumbbellHandleKg: 0,
        fitnessProfile: { deadliftKg: "", pushups: "", pullups: "", run5kMin: "" },
        activePlanId: defaults.DEFAULT_PLANS[0].id,
      },
      customExercises: [],
      exerciseNotes: {}, // { [exerciseId]: "user note" }
      exerciseUnits: {}, // { [exerciseId]: "kg" | "lb" } per-exercise unit override
      sessions: JSON.parse(JSON.stringify(defaults.DEFAULT_SESSIONS)),
      plans: JSON.parse(JSON.stringify(defaults.DEFAULT_PLANS)),
      workoutHistory: [], // [{ id, sessionId, sessionName, date, durationSec, totalVolume, totalSets, entries }]
      weightLog: [], // [{ id, date: 'YYYY-MM-DD', weight: number (in kg), note }]
      healthLogs: {}, // { [YYYY-MM-DD]: { waterMl, waterGoalMl, sleepHours, readiness, soreness: [], painNote } }
      bodyMeasurements: [], // [{ id, date: 'YYYY-MM-DD', waistCm, chestCm, armCm, thighCm, note }]
      runningShoes: [], // [{ id, name, maxKm, initialKm, active }]
      activeWorkout: null, // persisted live workout so reloads / mobile switches keep progress
      nutrition: {
        profile: {
          weight_kg: 74,
          height_cm: 171,
          age: 30,
          gender: "male",
          body_fat_pct: null,
          activity_level: 1.55,
        },
        target: null, // calculated by FitNutritionEngine.calculateNutritionTarget
        reduceOnRest: false,
        customFoods: [], // user-created foods merged with FitFoodsSeed.SEED_FOODS
        savedMeals: [], // [{ id, name, items: [{ food_id, name, weight_g, kcal, p, c, f, co2e }] }]
        dailyLogs: {}, // { [YYYY-MM-DD]: { date, workout_sync, totals, meals } }
        latestInbodySummary: null, // compact summary + active_alerts
      },
      inbodyScans: [], // [{ id, scan_date, drive_file_id, metrics, weight_control, segmental_lean, segmental_fat, ai_insights }]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      const sessions = Array.isArray(parsed.sessions) && parsed.sessions.length ? parsed.sessions : base.sessions;
      const defaultMap = Object.fromEntries(
        (window.FitDefaults.DEFAULT_SESSIONS || []).map((ds) => [ds.id, ds])
      );
      // Migrate existing sessions so warm-up, stretching, focusAreas, difficulty, and favorites always exist
      sessions.forEach((s) => {
        s.isFavorite = Boolean(s.isFavorite);
        const def = s.isDefault ? defaultMap[s.id] : null;
        if (def && (!Array.isArray(s.focusAreas) || s.focusAreas.length <= 1 || s.focusAreas.includes("Full Body"))) {
          s.focusAreas = [...def.focusAreas];
          s.focus = def.focus;
        }
        if (!Array.isArray(s.focusAreas) || !s.focusAreas.length) {
          s.focusAreas = s.focus ? [s.focus] : ["Full Body"];
        }
        const needDrillUpgrade = (s.mobilityVersion || 0) < 2;
        if (!Array.isArray(s.warmup) || !s.warmup.length || (needDrillUpgrade && def)) {
          s.warmup = window.FitDefaults.getCombinedDrillsForFocus(s.focusAreas, "warmup");
        } else {
          // Force refresh pattern/guide metadata from latest DRILL_GUIDES so fixed poses (e.g. Cat-Cow) apply immediately
          s.warmup = s.warmup.map((d) => {
            const { pattern, ...rest } = d;
            return window.FitDefaults.enrichDrill(rest, "warmup");
          });
        }
        if (!Array.isArray(s.cooldown) || !s.cooldown.length || (needDrillUpgrade && def)) {
          s.cooldown = window.FitDefaults.getCombinedDrillsForFocus(s.focusAreas, "cooldown");
        } else {
          s.cooldown = s.cooldown.map((d) => {
            const { pattern, ...rest } = d;
            return window.FitDefaults.enrichDrill(rest, "cooldown");
          });
        }
        s.mobilityVersion = 2;
        if (!s.difficulty) s.difficulty = "medium";
        if (s.restBetweenExSec == null) s.restBetweenExSec = 90;
      });
      const mergedSettings = { ...base.settings, ...(parsed.settings || {}) };
      if (parsed.settings && parsed.settings.onboardingDone == null) {
        // Existing users who already logged workouts or configured a nutrition target skip first-run onboarding
        const hasExistingData =
          (Array.isArray(parsed.workoutHistory) && parsed.workoutHistory.length > 0) ||
          Boolean(parsed.nutrition && parsed.nutrition.target);
        mergedSettings.onboardingDone = hasExistingData;
      }
      return {
        ...base,
        ...parsed,
        settings: mergedSettings,
        customExercises: Array.isArray(parsed.customExercises) ? parsed.customExercises : [],
        exerciseNotes: parsed.exerciseNotes || {},
        exerciseUnits: parsed.exerciseUnits && typeof parsed.exerciseUnits === "object" ? parsed.exerciseUnits : {},
        sessions,
        plans: Array.isArray(parsed.plans) && parsed.plans.length ? parsed.plans : base.plans,
        workoutHistory: Array.isArray(parsed.workoutHistory) ? parsed.workoutHistory : [],
        weightLog: Array.isArray(parsed.weightLog) ? parsed.weightLog : [],
        healthLogs:
          parsed.healthLogs && typeof parsed.healthLogs === "object" && !Array.isArray(parsed.healthLogs)
            ? parsed.healthLogs
            : {},
        bodyMeasurements: Array.isArray(parsed.bodyMeasurements) ? parsed.bodyMeasurements : [],
        runningShoes: Array.isArray(parsed.runningShoes) ? parsed.runningShoes : [],
        activeWorkout: parsed.activeWorkout || null,
        nutrition: {
          ...base.nutrition,
          ...(parsed.nutrition && typeof parsed.nutrition === "object" ? parsed.nutrition : {}),
          profile: {
            ...base.nutrition.profile,
            ...(parsed.nutrition && parsed.nutrition.profile ? parsed.nutrition.profile : {}),
          },
          customFoods: Array.isArray(parsed.nutrition && parsed.nutrition.customFoods)
            ? parsed.nutrition.customFoods
            : [],
          savedMeals: Array.isArray(parsed.nutrition && parsed.nutrition.savedMeals)
            ? parsed.nutrition.savedMeals
            : [],
          dailyLogs:
            parsed.nutrition && parsed.nutrition.dailyLogs && typeof parsed.nutrition.dailyLogs === "object"
              ? parsed.nutrition.dailyLogs
              : {},
          latestInbodySummary:
            parsed.nutrition && parsed.nutrition.latestInbodySummary ? parsed.nutrition.latestInbodySummary : null,
        },
        inbodyScans: Array.isArray(parsed.inbodyScans) ? parsed.inbodyScans : [],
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

  // Human friendly h / m / s ("2m", "1m 30s", "1h 5m", "45s")
  function formatSecs(sec) {
    const t = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const r = t % 60;
    const parts = [];
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (r || !parts.length) parts.push(`${r}s`);
    return parts.join(" ");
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
    formatSecs,
    todayIsoDate,
    uid,
  };
})();
