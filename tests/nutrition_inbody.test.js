// Unit Tests for Fit Me Nutrition, Carbon Footprint & InBody Engines
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc \
//   js/foods-seed.js js/nutrition-engine.js js/inbody-engine.js tests/nutrition_inbody.test.js

(function () {
  let passed = 0;
  let failed = 0;

  function assert(cond, msg) {
    if (cond) {
      passed += 1;
    } else {
      failed += 1;
      print("FAIL: " + msg);
    }
  }

  function assertEqual(actual, expected, msg) {
    assert(actual === expected, `${msg} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }

  function assertApprox(actual, expected, tol, msg) {
    assert(
      Math.abs(actual - expected) <= tol,
      `${msg} — expected ~${expected} (±${tol}), got ${actual}`
    );
  }

  const N = globalThis.FitNutritionEngine;
  const I = globalThis.FitInBodyEngine;
  const F = globalThis.FitFoodsSeed;

  // -------------------------------------------------------------------------
  // 1. PRD §6.1 — Real InBody 270 Test Case (2026-12-26)
  // -------------------------------------------------------------------------
  const scan270Raw = {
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
  };

  const profile = {
    weight_kg: 74.2,
    height_cm: 171,
    age: 34,
    gender: "male",
    body_fat_pct: 17.2,
    activity_level: 1.55,
  };

  const scan = I.normalizeScanRecord(scan270Raw, "drive-test-123");
  assertEqual(scan.drive_file_id, "drive-test-123", "Normalized scan preserves drive_file_id");
  assertEqual(scan.metrics.bmr_kcal, 1696, "Normalized scan preserves bmr_kcal");

  const analysis = I.analyzeInBodyScan(scan, profile);
  assertEqual(analysis.suggested_goal, "cutting", "PRD 6.1 Goal suggestion is cutting");

  // Alert 1: Leg Imbalance (5.0% >= 3%, 0.48 kg >= 0.25 kg)
  const legAlert = analysis.alerts.find((a) => a.type === "leg_imbalance");
  assert(Boolean(legAlert), "PRD 6.1 Leg imbalance alert triggered");
  assertApprox(analysis.leg_imbalance_pct, 5.0, 0.1, "Leg imbalance ~5.0%");
  assertApprox(analysis.leg_imbalance_kg, 0.48, 0.01, "Leg imbalance 0.48 kg");
  assert(legAlert.rule_text.toLowerCase().includes("chân phải"), "Leg alert rule says train right leg first");
  assert(legAlert.suggested_exercises.includes("Bulgarian Split Squat"), "Leg alert suggests Bulgarian Split Squat");
  assert(legAlert.suggested_exercises.includes("Single Leg RDL (Kettlebell)"), "Leg alert suggests Single Leg RDL (Kettlebell)");
  assert(legAlert.suggested_exercises.includes("Single Leg Pogos"), "Leg alert suggests Single Leg Pogos");

  // Alert 2: Trunk Fat (51.5% >= 50%, Visceral Fat 4 < 10)
  const trunkAlert = analysis.alerts.find((a) => a.type === "trunk_fat");
  assert(Boolean(trunkAlert), "PRD 6.1 Trunk fat alert triggered");
  assertApprox(analysis.trunk_fat_ratio * 100, 51.6, 0.2, "Trunk fat ratio ~51.5%");
  assertEqual(trunkAlert.note_badge, "Mỡ dưới da an toàn", "Trunk fat note says visceral safe (< 10)");
  assert(trunkAlert.suggested_exercises.includes("Hanging Leg Raise"), "Trunk alert suggests Hanging Leg Raise");
  assert(trunkAlert.suggested_exercises.includes("L-Sit"), "Trunk alert suggests L-Sit");

  // Alert 3: Arm Imbalance (1.15% < 3%) — NOT triggered
  const armAlert = analysis.alerts.find((a) => a.type === "arm_imbalance");
  assert(!armAlert, "PRD 6.1 Arm imbalance alert NOT triggered (1.15% < 3%)");
  assertApprox(analysis.arm_imbalance_pct, 1.15, 0.05, "Arm imbalance ~1.15%");

  // Alert 4: Low SMM Ratio — 35.3 / 74.2 = 47.6% >= 42% — NOT triggered
  assert(!analysis.alerts.find((a) => a.type === "low_smm"), "Low SMM alert NOT triggered for 47.6%");

  // Regular Gym Day Macro Target
  const target = N.calculateNutritionTarget(profile, "cutting", { inbodyBmr: scan.metrics.bmr_kcal });
  assertEqual(target.bmr_method, "inbody", "BMR priority 1 uses InBody");
  assertEqual(target.bmr_kcal, 1696, "BMR matches InBody 1696 kcal");
  assertEqual(target.daily_calorie_target, 2150, "PRD 6.1 Regular gym day = 2150 kcal");
  assertEqual(target.protein_g, 155, "PRD 6.1 Protein = 155g");
  assertEqual(target.carbs_g, 248, "PRD 6.1 Carbs = 248g");
  assertEqual(target.fat_g, 60, "PRD 6.1 Fat = 60g");

  // Sunday Long Run Dynamic Sync (+200 kcal -> 100% Carbs)
  const sundaySync = N.evaluateWorkoutSync([{ name: "Sunday Long Run", focus: "Cardio", focusAreas: ["Cardio"] }]);
  assertEqual(sundaySync.extra_kcal, 200, "Long Run adds +200 kcal");
  assertEqual(sundaySync.extra_carbs_g, 50, "Long Run adds +50g Carbs");
  const sundayTarget = N.applyDynamicMacroSync(target, sundaySync);
  assertEqual(sundayTarget.daily_calorie_target, 2350, "PRD 6.1 Sunday Long Run = 2350 kcal");
  assertEqual(sundayTarget.protein_g, 155, "Sunday Protein stays 155g");
  assertEqual(sundayTarget.carbs_g, 298, "PRD 6.1 Sunday Carbs = 298g");
  assertEqual(sundayTarget.fat_g, 60, "Sunday Fat stays 60g");

  // Rest Day optional reduce
  const restSync = N.evaluateWorkoutSync([], { reduceOnRest: true });
  assertEqual(restSync.extra_kcal, -100, "Rest day optional -100 kcal");
  assertEqual(restSync.extra_carbs_g, -25, "Rest day optional -25g Carbs");

  // -------------------------------------------------------------------------
  // 2. BMR Priority Chain
  // -------------------------------------------------------------------------
  const bmrKatch = N.calculateBMR({ weight_kg: 74.2, height_cm: 171, age: 34, gender: "male", body_fat_pct: 17.2 });
  assertEqual(bmrKatch.method, "katch_mcardle", "BMR priority 2 uses Katch-McArdle when PBF exists");
  assertApprox(bmrKatch.bmr, 1697, 5, "Katch-McArdle BMR ~1697 kcal");

  const bmrMifflinM = N.calculateBMR({ weight_kg: 74.2, height_cm: 171, age: 34, gender: "male", body_fat_pct: null });
  assertEqual(bmrMifflinM.method, "mifflin_st_jeor", "BMR priority 3 uses Mifflin-St Jeor");
  assertEqual(bmrMifflinM.bmr, 1646, "Mifflin-St Jeor male calculation");

  const bmrMifflinF = N.calculateBMR({ weight_kg: 60, height_cm: 165, age: 28, gender: "female" });
  assertEqual(bmrMifflinF.bmr, 1330, "Mifflin-St Jeor female calculation");

  // -------------------------------------------------------------------------
  // 3. InBody Goal Recommendation Matrix
  // -------------------------------------------------------------------------
  assertEqual(I.recommendGoalFromInBody({ fat_control_kg: -2.0, muscle_control_kg: 0.0 }), "cutting", "Goal: cutting");
  assertEqual(I.recommendGoalFromInBody({ fat_control_kg: -1.0, muscle_control_kg: 1.5 }), "recomp", "Goal: recomp");
  assertEqual(I.recommendGoalFromInBody({ fat_control_kg: 0.0, muscle_control_kg: 2.0 }), "lean_bulk", "Goal: lean_bulk");
  assertEqual(I.recommendGoalFromInBody({ fat_control_kg: 0.0, muscle_control_kg: 0.0 }), "maintenance", "Goal: maintenance");

  // Extra rule checks: arm imbalance & low SMM trigger
  const imbalancedArmScan = {
    weight_kg: 70,
    smm_kg: 27, // 38.6% < 42%
    body_fat_mass_kg: 14,
    visceral_fat_level: 11,
    segmental_lean: { left_arm: 3.1, right_arm: 3.4, left_leg: 8.5, right_leg: 8.5 },
    segmental_fat: { trunk: 7.5 },
  };
  const armAnalysis = I.analyzeInBodyScan(imbalancedArmScan, { gender: "male" });
  assert(Boolean(armAnalysis.alerts.find((a) => a.type === "arm_imbalance")), "Arm imbalance triggers when >= 3%");
  assert(Boolean(armAnalysis.alerts.find((a) => a.type === "low_smm")), "Low SMM triggers when < 42% male");
  const vfHigh = armAnalysis.alerts.find((a) => a.type === "trunk_fat");
  assert(Boolean(vfHigh && vfHigh.severity === "high"), "Trunk fat severity high when visceral >= 10");

  // -------------------------------------------------------------------------
  // 4. PRD §6.2 — Seed Foods, Carbon Footprint & Smart Swap
  // -------------------------------------------------------------------------
  assert(F.SEED_FOODS.length >= 25, `Seed foods has ${F.SEED_FOODS.length} items (>= 25)`);
  const beef = F.SEED_FOODS.find((x) => x.id === "food-beef-lean");
  const chicken = F.SEED_FOODS.find((x) => x.id === "food-chicken-breast-raw");
  assert(Boolean(beef && chicken), "Beef and chicken breast exist in seed data");

  const beefItem = N.calculateFoodItem(beef, 200);
  assertEqual(beefItem.kcal, 500, "200g beef = 500 kcal");
  assertEqual(beefItem.p, 52, "200g beef = 52g protein");
  assertEqual(beefItem.co2e, 12, "200g beef = 12.0 kg CO2e");
  assertEqual(N.getEcoStatus(beefItem.co2e).status, "red", "12.0 kg CO2e is RED");
  assertEqual(N.getEcoStatus(2.5).status, "green", "2.5 kg CO2e is GREEN");
  assertEqual(N.getEcoStatus(4.2).status, "yellow", "4.2 kg CO2e is YELLOW");
  assertEqual(N.getEcoStatus(5.6).status, "red", "5.6 kg CO2e is RED");

  const swaps = N.findSmartSwaps(beef, 200, F.SEED_FOODS, 3);
  assert(swaps.length >= 1, "Smart Swap finds alternatives for beef");
  const topSwap = swaps[0];
  assertEqual(topSwap.food.id, "food-chicken-breast-raw", "Top Smart Swap for beef is chicken breast");
  assertEqual(topSwap.weight_g, 230, "PRD 6.2 Smart Swap recommends 230g chicken breast");
  assertApprox(topSwap.item.p, 51.8, 0.2, "PRD 6.2 Swapped protein ~51.7g (±5%)");
  assertApprox(topSwap.item.co2e, 2.25, 0.02, "PRD 6.2 Swapped CO2e = 2.25 kg");
  assertApprox(topSwap.saved_co2e, 9.75, 0.02, "PRD 6.2 CO2e saved = 9.75 kg");

  // No swap for low-emission food
  assertEqual(N.findSmartSwaps(chicken, 200, F.SEED_FOODS).length, 0, "No Smart Swap triggered for chicken breast");

  // Vietnamese accent-insensitive search (including prepared VN dishes)
  const foundBeef = N.searchFoods(F.SEED_FOODS, "thit bo");
  assert(foundBeef.some((x) => x.id === "food-beef-lean"), "Accent-insensitive search finds Thịt bò nạc");
  const foundPho = N.searchFoods(F.SEED_FOODS, "pho bo");
  assert(foundPho.some((x) => x.id === "vn-pho-bo"), "Accent-insensitive search finds Phở bò tái nạm");
  assert(F.SEED_FOODS.length >= 50, `Expanded Vietnamese seed foods has ${F.SEED_FOODS.length} items (>= 50)`);

  // Extended Segmental, Visceral, Upper/Lower & Delta alerts
  assert(Array.isArray(trunkAlert.suggested_exercise_ids) && trunkAlert.suggested_exercise_ids.includes("parallel-bar-l-sit-hold"), "Suggested exercises map to real Fit Me IDs");
  assert(Boolean(armAnalysis.alerts.find((a) => a.type === "visceral_fat")), "Standalone visceral fat alert triggers when >= 10");

  const segUnderScan = {
    weight_kg: 70,
    smm_kg: 32,
    body_fat_mass_kg: 12,
    segmental_lean: { left_arm: 2.5, right_arm: 2.5, left_leg: 9.0, right_leg: 9.0 },
    segmental_lean_pct: { left_arm: 88, right_arm: 89, trunk: 98, left_leg: 101, right_leg: 100 },
  };
  const segUnderRes = I.analyzeInBodyScan(segUnderScan, { gender: "male" });
  assert(Boolean(segUnderRes.alerts.find((a) => a.type === "segmental_under")), "Segmental <90% weakness alert triggers");
  assert(Boolean(segUnderRes.alerts.find((a) => a.type === "upper_lower_balance")), "Upper vs Lower balance alert triggers when arm/leg < 0.30");

  const deltaLoss = I.analyzeInBodyScan({ weight_kg: 72, smm_kg: 34.0, body_fat_mass_kg: 12 }, { gender: "male" }, { weight_kg: 74, smm_kg: 35.0, body_fat_mass_kg: 12.5 });
  assert(Boolean(deltaLoss.alerts.find((a) => a.type === "delta_smm_loss")), "Delta SMM loss alert triggers when <= -0.5 kg");

  // Daily totals
  const log = N.createEmptyDailyLog("2026-12-27");
  log.meals.lunch.push(beefItem);
  const totals = N.calculateDailyTotals(log.meals);
  assertEqual(totals.calories, 500, "Daily totals kcal");
  assertEqual(totals.co2e_kg, 12, "Daily totals co2e");
  assertEqual(totals.eco_status, "red", "Daily totals eco_status");
  assert(totals.motorbike_km > 0, "Daily totals computes motorbike km equivalent");

  print(`\nFit Me Nutrition & InBody Unit Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    throw new Error(`${failed} unit test(s) failed`);
  }
})();
