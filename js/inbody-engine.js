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
   */
  function analyzeInBodyScan(scan = {}, profile = {}) {
    const m = scan.metrics || scan;
    const wc = scan.weight_control || {};
    const lean = scan.segmental_lean || {};
    const fat = scan.segmental_fat || {};

    const weightKg = Number(m.weight_kg ?? scan.weight_kg) || 0;
    const smmKg = Number(m.smm_kg ?? scan.smm_kg) || 0;
    const bodyFatMass = Number(m.body_fat_mass_kg ?? scan.body_fat_mass_kg) || 0;
    const visceralFat = m.visceral_fat_level != null ? Number(m.visceral_fat_level) : scan.visceral_fat_level != null ? Number(scan.visceral_fat_level) : null;
    const gender = String(profile.gender || scan.gender || "male").toLowerCase();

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
        workout_tags: ["chest", "back", "upper", "full", "shoulders"],
        applied: true,
      });
    }

    return {
      suggested_goal: suggestedGoal,
      leg_imbalance_kg: legImbalanceKg,
      leg_imbalance_pct: legImbalancePct,
      arm_imbalance_kg: armImbalanceKg,
      arm_imbalance_pct: armImbalancePct,
      trunk_fat_ratio: trunkFatRatio,
      smm_ratio: smmRatio,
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
    const sf = raw.segmental_fat || {};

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
      segmental_fat: {
        left_arm: pickNum(sf.left_arm),
        right_arm: pickNum(sf.right_arm),
        trunk: pickNum(sf.trunk),
        left_leg: pickNum(sf.left_leg),
        right_leg: pickNum(sf.right_leg),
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
