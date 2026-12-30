// Fit Me — Pure InBody AI Recommendation & Analysis Engine
// Covers: Goal suggestion from weight_control, muscle imbalance rules,
// trunk fat / visceral fat rules, low SMM ratio rule, and scan delta calculations.

(function (root) {
  function round1(n) {
    return Math.round((Number(n) || 0) * 10) / 10;
  }

  function round2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function pctDiff(a, b) {
    const maxVal = Math.max(Number(a) || 0, Number(b) || 0);
    if (maxVal <= 0) return { diffKg: 0, diffPct: 0, weakerSide: null };
    const diffKg = round2(Math.abs(a - b));
    const diffPct = round2((diffKg / maxVal) * 100);
    const weakerSide = a < b ? "left" : b < a ? "right" : null;
    return { diffKg, diffPct, weakerSide };
  }

  /**
   * Recommend nutrition goal from InBody weight_control object.
   * PRD §2.4:
   * - fat_control_kg <= -1.5 && muscle_control_kg == 0 -> cutting
   * - fat_control_kg < 0 && muscle_control_kg > 0 -> recomp
   * - fat_control_kg >= 0 && muscle_control_kg > 0 -> lean_bulk
   * - otherwise -> maintenance
   */
  function recommendGoalFromInBody(weightControl = {}) {
    const fat = Number(weightControl.fat_control_kg ?? 0);
    const muscle = Number(weightControl.muscle_control_kg ?? 0);

    if (fat <= -1.5 && muscle === 0) return "cutting";
    if (fat < 0 && muscle > 0) return "recomp";
    if (fat >= 0 && muscle > 0) return "lean_bulk";
    if (fat <= -1.5) return "cutting";
    return "maintenance";
  }

  /**
   * Run all InBody diagnostic rules and generate actionable workout alert cards.
   * Optional 3rd arg `prevScan` enables delta trend alerts (muscle loss / rapid fat gain).
   */
  function analyzeInBodyScan(scan = {}, profile = {}, prevScan = null) {
    const m = scan.metrics || scan;
    const wc = scan.weight_control || {};
    const lean = scan.segmental_lean || {};
    const leanPct = scan.segmental_lean_pct || {};
    const fat = scan.segmental_fat || {};

    const weightKg = Number(m.weight_kg ?? scan.weight_kg) || 0;
    const smmKg = Number(m.smm_kg ?? scan.smm_kg) || 0;
    const bodyFatMass = Number(m.body_fat_mass_kg ?? scan.body_fat_mass_kg) || 0;
    const visceralFat = m.visceral_fat_level != null ? Number(m.visceral_fat_level) : scan.visceral_fat_level != null ? Number(scan.visceral_fat_level) : null;
    const gender = String((profile && profile.gender) || scan.gender || "male").toLowerCase();

    const suggestedGoal = recommendGoalFromInBody(wc);
    const alerts = [];

    // Rule 1: Leg Muscle Imbalance (|L - R| / max(L, R) >= 3% OR >= 0.25 kg)
    let legImbalanceKg = 0;
    let legImbalancePct = 0;
    if (lean.left_leg != null && lean.right_leg != null) {
      const leg = pctDiff(Number(lean.left_leg), Number(lean.right_leg));
      legImbalanceKg = leg.diffKg;
      legImbalancePct = leg.diffPct;
      if (leg.diffPct >= 3.0 || leg.diffKg >= 0.25) {
        const weakLabel = leg.weakerSide === "right" ? "chân phải" : "chân trái";
        const strongLabel = leg.weakerSide === "right" ? "chân trái" : "chân phải";
        const weakEn = leg.weakerSide === "right" ? "right leg" : "left leg";
        const strongEn = leg.weakerSide === "right" ? "left leg" : "right leg";
        alerts.push({
          id: "alert-leg-imbalance",
          type: "leg_imbalance",
          severity: leg.diffPct >= 5.0 ? "high" : "medium",
          title: `Lệch cơ chân (${leg.diffPct}% • ${leg.diffKg} kg)`,
          title_en: `Leg Muscle Imbalance (${leg.diffPct}% • ${leg.diffKg} kg)`,
          message: `Cơ ${weakLabel} (${leg.weakerSide === "right" ? lean.right_leg : lean.left_leg} kg) hụt hơn ${strongLabel} (${leg.weakerSide === "right" ? lean.left_leg : lean.right_leg} kg).`,
          message_en: `Your ${weakEn} (${leg.weakerSide === "right" ? lean.right_leg : lean.left_leg} kg) trails your ${strongEn} (${leg.weakerSide === "right" ? lean.left_leg : lean.right_leg} kg).`,
          rule_text: `Luôn tập ${weakLabel} trước, lấy số rep của ${weakLabel} làm chuẩn cho chân còn lại.`,
          rule_text_en: `Always train your ${weakEn} first and match the other side to its rep count.`,
          suggested_exercises: ["Bulgarian Split Squat", "Single Leg RDL (Kettlebell)", "Single Leg Pogos"],
          suggested_exercise_ids: ["bulgarian-split-squat-dumbbell", "single-leg-kettlebell-rdl", "single-leg-pogo-hops"],
          workout_tags: ["legs", "lower", "quads", "hamstrings", "glutes", "run", "chân"],
          applied: true,
        });
      }
    }

    // Rule 2: Arm Muscle Imbalance (|L - R| / max(L, R) >= 3% OR >= 0.15 kg)
    let armImbalanceKg = 0;
    let armImbalancePct = 0;
    if (lean.left_arm != null && lean.right_arm != null) {
      const arm = pctDiff(Number(lean.left_arm), Number(lean.right_arm));
      armImbalanceKg = arm.diffKg;
      armImbalancePct = arm.diffPct;
      if (arm.diffPct >= 3.0 || arm.diffKg >= 0.15) {
        const weakLabel = arm.weakerSide === "right" ? "tay phải" : "tay trái";
        const strongLabel = arm.weakerSide === "right" ? "tay trái" : "tay phải";
        const weakEn = arm.weakerSide === "right" ? "right arm" : "left arm";
        const strongEn = arm.weakerSide === "right" ? "left arm" : "right arm";
        alerts.push({
          id: "alert-arm-imbalance",
          type: "arm_imbalance",
          severity: arm.diffPct >= 5.0 ? "high" : "medium",
          title: `Lệch cơ tay (${arm.diffPct}% • ${arm.diffKg} kg)`,
          title_en: `Arm Muscle Imbalance (${arm.diffPct}% • ${arm.diffKg} kg)`,
          message: `Cơ ${weakLabel} (${arm.weakerSide === "right" ? lean.right_arm : lean.left_arm} kg) hụt hơn ${strongLabel} (${arm.weakerSide === "right" ? lean.left_arm : lean.right_arm} kg).`,
          message_en: `Your ${weakEn} (${arm.weakerSide === "right" ? lean.right_arm : lean.left_arm} kg) trails your ${strongEn} (${arm.weakerSide === "right" ? lean.left_arm : lean.right_arm} kg).`,
          rule_text: `Tập ${weakLabel} trước, không tập dư rep cho tay khỏe.`,
          rule_text_en: `Start with your ${weakEn} and never do extra reps on the stronger arm.`,
          suggested_exercises: ["Incline DB Curl", "Standing Hammer Curl", "Single-Arm Cable Lateral Raise"],
          suggested_exercise_ids: ["incline-dumbbell-curl", "dumbbell-hammer-curl", "cable-lateral-raise"],
          workout_tags: ["upper", "arms", "biceps", "triceps", "shoulders", "tay", "vai"],
          applied: true,
        });
      }
    }

    // Rule 3: High Trunk Fat Ratio (segmental_fat.trunk / body_fat_mass >= 0.50)
    let trunkFatRatio = 0;
    if (fat.trunk != null && bodyFatMass > 0) {
      trunkFatRatio = Math.round((Number(fat.trunk) / bodyFatMass) * 1000) / 1000;
      if (trunkFatRatio >= 0.5) {
        const pct = round1(trunkFatRatio * 100);
        const visceralSafeNote =
          visceralFat != null && visceralFat < 10
            ? `Mỡ dưới da an toàn (Mỡ nội tạng Level ${visceralFat} < 10).`
            : visceralFat != null
              ? `Lưu ý mỡ nội tạng cao (Level ${visceralFat} ≥ 10).`
              : "Kiểm tra thêm chỉ số mỡ nội tạng định kỳ.";
        const visceralSafeNoteEn =
          visceralFat != null && visceralFat < 10
            ? `Subcutaneous fat is safe (Visceral Level ${visceralFat} < 10).`
            : visceralFat != null
              ? `Watch elevated visceral fat (Level ${visceralFat} ≥ 10).`
              : "Check visceral fat levels periodically.";
        alerts.push({
          id: "alert-trunk-fat",
          type: "trunk_fat",
          severity: visceralFat != null && visceralFat >= 10 ? "high" : "medium",
          title: `Mỡ vùng thân cao (${pct}%)`,
          title_en: `High Trunk Fat Ratio (${pct}%)`,
          message: `Mỡ thân ${fat.trunk} kg / ${bodyFatMass} kg tổng mỡ. ${visceralSafeNote}`,
          message_en: `Trunk fat ${fat.trunk} kg / ${bodyFatMass} kg total fat. ${visceralSafeNoteEn}`,
          rule_text: "Duy trì Interval Run (Zone 5), đi bộ dốc 15 phút cuối buổi và ưu tiên Core tải nặng.",
          rule_text_en: "Keep Interval Run (Zone 5), 15 min incline walk, and prioritize weighted core work.",
          note_badge: visceralFat != null && visceralFat < 10 ? "Mỡ dưới da an toàn" : null,
          note_badge_en: visceralFat != null && visceralFat < 10 ? "Safe subcutaneous" : null,
          suggested_exercises: ["Interval Run (Zone 5)", "Incline Treadmill Walk (15p)", "Hanging Leg Raise", "Cable Crunch", "L-Sit"],
          suggested_exercise_ids: ["treadmill-sprint-intervals", "treadmill-incline-walk", "hanging-leg-raise", "cable-kneeling-crunch", "parallel-bar-l-sit-hold"],
          workout_tags: ["core", "abs", "cardio", "run", "upper", "lower", "full"],
          applied: true,
        });
      }
    }

    // Rule 4: Low Muscle Mass Ratio (smm_kg / weight_kg < 0.42 for male, < 0.34 for female)
    const smmRatio = weightKg > 0 && smmKg > 0 ? round2(smmKg / weightKg) : 0;
    const minSmmThreshold = gender === "female" || gender === "nu" ? 0.34 : 0.42;
    if (smmRatio > 0 && smmRatio < minSmmThreshold) {
      alerts.push({
        id: "alert-low-smm",
        type: "low_smm",
        severity: "medium",
        title: `Tỷ lệ cơ còn thấp (${round1(smmRatio * 100)}%)`,
        title_en: `Low Muscle Ratio (${round1(smmRatio * 100)}%)`,
        message: `Tỷ lệ cơ xương SMM/Weight hiện là ${round1(smmRatio * 100)}% (mục tiêu ≥ ${Math.round(minSmmThreshold * 100)}%).`,
        message_en: `Skeletal muscle ratio (SMM/Weight) is ${round1(smmRatio * 100)}% (target ≥ ${Math.round(minSmmThreshold * 100)}%).`,
        rule_text: "Ưu tiên bài Compound đa khớp đầu buổi với tiến bộ tải trọng đều đặn.",
        rule_text_en: "Lead sessions with multi-joint compounds and focus on progressive overload.",
        suggested_exercises: ["Pull-up", "Chest Dips", "Incline DB Press", "Chest-Supported Row"],
        suggested_exercise_ids: ["pull-up", "chest-dip", "incline-dumbbell-bench-press", "chest-supported-dumbbell-row"],
        workout_tags: ["chest", "back", "upper", "full", "shoulders"],
        applied: true,
      });
    }

    // Rule 5: Segmental Under-90% Weakness (detects bilateral weakness even if L == R)
    const segLabels = [
      ["left_arm", "Tay trái", "Left arm", "upper"],
      ["right_arm", "Tay phải", "Right arm", "upper"],
      ["trunk", "Thân giữa", "Trunk", "core"],
      ["left_leg", "Chân trái", "Left leg", "lower"],
      ["right_leg", "Chân phải", "Right leg", "lower"],
    ];
    const underParts = segLabels.filter(([k]) => leanPct[k] != null && Number(leanPct[k]) < 90);
    if (underParts.length > 0) {
      const viList = underParts.map(([k, vi]) => `${vi} (${leanPct[k]}%)`).join(", ");
      const enList = underParts.map(([k, , en]) => `${en} (${leanPct[k]}%)`).join(", ");
      const hasLower = underParts.some(([, , , t]) => t === "lower");
      const hasCore = underParts.some(([, , , t]) => t === "core");
      alerts.push({
        id: "alert-segmental-under",
        type: "segmental_under",
        severity: "medium",
        title: `Vùng cơ dưới chuẩn <90%`,
        title_en: `Underdeveloped Segments (<90%)`,
        message: `Chỉ số cơ so với chuẩn thấp ở: ${viList}.`,
        message_en: `Below 90% of reference lean mass in: ${enList}.`,
        rule_text: "Tăng thêm 2–4 hiệp/tuần và ưu tiên bài cơ bản kiểm soát nhịp chậm cho vùng thiếu.",
        rule_text_en: "Add 2–4 weekly sets with controlled tempo compounds targeting the lagging segments.",
        suggested_exercises: hasLower
          ? ["Barbell Back Squat", "Barbell Romanian Deadlift", "Bulgarian Split Squat"]
          : hasCore
            ? ["Hanging Leg Raise", "Forearm Plank", "Ab Wheel Rollout"]
            : ["Pull-up", "Incline DB Press", "Chest-Supported Row"],
        suggested_exercise_ids: hasLower
          ? ["barbell-back-squat", "barbell-romanian-deadlift", "bulgarian-split-squat-dumbbell"]
          : hasCore
            ? ["hanging-leg-raise", "forearm-plank", "ab-wheel-rollout"]
            : ["pull-up", "incline-dumbbell-bench-press", "chest-supported-dumbbell-row"],
        workout_tags: hasLower ? ["legs", "lower", "quads", "hamstrings", "glutes"] : ["upper", "chest", "back", "core", "full"],
        applied: true,
      });
    }

    // Rule 6: Upper vs Lower Lean Balance (armSum / legSum outside 0.30..0.44)
    let upperLowerRatio = null;
    if (lean.left_arm != null && lean.right_arm != null && lean.left_leg != null && lean.right_leg != null) {
      const armSum = Number(lean.left_arm) + Number(lean.right_arm);
      const legSum = Number(lean.left_leg) + Number(lean.right_leg);
      if (legSum > 0) {
        upperLowerRatio = round2(armSum / legSum);
        if (upperLowerRatio > 0.44) {
          alerts.push({
            id: "alert-lower-lagging",
            type: "upper_lower_balance",
            severity: "medium",
            title: `Thân dưới yếu hơn thân trên`,
            title_en: `Lower Body Trailing Upper Body`,
            message: `Tỷ lệ cơ tay/chân là ${upperLowerRatio} (mục tiêu cân đối 0.30–0.44).`,
            message_en: `Arm-to-leg lean ratio is ${upperLowerRatio} (balanced range: 0.30–0.44).`,
            rule_text: "Đảm bảo ít nhất 2 buổi tập chân/tuần và đặt bài Compound chân đầu buổi.",
            rule_text_en: "Schedule at least 2 lower-body sessions weekly and lead with compound leg lifts.",
            suggested_exercises: ["Barbell Back Squat", "Barbell Romanian Deadlift", "Bulgarian Split Squat"],
            suggested_exercise_ids: ["barbell-back-squat", "barbell-romanian-deadlift", "bulgarian-split-squat-dumbbell"],
            workout_tags: ["legs", "lower", "quads", "hamstrings", "glutes"],
            applied: true,
          });
        } else if (upperLowerRatio < 0.30) {
          alerts.push({
            id: "alert-upper-lagging",
            type: "upper_lower_balance",
            severity: "medium",
            title: `Thân trên yếu hơn thân dưới`,
            title_en: `Upper Body Trailing Lower Body`,
            message: `Tỷ lệ cơ tay/chân là ${upperLowerRatio} (mục tiêu cân đối 0.30–0.44).`,
            message_en: `Arm-to-leg lean ratio is ${upperLowerRatio} (balanced range: 0.30–0.44).`,
            rule_text: "Tăng volume kéo–đẩy thân trên và bổ sung bài tay phụ cuối buổi.",
            rule_text_en: "Increase upper push/pull volume and add arm accessories at the end of sessions.",
            suggested_exercises: ["Pull-up", "Incline DB Press", "Chest-Supported Row"],
            suggested_exercise_ids: ["pull-up", "incline-dumbbell-bench-press", "chest-supported-dumbbell-row"],
            workout_tags: ["upper", "chest", "back", "arms", "shoulders"],
            applied: true,
          });
        }
      }
    }

    // Rule 7: Standalone Elevated Visceral Fat (>= 10)
    if (visceralFat != null && visceralFat >= 10) {
      alerts.push({
        id: "alert-visceral-fat",
        type: "visceral_fat",
        severity: "high",
        title: `Mỡ nội tạng cao (Level ${visceralFat})`,
        title_en: `Elevated Visceral Fat (Level ${visceralFat})`,
        message: `Mỡ nội tạng đạt Level ${visceralFat} (ngưỡng an toàn < 10).`,
        message_en: `Visceral fat is Level ${visceralFat} (healthy target < 10).`,
        rule_text: "Ưu tiên đi bộ dốc / Cardio Zone 2–5 đều đặn 3–4 buổi/tuần và giảm đường tinh luyện.",
        rule_text_en: "Prioritize brisk incline walking / Zone 2–5 cardio 3–4x weekly and cut refined sugars.",
        suggested_exercises: ["Treadmill Incline Walk", "Interval Run (Zone 5)"],
        suggested_exercise_ids: ["treadmill-incline-walk", "treadmill-sprint-intervals"],
        workout_tags: ["cardio", "run", "full", "core"],
        applied: true,
      });
    }

    // Rule 8: Trend Delta Alert (compares latest scan vs previous scan)
    if (prevScan) {
      const delta = computeScanDelta(scan, prevScan);
      if (delta && delta.smm_kg != null && delta.smm_kg <= -0.5) {
        alerts.push({
          id: "alert-delta-smm-loss",
          type: "delta_smm_loss",
          severity: "high",
          title: `Giảm cơ nhanh (${delta.smm_kg} kg SMM)`,
          title_en: `Rapid Muscle Loss (${delta.smm_kg} kg SMM)`,
          message: `Cơ xương giảm ${Math.abs(delta.smm_kg)} kg so với lần đo trước.`,
          message_en: `Skeletal muscle dropped ${Math.abs(delta.smm_kg)} kg since your previous scan.`,
          rule_text: "Giảm mức thâm hụt calo (+150–200 kcal), giữ protein ≥ 2g/kg và ưu tiên giấc ngủ.",
          rule_text_en: "Ease your calorie deficit (+150–200 kcal), keep protein ≥ 2g/kg, and prioritize recovery.",
          suggested_exercises: ["Pull-up", "Barbell Back Squat", "Incline DB Press"],
          suggested_exercise_ids: ["pull-up", "barbell-back-squat", "incline-dumbbell-bench-press"],
          workout_tags: ["upper", "lower", "chest", "back", "legs", "full"],
          applied: true,
        });
      } else if (delta && delta.body_fat_mass_kg != null && delta.body_fat_mass_kg >= 1.0 && (delta.smm_kg == null || delta.smm_kg <= 0.2)) {
        alerts.push({
          id: "alert-delta-fat-gain",
          type: "delta_fat_gain",
          severity: "medium",
          title: `Tăng mỡ nhanh (+${delta.body_fat_mass_kg} kg)`,
          title_en: `Fast Fat Gain (+${delta.body_fat_mass_kg} kg)`,
          message: `Mỡ cơ thể tăng ${delta.body_fat_mass_kg} kg trong khi cơ chỉ thay đổi ${delta.smm_kg ?? 0} kg.`,
          message_en: `Body fat rose ${delta.body_fat_mass_kg} kg while muscle changed only ${delta.smm_kg ?? 0} kg.`,
          rule_text: "Cắt bớt ~150 kcal/ngày (từ tinh bột/đường) và thêm 15 phút đi bộ dốc sau buổi tập.",
          rule_text_en: "Trim ~150 kcal/day from carbs/sugar and add 15 min incline walking post-workout.",
          suggested_exercises: ["Treadmill Incline Walk", "Hanging Leg Raise"],
          suggested_exercise_ids: ["treadmill-incline-walk", "hanging-leg-raise"],
          workout_tags: ["cardio", "run", "core", "full"],
          applied: true,
        });
      }
    }

    return {
      suggested_goal: suggestedGoal,
      leg_imbalance_kg: legImbalanceKg,
      leg_imbalance_pct: legImbalancePct,
      arm_imbalance_kg: armImbalanceKg,
      arm_imbalance_pct: armImbalancePct,
      trunk_fat_ratio: trunkFatRatio,
      smm_ratio: smmRatio,
      upper_lower_ratio: upperLowerRatio,
      alerts,
    };
  }

  /**
   * Build the compact `latest_inbody_summary` object saved on `users/{uid}`.
   */
  function buildLatestSummary(scan, analysis, scanId) {
    const m = scan.metrics || scan;
    return {
      scan_id: scanId || scan.id || `scan-${Date.now()}`,
      scan_date: scan.scan_date || "",
      inbody_score: m.score ?? scan.inbody_score ?? null,
      weight_kg: m.weight_kg ?? scan.weight_kg ?? null,
      smm_kg: m.smm_kg ?? scan.smm_kg ?? null,
      pbf_pct: m.pbf_pct ?? scan.pbf_pct ?? null,
      bmr_kcal: m.bmr_kcal ?? scan.bmr_kcal ?? null,
      visceral_fat_level: m.visceral_fat_level ?? scan.visceral_fat_level ?? null,
      leg_imbalance_kg: analysis.leg_imbalance_kg,
      leg_imbalance_pct: analysis.leg_imbalance_pct,
      arm_imbalance_kg: analysis.arm_imbalance_kg,
      arm_imbalance_pct: analysis.arm_imbalance_pct,
      trunk_fat_ratio: analysis.trunk_fat_ratio,
      suggested_goal: analysis.suggested_goal,
      active_alerts: analysis.alerts || [],
    };
  }

  /**
   * Calculate deltas between latest scan and previous scan.
   */
  function computeScanDelta(currentScan, prevScan) {
    if (!currentScan || !prevScan) return null;
    const c = currentScan.metrics || currentScan;
    const p = prevScan.metrics || prevScan;
    const diff = (a, b) => (a != null && b != null ? round1(Number(a) - Number(b)) : null);
    return {
      weight_kg: diff(c.weight_kg, p.weight_kg),
      smm_kg: diff(c.smm_kg, p.smm_kg),
      pbf_pct: diff(c.pbf_pct, p.pbf_pct),
      body_fat_mass_kg: diff(c.body_fat_mass_kg, p.body_fat_mass_kg),
      score: diff(c.score ?? currentScan.inbody_score, p.score ?? prevScan.inbody_score),
    };
  }

  /**
   * Filter active InBody alerts relevant to a given workout session.
   */
  function getAlertsForWorkout(summary, sessionMeta = {}) {
    const alerts = (summary && Array.isArray(summary.active_alerts) ? summary.active_alerts : []).filter(
      (a) => a && a.applied !== false
    );
    if (!alerts.length) return [];

    const text = [
      sessionMeta.name || "",
      sessionMeta.focus || "",
      ...(Array.isArray(sessionMeta.focusAreas) ? sessionMeta.focusAreas : []),
    ]
      .join(" ")
      .toLowerCase();

    if (!text.trim()) return alerts;
    return alerts.filter((a) => {
      if (!Array.isArray(a.workout_tags) || !a.workout_tags.length) return true;
      return a.workout_tags.some((tag) => text.includes(String(tag).toLowerCase()));
    });
  }

  /**
   * Normalize either flat Gemini JSON output or nested Firestore scan schema.
   */
  function normalizeScanRecord(raw = {}, driveFileId = null) {
    const pickNum = (v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      return isFinite(n) ? n : null;
    };
    const m = raw.metrics || raw;
    const wc = raw.weight_control || {};
    const sl = raw.segmental_lean || {};
    const slp = raw.segmental_lean_pct || {};
    const sf = raw.segmental_fat || {};
    const sfp = raw.segmental_fat_pct || {};

    return {
      id: raw.id || `inbody-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      scan_date: raw.scan_date || new Date().toISOString().slice(0, 10),
      drive_file_id: driveFileId || raw.drive_file_id || null,
      metrics: {
        score: pickNum(m.score ?? raw.inbody_score),
        weight_kg: pickNum(m.weight_kg ?? raw.weight_kg),
        smm_kg: pickNum(m.smm_kg ?? raw.smm_kg),
        body_fat_mass_kg: pickNum(m.body_fat_mass_kg ?? raw.body_fat_mass_kg),
        pbf_pct: pickNum(m.pbf_pct ?? raw.pbf_pct),
        bmr_kcal: pickNum(m.bmr_kcal ?? raw.bmr_kcal),
        visceral_fat_level: pickNum(m.visceral_fat_level ?? raw.visceral_fat_level),
        whr: pickNum(m.whr ?? raw.whr),
        recommended_calorie_intake: pickNum(m.recommended_calorie_intake ?? raw.recommended_calorie_intake),
      },
      weight_control: {
        target_weight_kg: pickNum(wc.target_weight_kg),
        fat_control_kg: pickNum(wc.fat_control_kg),
        muscle_control_kg: pickNum(wc.muscle_control_kg),
      },
      segmental_lean: {
        left_arm: pickNum(sl.left_arm),
        right_arm: pickNum(sl.right_arm),
        trunk: pickNum(sl.trunk),
        left_leg: pickNum(sl.left_leg),
        right_leg: pickNum(sl.right_leg),
      },
      segmental_lean_pct: {
        left_arm: pickNum(slp.left_arm),
        right_arm: pickNum(slp.right_arm),
        trunk: pickNum(slp.trunk),
        left_leg: pickNum(slp.left_leg),
        right_leg: pickNum(slp.right_leg),
      },
      segmental_fat: {
        left_arm: pickNum(sf.left_arm),
        right_arm: pickNum(sf.right_arm),
        trunk: pickNum(sf.trunk),
        left_leg: pickNum(sf.left_leg),
        right_leg: pickNum(sf.right_leg),
      },
      segmental_fat_pct: {
        left_arm: pickNum(sfp.left_arm),
        right_arm: pickNum(sfp.right_arm),
        trunk: pickNum(sfp.trunk),
        left_leg: pickNum(sfp.left_leg),
        right_leg: pickNum(sfp.right_leg),
      },
    };
  }

  root.FitInBodyEngine = {
    recommendGoalFromInBody,
    analyzeInBodyScan,
    buildLatestSummary,
    computeScanDelta,
    getAlertsForWorkout,
    normalizeScanRecord,
  };
})(typeof window !== "undefined" ? window : globalThis);
