// Offline Service Worker for Fit Me PWA (network-first with offline cache fallback)
const CACHE_NAME = "fit-me-v165";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./js/exercises-data.js",
  "./js/exercise-illustrations.js",
  "./js/body-map.js",
  "./js/default-data.js",
  "./js/storage.js",
  "./js/guides-i18n-vi.js",
  "./js/i18n.js",
  "./js/firebase-config.js",
  "./js/firebase-sync.js",
  "./js/strava-config.js",
  "./js/strava-exercise-map.js",
  "./js/strava-sync.js",
  "./js/foods-seed.js",
  "./js/nutrition-engine.js",
  "./js/inbody-engine.js",
  "./js/drive-upload.js",
  "./js/gemini-config.js",
  "./js/gemini-vision.js",
  "./js/nutrition-ui.js",
  "./js/health-hub.js",
  "./js/audio.js",
  "./js/app.js",
  "./assets/poses/bench_press.jpg",
  "./assets/poses/flat_db_bench_press.jpg",
  "./assets/poses/incline_db_press.jpg",
  "./assets/poses/cable_chest_fly.jpg",
  "./assets/poses/high_to_low_cable_fly.jpg",
  "./assets/poses/low_to_high_cable_fly.jpg",
  "./assets/poses/chest_dip.jpg",
  "./assets/poses/push_up.jpg",
  "./assets/poses/pull_up.jpg",
  "./assets/poses/dead_hang.jpg",
  "./assets/poses/lat_pulldown.jpg",
  "./assets/poses/cable_face_pull.jpg",
  "./assets/poses/barbell_upright_row.jpg",
  "./assets/poses/barbell_shrug.jpg",
  "./assets/poses/cable_rope_pushdown.jpg",
  "./assets/poses/cable_lateral_raise.jpg",
  "./assets/poses/bulgarian_split_squat_db.jpg",
  "./assets/poses/single_leg_kb_rdl.jpg",
  "./assets/poses/seated_hip_adduction.jpg",
  "./assets/poses/seated_calf_raise.jpg",
  "./assets/poses/straight_arm_cable_pulldown.jpg",
  "./assets/poses/bent_over_db_rear_delt_fly.jpg",
  "./assets/poses/chest_supported_rear_delt_fly.jpg",
  "./assets/poses/incline_db_curl.jpg",
  "./assets/poses/dumbbell_preacher_curl.jpg",
  "./assets/poses/hanging_leg_raise.jpg",
  "./assets/poses/cable_kneeling_crunch.jpg",
  "./assets/poses/cable_rope_hammer_curl.jpg",
  "./assets/poses/rope_cable_pullover.jpg",
  "./assets/poses/tibialis_wall_raise.jpg",
  "./assets/poses/cat_cow_tspine.jpg",
  "./assets/poses/pogo_hop.jpg",
  "./assets/poses/seated_cable_row.jpg",
  "./assets/poses/overhead_press.jpg",
  "./assets/poses/arnold_press.jpg",
  "./assets/poses/reverse_pec_deck.jpg",
  "./assets/poses/pike_push_up.jpg",
  "./assets/poses/back_squat.jpg",
  "./assets/poses/barbell_rdl.jpg",
  "./assets/poses/conventional_barbell_deadlift.jpg",
  "./assets/poses/incline_barbell_bench_press.jpg",
  "./assets/poses/chest_supported_dumbbell_row.jpg",
  "./assets/poses/flat_dumbbell_chest_fly.jpg",
  "./assets/poses/two_arm_bent_over_dumbbell_row.jpg",
  "./assets/poses/standing_dumbbell_shoulder_press.jpg",
  "./assets/poses/standing_dumbbell_curl.jpg",
  "./assets/poses/dumbbell_shrug.jpg",
  "./assets/poses/dumbbell_front_raise.jpg",
  "./assets/poses/a_skips.jpg",
  "./assets/poses/b_skips.jpg",
  "./assets/poses/high_knees_drill.jpg",
  "./assets/poses/treadmill_incline_walk.jpg",
  "./assets/poses/tempo_run.jpg",
  "./assets/poses/hill_sprints.jpg",
  "./assets/poses/warmup_arm_circles.jpg",
  "./assets/poses/warmup_chest_openers.jpg",
  "./assets/poses/warmup_band_pull_aparts.jpg",
  "./assets/poses/warmup_leg_swings.jpg",
  "./assets/poses/warmup_worlds_greatest_stretch.jpg",
  "./assets/poses/warmup_tempo_squats.jpg",
  "./assets/poses/stretch_doorway_chest.jpg",
  "./assets/poses/stretch_kneeling_hip_flexor.jpg",
  "./assets/poses/stretch_standing_quad.jpg",
  "./assets/poses/stretch_figure_4_glute.jpg",
  "./assets/poses/stretch_childs_pose_overhead.jpg",
  "./assets/poses/stretch_cross_body_shoulder.jpg",
  "./assets/poses/stretch_cobra_seal.jpg",
  "./assets/poses/stretch_wall_calf.jpg",
  "./assets/poses/warmup_dead_bug.jpg",
  "./assets/poses/warmup_bird_dog.jpg",
  "./assets/poses/warmup_wall_angels.jpg",
  "./assets/poses/warmup_torso_rotations.jpg",
  "./assets/poses/easy_recovery_run.jpg",
  "./assets/poses/running_strides.jpg",
  "./assets/poses/diamond_push_up.jpg",
  "./assets/poses/wide_grip_push_up.jpg",
  "./assets/poses/sumo_deadlift.jpg",
  "./assets/poses/trap_bar_deadlift.jpg",
  "./assets/poses/t_bar_row.jpg",
  "./assets/poses/leg_press_machine.jpg",
  "./assets/poses/machine_chest_press.jpg",
  "./assets/poses/pec_deck_fly.jpg",
  "./assets/poses/seated_leg_curl_machine.jpg",
  "./assets/poses/ab_wheel_rollout.jpg",
  "./assets/poses/warmup_scapular_pushup.jpg",
  "./assets/poses/warmup_incline_pushup.jpg",
  "./assets/poses/warmup_scapular_pullup.jpg",
  "./assets/poses/warmup_band_ext_rotation.jpg",
  "./assets/poses/warmup_high_knees_march.jpg",
  "./assets/poses/warmup_good_mornings.jpg",
  "./assets/poses/warmup_glute_bridge.jpg",
  "./assets/poses/warmup_butt_kicks.jpg",
  "./assets/poses/stretch_behind_back_clasp.jpg",
  "./assets/poses/stretch_reverse_tabletop.jpg",
  "./assets/poses/stretch_overhead_tricep_lat.jpg",
  "./assets/poses/stretch_seated_spinal_twist.jpg",
  "./assets/poses/stretch_standing_hamstring.jpg",
  "./assets/poses/stretch_supine_twist.jpg",
  "./assets/poses/stretch_soleus_wall.jpg",
  "./assets/poses/stretch_wrist_flexor.jpg",
  "./assets/poses/treadmill_easy_walk.jpg",
  "./assets/poses/treadmill_jogging.jpg",
  "./assets/poses/treadmill_tempo_run.jpg",
  "./assets/poses/treadmill_sprint_intervals.jpg",
  "./assets/poses/chin_up.jpg",
  "./assets/poses/neutral_grip_pull_up.jpg",
  "./assets/poses/parallel_bar_tricep_dip.jpg",
  "./assets/poses/bench_dip.jpg",
  "./assets/poses/high_plank.jpg",
  "./assets/poses/side_plank.jpg",
  "./assets/poses/plank_shoulder_tap.jpg",
  "./assets/poses/superman_hold.jpg",
  "./assets/poses/warmup_wrist_mobility_rocks.jpg",
  "./assets/poses/warmup_ankle_rocks.jpg",
  "./assets/poses/stretch_doorway_bicep.jpg",
  "./assets/poses/stretch_lat_hang.jpg",
  "./assets/poses/warmup_scapular_shrugs.jpg",
  "./assets/poses/warmup_band_hammer_curls.jpg",
  "./assets/poses/warmup_overhead_tricep_flow.jpg",
  "./assets/poses/warmup_double_leg_pogo.jpg",
  "./assets/poses/barbell_hip_thrust.jpg",
  "./assets/poses/standing_calf_raise.jpg",
  "./assets/poses/single_arm_db_row.jpg",
  "./assets/poses/forearm_plank.jpg",
  "./assets/poses/wall_assisted_handstand_push_up.jpg",
  "./assets/poses/parallel_bar_l_sit_hold.jpg",
  "./assets/poses/overhead_cable_rope_extension.jpg",
  "./assets/poses/ankling_drill.jpg",
  "./assets/poses/dumbbell_hammer_curl.jpg",
  "./assets/poses/barbell_bent_over_row.jpg",
  "./assets/poses/dumbbell_lateral_raise.jpg",
  "./assets/poses/seated_dumbbell_shoulder_press.jpg",
  "./assets/poses/ez_bar_preacher_curl.jpg",
  "./assets/poses/lying_leg_raise.jpg",
  "./assets/poses/hanging_knee_raise.jpg",
  "./assets/poses/bicycle_crunch.jpg",
  "./assets/poses/mountain_climber.jpg",
  "./assets/poses/bar_muscle_up.jpg",
  "./assets/poses/pistol_squat.jpg",
  "./assets/poses/bodyweight_walking_lunge.jpg",
  "./assets/poses/jump_rope_cardio.jpg",
  "./assets/poses/burpee.jpg",
  "./assets/poses/jumping_jacks.jpg",
  "./assets/poses/russian_twist.jpg",
  "./assets/poses/knee_push_up.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});
