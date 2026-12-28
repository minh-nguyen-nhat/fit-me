// Pure Unit Tests for Fit Me Firestore Sharding & Compact State Payload (Point #2)
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc \
//   -e 'var window = globalThis; var localStorage = { getItem:()=>null, setItem:()=>{} };' \
//   js/firebase-sync.js tests/sharding.test.js

(function () {
  let passed = 0;
  let failed = 0;
  function assert(cond, msg) {
    if (cond) passed += 1;
    else {
      failed += 1;
      print("FAIL: " + msg);
    }
  }
  function assertEq(a, b, msg) {
    assert(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
  }

  const S = globalThis.FitFirebaseSync;
  assert(Boolean(S && S.buildCompactStatePayload && S.groupWorkoutsByMonth && S.workoutMonthKey), "Sharding helpers exported");
  assertEq(S.STATE_SCHEMA_VERSION, 2, "Schema version bumped to 2");

  // 1. workoutMonthKey extraction
  assertEq(S.workoutMonthKey("2026-12-28T08:00:00.000Z"), "2026-12", "ISO timestamp month key");
  assertEq(S.workoutMonthKey("2025-01-05"), "2025-01", "Date-only month key");

  // 2. groupWorkoutsByMonth groups and sorts newest-first
  const history = [];
  for (let i = 1; i <= 25; i++) {
    const day = String(i).padStart(2, "0");
    history.push({ id: `w-dec-${i}`, date: `2026-12-${day}T10:00:00.000Z`, sessionName: "Push" });
  }
  history.push({ id: "w-nov-1", date: "2026-11-15T10:00:00.000Z", sessionName: "Pull" });
  history.push({ id: "w-nov-2", date: "2026-11-28T10:00:00.000Z", sessionName: "Legs" });

  const grouped = S.groupWorkoutsByMonth(history);
  assertEq(Object.keys(grouped).length, 2, "Grouped into 2 months");
  assertEq(grouped["2026-12"].length, 25, "25 workouts in 2026-12");
  assertEq(grouped["2026-11"].length, 2, "2 workouts in 2026-11");
  assertEq(grouped["2026-12"][0].id, "w-dec-25", "Newest workout first in 2026-12");
  assertEq(grouped["2026-11"][0].id, "w-nov-2", "Newest workout first in 2026-11");

  // 3. buildCompactStatePayload strips dailyLogs & inbodyScans, caps workoutHistory to 20
  const bigState = {
    version: 1,
    settings: { unit: "kg", theme: "dark", language: "auto" },
    workoutHistory: history,
    inbodyScans: [{ id: "ib-1", scan_date: "2026-12-26" }],
    nutrition: {
      profile: { weight_kg: 74.2 },
      target: { goal: "cutting", daily_calorie_target: 2150 },
      reduceOnRest: false,
      customFoods: [{ id: "cf-1", name: "Test" }],
      dailyLogs: { "2026-12-27": { date: "2026-12-27", meals: {} } },
      latestInbodySummary: { scan_id: "ib-1" },
    },
  };

  const compact = S.buildCompactStatePayload(bigState);
  assert(compact.inbodyScans === undefined, "inbodyScans stripped from compact fitme/state");
  assert(compact.nutrition.dailyLogs === undefined, "nutrition.dailyLogs stripped from compact fitme/state");
  assert(compact.nutrition.profile.weight_kg === 74.2, "nutrition.profile preserved");
  assert(compact.nutrition.target.goal === "cutting", "nutrition.target preserved");
  assert(compact.nutrition.customFoods.length === 1, "nutrition.customFoods preserved");
  assert(compact.nutrition.latestInbodySummary.scan_id === "ib-1", "latestInbodySummary preserved");
  assertEq(compact.workoutHistory.length, 20, "workoutHistory capped at 20 recent workouts in compact state");
  assertEq(compact.workoutHistory[0].id, "w-dec-25", "Most recent workout kept");
  assertEq(compact.workoutHistory[19].id, "w-dec-6", "20th most recent workout kept");

  // Original local state must not be mutated!
  assertEq(bigState.workoutHistory.length, 27, "Original local workoutHistory untouched");
  assertEq(bigState.inbodyScans.length, 1, "Original local inbodyScans untouched");
  assert(Boolean(bigState.nutrition.dailyLogs["2026-12-27"]), "Original local dailyLogs untouched");

  print(`\nFit Me Sharding Unit Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`${failed} test(s) failed`);
})();
