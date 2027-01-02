// Unit Tests for Fit Me Structured Strava Strength Training Sync (JSON v1.0)
// Run with: /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc \
//   js/exercises-data.js js/strava-exercise-map.js js/strava-sync.js tests/strava_structured_sync.test.js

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

  const root = typeof window !== "undefined" ? window : globalThis;
  // js/exercises-data.js assigns to window.EXERCISES_DATA; shim window before loading if needed
  const exercises = root.EXERCISES_DATA || [];
  const M = root.FitStravaExerciseMap;
  const S = root.FitStravaSync;

  assert(Boolean(M), "FitStravaExerciseMap loaded");
  assert(Boolean(S), "FitStravaSync loaded");
  assert(exercises.length === 322, `Expected 322 curated exercises, got ${exercises.length}`);

  // -------------------------------------------------------------------------
  // 1. Complete & 100%-valid Strava Enum Coverage across all 322 exercises
  // -------------------------------------------------------------------------
  assertEqual(M.STRAVA_SUPPORTED_ENUMS.size, 656, "Official Strava enum set size should be 656");

  const exById = {};
  exercises.forEach((e) => {
    exById[e.id] = e;
  });

  let mappedCount = 0;
  let unsupportedCount = 0;
  let missingCount = 0;
  let invalidEnumCount = 0;

  exercises.forEach((e) => {
    const inMap = Object.prototype.hasOwnProperty.call(M.FITME_TO_STRAVA_MAP, e.id);
    const inUnsup = Object.prototype.hasOwnProperty.call(M.UNSUPPORTED_EXERCISES, e.id);
    assert(!(inMap && inUnsup), `Exercise ${e.id} must not be in both mapped and unsupported`);
    if (inMap) {
      mappedCount += 1;
      const stravaEnum = M.FITME_TO_STRAVA_MAP[e.id];
      if (!M.isValidStravaEnum(stravaEnum)) {
        invalidEnumCount += 1;
        print(`INVALID ENUM: ${e.id} -> ${stravaEnum}`);
      }
      assert(M.resolveExerciseType(e) !== null, `Mapped exercise ${e.id} resolves non-null`);
    } else if (inUnsup) {
      unsupportedCount += 1;
      assertEqual(M.resolveExerciseType(e), null, `Unsupported exercise ${e.id} resolves to null`);
    } else {
      missingCount += 1;
      print(`MISSING FROM MAP: ${e.id}`);
    }
  });

  assertEqual(missingCount, 0, "Zero curated exercises missing from Strava map");
  assertEqual(invalidEnumCount, 0, "Zero invalid Strava enum strings");
  assertEqual(mappedCount, 299, "299 curated exercises mapped to official Strava enums");
  assertEqual(unsupportedCount, 23, "23 curated exercises marked unsupported by Strava API");

  // -------------------------------------------------------------------------
  // 2. Weight-Aware Variants & Custom User Exercises
  // -------------------------------------------------------------------------
  assertEqual(M.resolveExerciseType("chin-up", { weight: 0 }), "CLOSE_GRIP_CHIN_UP", "BW chin-up");
  assertEqual(M.resolveExerciseType("chin-up", { weight: 15 }), "WEIGHTED_CHIN_UP", "Weighted chin-up");
  assertEqual(M.resolveExerciseType("chin-up", { weight: -20 }), "ASSISTED_CHIN_UP", "Assisted chin-up");
  assertEqual(M.resolveExerciseType("chest-dip", { weight: 0 }), "CHEST_DIP", "BW chest dip");
  assertEqual(M.resolveExerciseType("chest-dip", { weight: 20 }), "WEIGHTED_CHEST_DIP", "Weighted chest dip");
  assertEqual(M.resolveExerciseType("chest-dip", { weight: -15 }), "ASSISTED_CHEST_DIP", "Assisted chest dip");
  assertEqual(M.resolveExerciseType("pull-up", { weight: 0 }), "PULL_UP_GENERIC", "BW pull-up");
  assertEqual(M.resolveExerciseType("pull-up", { weight: -15 }), "MACHINE_ASSISTED_PULL_UP", "Assisted pull-up");

  // Ensure cable tricep kickback is NOT wrongly mapped to glute CABLE_KICKBACK
  assertEqual(M.resolveExerciseType("cable-tricep-kickback"), "TRICEPS_EXTENSION_GENERIC", "Cable tricep kickback avoids glute CABLE_KICKBACK");
  assertEqual(M.resolveExerciseType("cable-glute-kickback"), "CABLE_KICKBACK", "Cable glute kickback maps to CABLE_KICKBACK");
  assertEqual(M.resolveExerciseType("reverse-nordic-curl"), null, "Reverse Nordic Curl not falsely mapped to hamstring NORDIC_CURL");

  // Synonym mappings & Custom user exercises + aliases
  assertEqual(M.resolveExerciseType("scapular-push-up"), "SERRATUS_SHRUG", "Scapular push-up maps to Strava SERRATUS_SHRUG");
  assertEqual(M.resolveExerciseType("scapular-pull-up"), "SCAPULAR_RETRACTION", "Scapular pull-up maps to Strava SCAPULAR_RETRACTION");
  assertEqual(M.resolveExerciseType("single-leg-pogo-hops"), "POGO_JUMPS", "Single-leg pogo hops maps to POGO_JUMPS");
  assertEqual(M.resolveExerciseType("split-squat-iso-hold"), "STATIC_LUNGE", "Split-squat iso hold maps to STATIC_LUNGE");
  assertEqual(M.resolveExerciseType({ id: "cust-1", name: "Pendulum Squat" }), "PENDULUM_SQUAT", "Custom exercise matching Strava enum");
  assertEqual(M.resolveExerciseType({ id: "cust-2", name: "Dragon Flag" }), "DRAGON_FLAG", "Custom Dragon Flag matching Strava enum");
  assertEqual(M.resolveExerciseType({ id: "cust-4", name: "OHP" }), "OVERHEAD_BARBELL_PRESS", "Custom alias OHP resolves to OVERHEAD_BARBELL_PRESS");
  assertEqual(M.resolveExerciseType({ id: "cust-5", name: "Air Bike" }), "ASSAULT_BIKE", "Custom alias Air Bike resolves to ASSAULT_BIKE");
  assertEqual(M.resolveExerciseType({ id: "cust-3", name: "Planche Lean" }), null, "Custom exercise absent from Strava returns null");

  const ctx = {
    getState: () => ({ settings: { unit: "kg" } }),
    getExerciseById: (id) => exById[id] || null,
  };

  // -------------------------------------------------------------------------
  // 3. Structured Gym Workout -> Strava JSON v1.0
  // -------------------------------------------------------------------------
  const gymWorkout = {
    id: "wo_gym_01",
    sessionName: "Chest Power",
    date: "2027-01-02T10:00:00.000Z",
    durationSec: 2700,
    totalSets: 5,
    totalVolume: 3200,
    entries: [
      {
        exerciseId: "barbell-bench-press",
        sets: [
          { weight: 40, reps: 10, completed: true, tag: "W" }, // warmup -> excluded
          { weight: 60, reps: 8, completed: true },
          { weight: 65, reps: 8, completed: true },
          { weight: 70, reps: 6, completed: false }, // incomplete -> excluded
        ],
      },
      {
        exerciseId: "incline-dumbbell-bench-press",
        sets: [
          { weight: 22.5, reps: 10, completed: true },
          { weight: 22.5, reps: 10, completed: true },
          { weight: 25, reps: 8, completed: true },
        ],
      },
    ],
  };

  const gymUpload = S.buildStravaStrengthUpload(gymWorkout, ctx);
  assertEqual(gymUpload.eligible, true, "Gym workout eligible for structured JSON upload");
  assertEqual(gymUpload.sportType, "WeightTraining", "Gym workout sportType is WeightTraining");
  assertEqual(gymUpload.externalId, "fitme_wo_gym_01.json", "External ID uses workout id");
  assertEqual(gymUpload.jsonDoc.version, "1.0", "Strava JSON version is 1.0");
  assertEqual(gymUpload.jsonDoc.elapsed_time, 2700, "Elapsed time matches workout durationSec");
  assert(gymUpload.jsonDoc.active_time > 0 && gymUpload.jsonDoc.active_time <= 2700, "Active time valid");
  assertEqual(gymUpload.jsonDoc.start_time, "2027-01-02T09:15:00.000Z", "Start time = end - durationSec");
  assertEqual(Number.isInteger(gymUpload.jsonDoc.utc_offset), true, "utc_offset is integer seconds");
  assertEqual(gymUpload.jsonDoc.sets.length, 5, "Excludes warmup and incomplete sets");
  assertEqual(gymUpload.jsonDoc.sets[0].exercise_type, "BARBELL_BENCH_PRESS", "Set 0 exercise_type");
  assertEqual(gymUpload.jsonDoc.sets[0].repetitions, 8, "Set 0 reps");
  assertEqual(gymUpload.jsonDoc.sets[0].weight, 60, "Set 0 weight kg");
  assertEqual(gymUpload.jsonDoc.sets[2].exercise_type, "INCLINE_DUMBBELL_BENCH_PRESS", "Set 2 exercise_type");
  assertEqual(gymUpload.jsonDoc.sets[2].weight, 22.5, "Set 2 decimal weight kg preserved");
  assertEqual(gymUpload.unmappedExercises.length, 0, "Zero unmapped exercises in standard gym session");
  assert(gymUpload.description.indexOf("🎯 Muscles:") !== -1, "Description includes muscles worked");
  assert(gymUpload.description.indexOf("not in Strava") === -1, "No unsupported section when all exercises map");

  // Verify monotonic set start_time inside activity window
  const winStart = new Date(gymUpload.jsonDoc.start_time).getTime();
  const winEnd = winStart + gymUpload.jsonDoc.elapsed_time * 1000;
  let prevTs = winStart - 1;
  gymUpload.jsonDoc.sets.forEach((st, idx) => {
    const ts = new Date(st.start_time).getTime();
    assert(ts >= winStart && ts < winEnd, `Set ${idx} start_time inside activity window`);
    assert(ts >= prevTs, `Set ${idx} start_time monotonic`);
    prevTs = ts;
  });

  // -------------------------------------------------------------------------
  // 4. Calisthenics + Timed + Unsupported Exercise Mix
  // -------------------------------------------------------------------------
  const calisWorkout = {
    id: "wo_calis_01",
    sessionName: "Calisthenics Skill & Core",
    date: "2027-01-02T11:00:00.000Z",
    durationSec: 1800,
    totalSets: 4,
    totalVolume: 0,
    entries: [
      {
        exerciseId: "pull-up",
        sets: [
          { weight: 0, reps: 10, completed: true },
          { weight: 10, reps: 6, completed: true },
        ],
      },
      {
        exerciseId: "forearm-plank",
        sets: [{ weight: 0, durationSec: 60, completed: true }],
      },
      {
        exerciseId: "parallel-bar-l-sit-hold",
        sets: [{ weight: 0, durationSec: 25, completed: true }],
      },
    ],
  };

  const calisUpload = S.buildStravaStrengthUpload(calisWorkout, ctx);
  assertEqual(calisUpload.eligible, true, "Calisthenics workout eligible for structured JSON upload");
  assertEqual(calisUpload.sportType, "Workout", "Pure calisthenics maps to Workout");
  assertEqual(calisUpload.jsonDoc.sets.length, 3, "3 supported sets included in JSON");
  assertEqual(calisUpload.jsonDoc.sets[0].exercise_type, "PULL_UP_GENERIC", "BW pull-up enum");
  assertEqual(calisUpload.jsonDoc.sets[0].weight, undefined, "BW pull-up omits weight field");
  assertEqual(calisUpload.jsonDoc.sets[1].weight, 10, "Weighted pull-up includes +10 kg weight");
  assertEqual(calisUpload.jsonDoc.sets[2].exercise_type, "PLANK_HOLD", "Forearm plank enum");
  assertEqual(calisUpload.jsonDoc.sets[2].duration, 60, "Forearm plank duration in seconds");
  assertEqual(calisUpload.jsonDoc.sets[2].repetitions, undefined, "Timed plank omits repetitions");
  assertEqual(calisUpload.unmappedExercises.length, 1, "1 unsupported exercise captured");
  assertEqual(calisUpload.unmappedExercises[0].id, "parallel-bar-l-sit-hold", "L-Sit Hold captured as unmapped");
  assert(calisUpload.description.indexOf("Parallel Bar L-Sit Hold") !== -1, "Unsupported exercise preserved in description");

  // -------------------------------------------------------------------------
  // 5. Strength-Dominant Hybrid Workout with Short Treadmill Run
  // -------------------------------------------------------------------------
  const hybridWorkout = {
    id: "wo_hybrid_01",
    sessionName: "Legs + Finisher",
    date: "2027-01-02T12:00:00.000Z",
    durationSec: 3000,
    totalSets: 4,
    totalVolume: 2400,
    entries: [
      {
        exerciseId: "barbell-back-squat",
        sets: [
          { weight: 80, reps: 8, completed: true },
          { weight: 80, reps: 8, completed: true },
          { weight: 80, reps: 8, completed: true },
        ],
      },
      {
        exerciseId: "treadmill-jogging",
        sets: [{ durationSec: 360, speedKph: 10, distanceKm: 1.0, completed: true }],
      },
    ],
  };

  const hybridUpload = S.buildStravaStrengthUpload(hybridWorkout, ctx);
  assertEqual(hybridUpload.eligible, true, "Strength-dominant hybrid eligible for structured JSON upload");
  assertEqual(hybridUpload.sportType, "WeightTraining", "Strength-dominant hybrid is WeightTraining");
  assertEqual(hybridUpload.jsonDoc.sets.length, 4, "Includes 3 squat sets + 1 RUNNING set");
  assertEqual(hybridUpload.jsonDoc.sets[3].exercise_type, "RUNNING", "Embedded treadmill jog maps to RUNNING");
  assertEqual(hybridUpload.jsonDoc.sets[3].duration, 360, "RUNNING set includes duration");
  assertEqual(hybridUpload.jsonDoc.sets[3].distance, 1000, "RUNNING set includes distance in meters");

  // -------------------------------------------------------------------------
  // 6. Pure Run & Pure Walk -> Keep /activities path (not eligible for strength JSON)
  // -------------------------------------------------------------------------
  const runWorkout = {
    id: "wo_run_01",
    sessionName: "Easy 5K",
    date: "2027-01-02T07:00:00.000Z",
    durationSec: 1800,
    totalSets: 1,
    totalVolume: 0,
    entries: [
      {
        exerciseId: "treadmill-jogging",
        sets: [{ durationSec: 1800, speedKph: 10, distanceKm: 5.0, completed: true }],
      },
    ],
  };
  const runUpload = S.buildStravaStrengthUpload(runWorkout, ctx);
  assertEqual(runUpload.eligible, false, "Pure Run uses /activities instead of strength JSON");
  assertEqual(runUpload.sportType, "Run", "Pure Run sportType");
  assertEqual(runUpload.fallbackPayload.distance, 5000, "Pure Run preserves distance in meters");
  assertEqual(runUpload.fallbackPayload.trainer, 1, "Treadmill Run sets trainer=1");

  const walkWorkout = {
    id: "wo_walk_01",
    sessionName: "Incline Walk",
    date: "2027-01-02T08:00:00.000Z",
    durationSec: 1200,
    totalSets: 1,
    totalVolume: 0,
    entries: [
      {
        exerciseId: "treadmill-incline-walk",
        sets: [{ durationSec: 1200, speedKph: 5, distanceKm: 1.67, completed: true }],
      },
    ],
  };
  const walkUpload = S.buildStravaStrengthUpload(walkWorkout, ctx);
  assertEqual(walkUpload.eligible, false, "Pure Walk uses /activities");
  assertEqual(walkUpload.sportType, "Walk", "Pure Walk sportType");
  assertEqual(walkUpload.fallbackPayload.trainer, 1, "Treadmill Walk sets trainer=1");

  // Standalone cardio machines without JSON exercise_type map to native Strava sport_type
  const ellipticalUpload = S.buildStravaStrengthUpload(
    {
      id: "wo_ellip_01",
      sessionName: "Elliptical Cardio",
      date: "2027-01-02T08:30:00.000Z",
      durationSec: 1500,
      entries: [{ exerciseId: "elliptical-cross-trainer", sets: [{ durationSec: 1500, completed: true }] }],
    },
    ctx
  );
  assertEqual(ellipticalUpload.eligible, false, "Pure Elliptical uses /activities");
  assertEqual(ellipticalUpload.sportType, "Elliptical", "Pure Elliptical sportType");
  assertEqual(ellipticalUpload.fallbackPayload.trainer, 1, "Pure Elliptical sets trainer=1");

  const bikeUpload = S.buildStravaStrengthUpload(
    {
      id: "wo_bike_01",
      sessionName: "Indoor Cycling",
      date: "2027-01-02T08:45:00.000Z",
      durationSec: 1800,
      entries: [{ exerciseId: "stationary-bike-cycling", sets: [{ durationSec: 1800, completed: true }] }],
    },
    ctx
  );
  assertEqual(bikeUpload.eligible, false, "Pure Stationary Bike uses /activities");
  assertEqual(bikeUpload.sportType, "VirtualRide", "Pure Stationary Bike sportType is VirtualRide");
  assertEqual(bikeUpload.fallbackPayload.trainer, 1, "Pure Stationary Bike sets trainer=1");

  // Cardio machines supported by Strava JSON (Stairmaster / Rowing / Jump Rope) -> structured JSON upload!
  const stairUpload = S.buildStravaStrengthUpload(
    {
      id: "wo_stair_01",
      sessionName: "Cardio Circuit",
      date: "2027-01-02T08:50:00.000Z",
      durationSec: 1200,
      entries: [
        { exerciseId: "stairmaster-climber", sets: [{ durationSec: 600, completed: true }] },
        { exerciseId: "rowing-machine-erg", sets: [{ durationSec: 600, completed: true }] },
      ],
    },
    ctx
  );
  assertEqual(stairUpload.eligible, true, "Stairmaster + Rowing Machine eligible for structured JSON upload");
  assertEqual(stairUpload.jsonDoc.sets[0].exercise_type, "STAIRMASTER", "Stairmaster maps to STAIRMASTER");
  assertEqual(stairUpload.jsonDoc.sets[1].exercise_type, "ROWING_MACHINE", "Rowing machine maps to ROWING_MACHINE");

  // -------------------------------------------------------------------------
  // 7. Workout with ONLY unsupported exercises -> safe fallback to /activities
  // -------------------------------------------------------------------------
  const onlyUnsupported = {
    id: "wo_unsup_01",
    sessionName: "Drills Only",
    date: "2027-01-02T09:00:00.000Z",
    durationSec: 600,
    totalSets: 2,
    totalVolume: 0,
    entries: [
      {
        exerciseId: "a-skips",
        sets: [{ durationSec: 45, completed: true }],
      },
      {
        exerciseId: "parallel-bar-l-sit-hold",
        sets: [{ durationSec: 30, completed: true }],
      },
    ],
  };
  const unsupUpload = S.buildStravaStrengthUpload(onlyUnsupported, ctx);
  assertEqual(unsupUpload.eligible, false, "Workout with 0 mappable sets falls back to /activities");
  assertEqual(unsupUpload.jsonDoc.sets.length, 0, "0 structured sets");
  assertEqual(unsupUpload.unmappedExercises.length, 2, "Both unsupported exercises reported");

  print(`\nStrava Structured Sync Unit Tests (sync): ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    throw new Error(`${failed} test(s) failed`);
  }

  // -------------------------------------------------------------------------
  // 8. Async Upload + Poll + Duplicate Recovery + Legacy Proxy Fallback
  // -------------------------------------------------------------------------
  const memStore = {};
  root.localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null),
    setItem: (k, v) => {
      memStore[k] = String(v);
    },
  };
  root.localStorage.setItem(
    "fit_me_strava_auth_v1",
    JSON.stringify({
      accessToken: "tok_test_123",
      refreshToken: "ref_test_123",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      autoSync: true,
      customClientId: "12345",
      customProxyUrl: "https://proxy.example.workers.dev",
    })
  );

  root.Blob = function MockBlob(parts, opts) {
    this.text = parts.join("");
    this.type = (opts && opts.type) || "";
  };
  root.FormData = function MockFormData() {
    this.fields = {};
    this.append = (k, v, name) => {
      this.fields[k] = name ? { value: v, filename: name } : v;
    };
  };
  if (typeof URLSearchParams === "undefined") {
    root.URLSearchParams = function MockURLSearchParams(init) {
      this._pairs = Object.entries(init || {});
      this.set = (k, v) => {
        const idx = this._pairs.findIndex((p) => p[0] === k);
        if (idx >= 0) this._pairs[idx] = [k, String(v)];
        else this._pairs.push([k, String(v)]);
      };
      this.toString = () => this._pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
    };
  }
  if (typeof setTimeout === "undefined") {
    root.setTimeout = (fn) => {
      fn();
      return 1;
    };
  }

  (async function runAsyncTests() {
    let fetchCalls = [];

    // Case A: POST /uploads -> 201 processing -> GET /uploads/999 -> ready with activity_id
    let pollCount = 0;
    root.fetch = async (url, init) => {
      fetchCalls.push({ url, method: init.method, body: init.body });
      if (url.endsWith("/uploads") && init.method === "POST") {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: 999, id_str: "999", error: null, status: "Your activity is still being processed.", activity_id: null }),
        };
      }
      if (url.endsWith("/uploads/999") && init.method === "GET") {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ id: 999, id_str: "999", error: null, status: "Your activity is still being processed.", activity_id: null }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ id: 999, id_str: "999", error: null, status: "Your activity is ready.", activity_id: 777888999 }),
        };
      }
      throw new Error("Unexpected fetch: " + url);
    };

    const woA = JSON.parse(JSON.stringify(gymWorkout));
    const resA = await S.syncWorkoutToStrava(woA, { ...ctx, save: () => {} }, { silent: true });
    assertEqual(resA.ok, true, "Async structured upload succeeds");
    assertEqual(resA.structured, true, "Result marked structured=true");
    assertEqual(resA.activityId, "777888999", "Polled activityId saved");
    assertEqual(resA.setCount, 5, "Polled setCount=5");
    assertEqual(woA.stravaActivityId, "777888999", "Workout mutated with stravaActivityId");
    assertEqual(woA.stravaStructured, true, "Workout mutated with stravaStructured=true");
    assertEqual(fetchCalls[0].body.fields.data_type, "json", "FormData sends data_type=json");
    assertEqual(fetchCalls[0].body.fields.sport_type, "WeightTraining", "FormData sends sport_type=WeightTraining");
    const uploadedDoc = JSON.parse(fetchCalls[0].body.fields.file.value.text);
    assertEqual(uploadedDoc.version, "1.0", "Uploaded JSON file has version 1.0");
    assertEqual(uploadedDoc.sets.length, 5, "Uploaded JSON file has 5 sets");

    // Case B: Older Cloudflare Worker returning 404 Unknown endpoint -> falls back to POST /activities
    fetchCalls = [];
    root.fetch = async (url, init) => {
      fetchCalls.push({ url, method: init.method });
      if (url.endsWith("/uploads") && init.method === "POST") {
        return { ok: false, status: 404, json: async () => ({ error: "Unknown endpoint" }) };
      }
      if (url.endsWith("/activities") && init.method === "POST") {
        return { ok: true, status: 201, json: async () => ({ id: 555666 }) };
      }
      throw new Error("Unexpected fetch: " + url);
    };

    const woB = JSON.parse(JSON.stringify(gymWorkout));
    const resB = await S.syncWorkoutToStrava(woB, { ...ctx, save: () => {} }, { silent: true });
    assertEqual(resB.ok, true, "Legacy proxy fallback succeeds");
    assertEqual(resB.structured, false, "Legacy proxy fallback sets structured=false");
    assertEqual(resB.proxyNeedsUpdate, true, "Legacy proxy fallback flags proxyNeedsUpdate=true");
    assertEqual(woB.stravaActivityId, "555666", "Fallback activityId saved");

    // Case C: Duplicate upload error recovers original activity_id cleanly
    root.fetch = async (url, init) => {
      if (url.endsWith("/uploads") && init.method === "POST") {
        return {
          ok: false,
          status: 400,
          json: async () => ({ id: 1001, error: "fitme_wo_gym_01.json duplicate of activity 123456789" }),
        };
      }
      throw new Error("Unexpected fetch: " + url);
    };
    const woC = JSON.parse(JSON.stringify(gymWorkout));
    const resC = await S.syncWorkoutToStrava(woC, { ...ctx, save: () => {} }, { silent: true });
    assertEqual(resC.ok, true, "Duplicate upload recovers cleanly");
    assertEqual(resC.activityId, "123456789", "Recovered duplicate activityId");

    // Enable activity:read_all scope for live Strava anti-duplicate verification tests
    root.localStorage.setItem(
      "fit_me_strava_auth_v1",
      JSON.stringify({
        accessToken: "tok_test_123",
        refreshToken: "ref_test_123",
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        grantedScope: "read,activity:read_all,activity:write",
        autoSync: true,
        customClientId: "12345",
        customProxyUrl: "https://proxy.example.workers.dev",
      })
    );

    // Case D: Old text-log workout still EXISTS on Strava -> forceResync BLOCKS upload (0 duplicates!)
    const woD = {
      ...JSON.parse(JSON.stringify(gymWorkout)),
      id: "wo_old_log_1",
      stravaActivityId: "111222",
      stravaUrl: "https://www.strava.com/activities/111222",
      stravaStructured: false,
    };
    assertEqual(S.canResyncStructured(woD, ctx), true, "Old text-log gym workout eligible for Re-sync");
    assertEqual(S.canResyncStructured({ ...woD, stravaStructured: true }, ctx), false, "Already structured workout does not show Re-sync");

    let postCountD = 0;
    root.fetch = async (url, init) => {
      if (init.method === "POST") postCountD += 1;
      if (url.endsWith("/activities/111222") && init.method === "GET") {
        return { ok: true, status: 200, json: async () => ({ id: 111222, name: "Chest Power" }) };
      }
      throw new Error("Unexpected fetch in Case D: " + url);
    };
    const resD = await S.syncWorkoutToStrava(woD, { ...ctx, save: () => {} }, { silent: true, manual: true, forceResync: true });
    assertEqual(resD.ok, false, "Re-sync blocked while old activity still exists on Strava");
    assertEqual(resD.mustDeleteOnStravaFirst, true, "Flags mustDeleteOnStravaFirst=true");
    assertEqual(postCountD, 0, "Zero POST upload requests sent when old activity still exists");

    // Case E: User deleted old activity on Strava (404) -> check clears stale ID & forceResync uploads structured JSON!
    const woE = {
      ...JSON.parse(JSON.stringify(gymWorkout)),
      id: "wo_old_log_2",
      stravaActivityId: "333444",
      stravaUrl: "https://www.strava.com/activities/333444",
      stravaStructured: false,
    };
    let uploadedExternalIdE = "";
    root.fetch = async (url, init) => {
      if (url.endsWith("/activities/333444") && init.method === "GET") {
        return { ok: false, status: 404, json: async () => ({ message: "Resource Not Found" }) };
      }
      if (url.indexOf("/activities?") !== -1 && init.method === "GET") {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (url.endsWith("/uploads") && init.method === "POST") {
        uploadedExternalIdE = init.body.fields.external_id;
        return { ok: true, status: 201, json: async () => ({ id: 888, id_str: "888", error: null, activity_id: 999888 }) };
      }
      throw new Error("Unexpected fetch in Case E: " + url);
    };
    const resE = await S.syncWorkoutToStrava(woE, { ...ctx, save: () => {} }, { silent: true, manual: true, forceResync: true });
    assertEqual(resE.ok, true, "Re-sync succeeds after old activity is deleted on Strava");
    assertEqual(resE.structured, true, "Re-synced activity marked structured=true");
    assertEqual(resE.activityId, "999888", "New activityId stored after Re-sync");
    assertEqual(woE.stravaActivityId, "999888", "Workout updated to new activityId");
    assert(uploadedExternalIdE.indexOf("_r") !== -1, "Re-sync uses fresh external_id");

    // Case F: Unsynced local workout already exists on Strava (±2m window) -> links instead of duplicating!
    const woF = {
      ...JSON.parse(JSON.stringify(gymWorkout)),
      id: "wo_dedup_window_1",
    };
    let postCountF = 0;
    root.fetch = async (url, init) => {
      if (init.method === "POST") postCountF += 1;
      if (url.indexOf("/activities?") !== -1 && init.method === "GET") {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 444555, start_date: "2027-01-02T09:15:10Z", elapsed_time: 2700 }],
        };
      }
      throw new Error("Unexpected fetch in Case F: " + url);
    };
    const resF = await S.syncWorkoutToStrava(woF, { ...ctx, save: () => {} }, { silent: true, manual: true });
    assertEqual(resF.ok, true, "Dedup window match returns ok=true");
    assertEqual(resF.linkedExisting, true, "Links existing Strava activity instead of creating duplicate");
    assertEqual(resF.activityId, "444555", "Linked existing activityId");
    assertEqual(postCountF, 0, "Zero POST uploads sent when matching activity already on Strava");

    print(`Strava Async Upload/Poll/Fallback Tests: ${passed} total passed, ${failed} failed.`);
    if (failed > 0) {
      throw new Error(`${failed} async test(s) failed`);
    }
  })();
})();
