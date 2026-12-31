// Fit Me — Pure Nutrition & Carbon Footprint Calculation Engine
// Covers: BMR priority chain, TDEE, Dynamic Workout Sync, Goal Macro Matrix,
// Carbon Footprint, Eco-Score, and Protein-Matched Smart Swap.

(function (root) {
  const ACTIVITY_LEVELS = [
    { value: 1.2, label: "Ít vận động (Văn phòng)", enLabel: "Sedentary (Office)", short: "1.2" },
    { value: 1.375, label: "Nhẹ (Tập 1–3 buổi/tuần)", enLabel: "Light (1–3 workouts/wk)", short: "1.375" },
    { value: 1.55, label: "Trung bình (Tập 3–5 buổi/tuần)", enLabel: "Moderate (3–5 workouts/wk)", short: "1.55" },
    { value: 1.725, label: "Nặng (Tập 6–7 buổi/tuần)", enLabel: "Active (6–7 workouts/wk)", short: "1.725" },
    { value: 1.9, label: "Rất nặng (VĐV / 2 buổi/ngày)", enLabel: "Very Active (Athlete)", short: "1.9" },
  ];

  const GOALS = {
    cutting: {
      id: "cutting",
      label: "Siết cơ",
      enLabel: "Cutting",
      desc: "Giảm mỡ nhanh, giữ tối đa cơ nạc",
      enDesc: "Faster fat loss while preserving lean muscle",
      kcalDeltaRange: [-500, -400],
      defaultDelta: -480,
      proteinPerKg: 2.1, // midpoint of 2.0–2.2
      proteinRange: [2.0, 2.2],
      fatPct: 0.25,
      color: "#f43f5e",
    },
    recomp: {
      id: "recomp",
      label: "Tăng cơ giảm mỡ",
      enLabel: "Recomp",
      desc: "Thâm hụt nhẹ, tái cấu trúc cơ thể",
      enDesc: "Mild deficit for body recomposition",
      kcalDeltaRange: [-300, -200],
      defaultDelta: -250,
      proteinPerKg: 2.1, // midpoint of 2.0–2.2
      proteinRange: [2.0, 2.2],
      fatPct: 0.25,
      color: "#38bdf8",
    },
    maintenance: {
      id: "maintenance",
      label: "Duy trì",
      enLabel: "Maintenance",
      desc: "Giữ cân ổn định, tối ưu hiệu suất",
      enDesc: "Hold weight steady and optimize performance",
      kcalDeltaRange: [0, 0],
      defaultDelta: 0,
      proteinPerKg: 1.7, // midpoint of 1.6–1.8
      proteinRange: [1.6, 1.8],
      fatPct: 0.275, // midpoint of 25–30%
      color: "#22c55e",
    },
    lean_bulk: {
      id: "lean_bulk",
      label: "Tăng cơ sạch",
      enLabel: "Lean Bulk",
      desc: "Dư calo kiểm soát, hạn chế tăng mỡ",
      enDesc: "Controlled surplus with minimal fat gain",
      kcalDeltaRange: [200, 300],
      defaultDelta: 250,
      proteinPerKg: 1.9, // midpoint of 1.8–2.0
      proteinRange: [1.8, 2.0],
      fatPct: 0.25,
      color: "#a3e635",
    },
  };

  const MEAL_SLOTS = [
    { id: "pre_workout", label: "Trước tập", enLabel: "Pre-workout", icon: "⚡" },
    { id: "breakfast", label: "Bữa sáng", enLabel: "Breakfast", icon: "🌅" },
    { id: "lunch", label: "Bữa trưa", enLabel: "Lunch", icon: "☀️" },
    { id: "dinner", label: "Bữa tối", enLabel: "Dinner", icon: "🌙" },
    { id: "snack", label: "Bữa phụ", enLabel: "Snack", icon: "🍎" },
  ];

  function isViMode() {
    return root.FitI18n ? root.FitI18n.isVi() : true;
  }

  function getGoalLabel(goalId) {
    const g = GOALS[goalId] || GOALS.recomp;
    return isViMode() ? g.label : g.enLabel;
  }

  function getGoalDesc(goalId) {
    const g = GOALS[goalId] || GOALS.recomp;
    return isViMode() ? g.desc : g.enDesc;
  }

  function getActivityLabel(lv) {
    return isViMode() ? lv.label : lv.enLabel;
  }

  function getMealSlotLabel(slot) {
    return isViMode() ? slot.label : slot.enLabel;
  }

  const ECO_THRESHOLDS = {
    greenMax: 3.0, // < 3.0 kg CO2e/day
    yellowMax: 5.5, // 3.0 - 5.5 kg CO2e/day; > 5.5 is red
    swapTriggerPer100g: 2.0,
    proteinTolerancePct: 0.05,
    motorbikeKgPerKm: 0.114, // approx avg gasoline motorbike emissions (~114g CO2e/km)
  };

  function round1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function roundTo(n, step) {
    return Math.round((Number(n) || 0) / step) * step;
  }

  /**
   * Calculate BMR following strict priority:
   * 1. InBody bmr_kcal (if provided & > 0)
   * 2. Katch-McArdle (if body_fat_pct is provided)
   * 3. Mifflin-St Jeor (fallback)
   */
  function calculateBMR(profile = {}, inbodyBmr = null) {
    const directBmr = Number(inbodyBmr);
    if (isFinite(directBmr) && directBmr > 500) {
      return { bmr: Math.round(directBmr), method: "inbody" };
    }

    const weight = Number(profile.weight_kg) || 0;
    const height = Number(profile.height_cm) || 0;
    const age = Number(profile.age) || 0;
    const pbf = profile.body_fat_pct != null && profile.body_fat_pct !== "" ? Number(profile.body_fat_pct) : NaN;
    const gender = String(profile.gender || "male").toLowerCase();

    if (weight > 0 && isFinite(pbf) && pbf > 2 && pbf < 65) {
      const lbm = weight * (1 - pbf / 100);
      return {
        bmr: Math.round(370 + 21.6 * lbm),
        lbm: round1(lbm),
        method: "katch_mcardle",
      };
    }

    const base = 10 * weight + 6.25 * height - 5 * age;
    const offset = gender === "female" || gender === "nu" ? -161 : 5;
    return {
      bmr: Math.max(0, Math.round(base + offset)),
      method: "mifflin_st_jeor",
    };
  }

  function calculateTDEE(bmrKcal, activityLevel = 1.55) {
    const mult = Math.max(1.2, Math.min(1.9, Number(activityLevel) || 1.55));
    return Math.round((Number(bmrKcal) || 0) * mult);
  }

  /**
   * Calculate baseline nutrition target for a chosen goal.
   */
  function calculateNutritionTarget(profile = {}, goalId = "cutting", options = {}) {
    const goal = GOALS[goalId] || GOALS.cutting;
    const weight = Math.max(20, Number(profile.weight_kg) || 70);
    const inbodyBmr = options.inbodyBmr != null ? options.inbodyBmr : null;
    const bmrResult = calculateBMR(profile, inbodyBmr);
    const tdee = calculateTDEE(bmrResult.bmr, profile.activity_level || 1.55);

    const delta =
      typeof options.customDeltaKcal === "number" && isFinite(options.customDeltaKcal)
        ? options.customDeltaKcal
        : goal.defaultDelta;
    const rawTarget = Math.max(1200, tdee + delta);
    const dailyKcal = options.exactCalories ? Math.round(rawTarget) : Math.max(1200, roundTo(rawTarget, 50));

    // Protein: midpoint g/kg, rounded to nearest 5g for clean real-world planning
    const pRate =
      typeof options.proteinPerKg === "number" && isFinite(options.proteinPerKg)
        ? options.proteinPerKg
        : goal.proteinPerKg;
    const protein_g = options.exactProtein ? Math.round(weight * pRate) : roundTo(weight * pRate, 5);

    // Fat: % of total calories (1g = 9 kcal)
    const fatPct =
      typeof options.fatPct === "number" && isFinite(options.fatPct) ? options.fatPct : goal.fatPct;
    const fat_g = Math.max(30, Math.round((dailyKcal * fatPct) / 9));

    // Carbs: remaining calories (1g = 4 kcal)
    const remainingKcal = dailyKcal - protein_g * 4 - fat_g * 9;
    const carbs_g = Math.max(0, Math.round(remainingKcal / 4));

    return {
      goal: goal.id,
      bmr_kcal: bmrResult.bmr,
      bmr_method: bmrResult.method,
      tdee_kcal: tdee,
      activity_level: Number(profile.activity_level) || 1.55,
      kcal_delta: dailyKcal - tdee,
      daily_calorie_target: dailyKcal,
      protein_g,
      carbs_g,
      fat_g,
      co2e_budget_kg: ECO_THRESHOLDS.yellowMax,
      co2e_green_target_kg: ECO_THRESHOLDS.greenMax,
    };
  }

  /**
   * Detect workout intensity from actual logged workouts on the date (preferred)
   * or fallback to scheduled Fit Me session metadata.
   * Returns { workout_title, intensity: "rest"|"light"|"moderate"|"heavy", extra_kcal, extra_carbs_g, source, detail }
   */
  function evaluateWorkoutSync(sessions = [], options = {}) {
    const actualWorkouts = (Array.isArray(options.actualWorkouts) ? options.actualWorkouts : []).filter(Boolean);
    const weightKg = Math.max(40, Number(options.weightKg) || 70);

    if (actualWorkouts.length > 0) {
      let cardioKm = 0;
      let cardioSec = 0;
      let strengthSets = 0;
      let totalDurationSec = 0;

      actualWorkouts.forEach((wo) => {
        totalDurationSec += Number(wo.durationSec) || 0;
        (wo.entries || []).forEach((en) => {
          (en.sets || []).forEach((st) => {
            if (st.completed === false || st.tag === "W") return;
            const spd = Number(st.speedKph) || 0;
            const sec = Number(st.durationSec) || 0;
            if (spd > 0 && sec > 0) {
              cardioSec += sec;
              cardioKm += (spd * sec) / 3600;
            } else {
              strengthSets += 1;
            }
          });
        });
      });

      // Practical athlete carb-refuel scaling from real logged output
      const cardioBurn = cardioKm * weightKg * 0.95;
      const strengthBurn = strengthSets * 8;
      const rawBurn = cardioBurn + strengthBurn;
      // Add extra refueling carbs once actual output exceeds a light baseline (~120 kcal)
      let extraKcal = 0;
      if (rawBurn >= 120) {
        extraKcal = Math.min(650, Math.max(100, roundTo(rawBurn * 0.75, 50)));
      }
      const intensity = extraKcal >= 250 ? "heavy" : extraKcal > 0 ? "moderate" : "light";
      const titles = actualWorkouts.map((w) => w.sessionName || "Workout").join(" + ");
      const parts = [];
      const vi = isViMode();
      if (cardioKm >= 0.1) parts.push(`${cardioKm < 10 ? cardioKm.toFixed(2) : cardioKm.toFixed(1)} km`);
      if (strengthSets > 0) parts.push(vi ? `${strengthSets} hiệp` : `${strengthSets} ${strengthSets === 1 ? "set" : "sets"}`);
      if (!parts.length && totalDurationSec > 0) parts.push(`${Math.max(1, Math.round(totalDurationSec / 60))}${vi ? " phút" : "m"}`);

      return {
        workout_title: titles,
        intensity,
        extra_kcal: extraKcal,
        extra_carbs_g: Math.round(extraKcal / 4),
        source: "actual",
        detail: parts.join(" • "),
      };
    }

    const validSessions = (Array.isArray(sessions) ? sessions : []).filter(Boolean);
    if (!validSessions.length) {
      const restReduce = options.reduceOnRest ? -100 : 0;
      return {
        workout_title: "Rest Day",
        intensity: "rest",
        extra_kcal: restReduce,
        extra_carbs_g: Math.round(restReduce / 4),
        source: "scheduled",
        detail: "",
      };
    }

    const combinedTitle = validSessions.map((s) => s.name || s.title || "Workout").join(" + ");
    const lowerText = validSessions
      .map((s) => `${s.name || ""} ${s.focus || ""} ${(s.focusAreas || []).join(" ")}`.toLowerCase())
      .join(" ");

    const isLongRun = /long\s*run|half\s*marathon|marathon|chạy\s*dài|10k|endurance|zone\s*2|tempo/.test(lowerText);
    const isHeavyLegs = /leg|lower\s*body|quad|hamstring|glute|squat|deadlift|chân/.test(lowerText);
    const isHardDiff = validSessions.some((s) => s.difficulty === "hard");
    const isIntervalCardio = /interval|hiit|zone\s*5|sprint|hybrid/.test(lowerText);

    let extraKcal = 0;
    let intensity = "moderate";

    if (isLongRun && isHeavyLegs) {
      extraKcal = 300;
      intensity = "heavy";
    } else if (isLongRun || isHeavyLegs) {
      extraKcal = isHardDiff ? 250 : 200;
      intensity = "heavy";
    } else if (isIntervalCardio || isHardDiff || validSessions.length >= 2) {
      extraKcal = 200;
      intensity = "heavy";
    } else {
      extraKcal = 0;
      intensity = "moderate";
    }

    return {
      workout_title: combinedTitle,
      intensity,
      extra_kcal: extraKcal,
      extra_carbs_g: Math.round(extraKcal / 4),
      source: "scheduled",
      detail: "",
    };
  }

  /**
   * Apply dynamic workout sync to base nutrition target.
   * 100% of extra/reduced calories go into Carbs; Protein and Fat stay constant.
   */
  function applyDynamicMacroSync(baseTarget, workoutSync) {
    const sync = workoutSync || { workout_title: "Rest Day", intensity: "rest", extra_kcal: 0, extra_carbs_g: 0 };
    const extraKcal = Number(sync.extra_kcal) || 0;
    const extraCarbs = Math.round(extraKcal / 4);
    return {
      ...baseTarget,
      daily_calorie_target: Math.max(1200, (Number(baseTarget.daily_calorie_target) || 0) + extraKcal),
      protein_g: Number(baseTarget.protein_g) || 0,
      carbs_g: Math.max(0, (Number(baseTarget.carbs_g) || 0) + extraCarbs),
      fat_g: Number(baseTarget.fat_g) || 0,
      workout_sync: {
        workout_title: sync.workout_title || "Workout",
        intensity: sync.intensity || "moderate",
        extra_kcal: extraKcal,
        extra_carbs_g: extraCarbs,
      },
    };
  }

  /**
   * Calculate macro & CO2e entry for a food item and weight in grams.
   */
  function calculateFoodItem(food, weightG) {
    const w = Math.max(0, Number(weightG) || 0);
    const p100 = (food && food.per_100g) || {};
    const ratio = w / 100;
    return {
      food_id: food.id,
      name: food.name,
      category: food.category || "other",
      weight_g: round1(w),
      kcal: Math.round((Number(p100.kcal) || 0) * ratio),
      p: round1((Number(p100.p) || 0) * ratio),
      c: round1((Number(p100.c) || 0) * ratio),
      f: round1((Number(p100.f) || 0) * ratio),
      co2e: round2((Number(p100.co2e) || 0) * ratio),
      co2e_per_100g: Number(p100.co2e) || 0,
    };
  }

  /**
   * Get eco status badge info from kg CO2e value.
   */
  function getEcoStatus(co2eKg) {
    const val = Number(co2eKg) || 0;
    const vi = isViMode();
    if (val < ECO_THRESHOLDS.greenMax) {
      return {
        status: "green",
        label: vi ? "Xanh — Tác động thấp" : "Green — Low Impact",
        short: vi ? "Xanh" : "Green",
        color: "#22c55e",
      };
    }
    if (val <= ECO_THRESHOLDS.yellowMax) {
      return {
        status: "yellow",
        label: vi ? "Vàng — Trung bình" : "Yellow — Moderate",
        short: vi ? "Vàng" : "Yellow",
        color: "#eab308",
      };
    }
    return {
      status: "red",
      label: vi ? "Đỏ — Tác động cao" : "Red — High Impact",
      short: vi ? "Đỏ" : "Red",
      color: "#f43f5e",
    };
  }

  /**
   * Convert kg CO2e to intuitive motorbike distance equivalent (km).
   */
  function co2eToMotorbikeKm(co2eKg) {
    const val = Math.max(0, Number(co2eKg) || 0);
    return Math.round(val / ECO_THRESHOLDS.motorbikeKgPerKm);
  }

  /**
   * Aggregate totals across all meal slots in a daily log.
   */
  function calculateDailyTotals(meals = {}) {
    let calories = 0;
    let protein_g = 0;
    let carbs_g = 0;
    let fat_g = 0;
    let co2e_kg = 0;

    MEAL_SLOTS.forEach(({ id }) => {
      const items = Array.isArray(meals[id]) ? meals[id] : [];
      items.forEach((it) => {
        calories += Number(it.kcal) || 0;
        protein_g += Number(it.p) || 0;
        carbs_g += Number(it.c) || 0;
        fat_g += Number(it.f) || 0;
        co2e_kg += Number(it.co2e) || 0;
      });
    });

    const co2eRounded = round2(co2e_kg);
    const eco = getEcoStatus(co2eRounded);

    return {
      calories: Math.round(calories),
      protein_g: round1(protein_g),
      carbs_g: round1(carbs_g),
      fat_g: round1(fat_g),
      co2e_kg: co2eRounded,
      eco_status: eco.status,
      motorbike_km: co2eToMotorbikeKm(co2eRounded),
    };
  }

  /**
   * Smart Swap Engine:
   * When a food has co2e_per_100g > 2.0, suggest lower-emission protein alternatives
   * matched to the same protein amount (±5%) and sorted by CO2e savings.
   */
  function findSmartSwaps(food, weightG, allFoods = [], maxResults = 3) {
    if (!food || !food.per_100g) return [];
    const sourceCo2e100 = Number(food.per_100g.co2e) || 0;
    if (sourceCo2e100 <= ECO_THRESHOLDS.swapTriggerPer100g) return [];

    const sourceWeight = Math.max(1, Number(weightG) || 100);
    const sourceProtein100 = Number(food.per_100g.p) || 0;
    if (sourceProtein100 <= 0) return [];

    const sourceCalc = calculateFoodItem(food, sourceWeight);
    const targetProtein = sourceCalc.p;
    const preferredOrder = new Map([
      ["food-chicken-breast-raw", 1],
      ["food-egg", 2],
      ["food-lentils-cooked", 3],
      ["food-tofu-firm", 4],
      ["food-chicken-breast-cooked", 5],
      ["food-tuna", 6],
    ]);

    const candidates = allFoods
      .filter((f) => {
        if (!f || f.id === food.id || !f.per_100g) return false;
        const p100 = Number(f.per_100g.p) || 0;
        const c100 = Number(f.per_100g.co2e) || 0;
        // Must be meaningful protein source and much lower emission
        return p100 >= 8 && c100 < sourceCo2e100 * 0.5 && c100 <= ECO_THRESHOLDS.swapTriggerPer100g;
      })
      .map((alt) => {
        const altP100 = Number(alt.per_100g.p);
        // Round swap weight to nearest 5g for realistic portioning
        const exactWeight = (targetProtein / altP100) * 100;
        let altWeight = Math.max(5, Math.round(exactWeight / 5) * 5);
        // Verify within ±5% protein tolerance; otherwise keep exact rounded gram
        const altCheck = calculateFoodItem(alt, altWeight);
        if (Math.abs(altCheck.p - targetProtein) / Math.max(0.1, targetProtein) > ECO_THRESHOLDS.proteinTolerancePct) {
          altWeight = Math.max(1, Math.round(exactWeight));
        }
        const altCalc = calculateFoodItem(alt, altWeight);
        const savedCo2e = round2(sourceCalc.co2e - altCalc.co2e);
        const savedPct = sourceCalc.co2e > 0 ? Math.round((savedCo2e / sourceCalc.co2e) * 100) : 0;
        return {
          food: alt,
          weight_g: altWeight,
          item: altCalc,
          source_co2e: sourceCalc.co2e,
          saved_co2e: savedCo2e,
          saved_pct: savedPct,
          protein_diff_pct: round1(((altCalc.p - targetProtein) / Math.max(0.1, targetProtein)) * 100),
          is_realistic: altWeight <= sourceWeight * 3.5, // prefer reasonable portion sizes
          priority: preferredOrder.get(alt.id) || 50,
        };
      })
      .filter((s) => s.saved_co2e > 0 && s.is_realistic)
      .sort((a, b) => {
        // Prioritize core realistic swaps (chicken breast, eggs, lentils) while favoring high savings
        if (a.priority !== b.priority) return a.priority - b.priority;
        return b.saved_co2e - a.saved_co2e;
      });

    return candidates.slice(0, maxResults);
  }

  function createEmptyDailyLog(dateStr) {
    return {
      date: dateStr,
      workout_sync: { workout_title: "Rest Day", intensity: "rest", extra_kcal: 0, extra_carbs_g: 0 },
      totals: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, co2e_kg: 0, eco_status: "green", motorbike_km: 0 },
      meals: {
        pre_workout: [],
        breakfast: [],
        lunch: [],
        dinner: [],
        snack: [],
      },
    };
  }

  /**
   * Search foods locally (case-insensitive & accent-insensitive Vietnamese search).
   */
  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .trim();
  }

  function searchFoods(foods = [], query = "", category = "all") {
    const q = normalizeText(query);
    return foods.filter((f) => {
      if (!f) return false;
      if (category && category !== "all" && f.category !== category) return false;
      if (!q) return true;
      const haystack = [f.name, f.name_en, ...(Array.isArray(f.aliases) ? f.aliases : [])]
        .filter(Boolean)
        .map(normalizeText)
        .join(" ");
      return haystack.includes(q);
    });
  }

  root.FitNutritionEngine = {
    ACTIVITY_LEVELS,
    GOALS,
    MEAL_SLOTS,
    ECO_THRESHOLDS,
    getGoalLabel,
    getGoalDesc,
    getActivityLabel,
    getMealSlotLabel,
    calculateBMR,
    calculateTDEE,
    calculateNutritionTarget,
    evaluateWorkoutSync,
    applyDynamicMacroSync,
    calculateFoodItem,
    getEcoStatus,
    co2eToMotorbikeKm,
    calculateDailyTotals,
    findSmartSwaps,
    createEmptyDailyLog,
    normalizeText,
    searchFoods,
  };
})(typeof window !== "undefined" ? window : globalThis);
