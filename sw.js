// Offline Service Worker for Fit Me PWA (network-first with offline cache fallback)
const CACHE_NAME = "fit-me-v105";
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
  "./js/foods-seed.js",
  "./js/nutrition-engine.js",
  "./js/inbody-engine.js",
  "./js/drive-upload.js",
  "./js/gemini-config.js",
  "./js/gemini-vision.js",
  "./js/nutrition-ui.js",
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
  "./assets/poses/ek/ek_83_0.jpg",
  "./assets/poses/ek/ek_83_1.jpg",
  "./assets/poses/ek/ek_272_0.jpg",
  "./assets/poses/ek/ek_272_1.jpg",
  "./assets/poses/ek/ek_348_0.jpg",
  "./assets/poses/ek/ek_348_1.jpg",
  "./assets/poses/ek/ek_567_0.jpg",
  "./assets/poses/ek/ek_567_1.jpg",
  "./assets/poses/ek/ek_465_0.jpg",
  "./assets/poses/ek/ek_465_1.jpg",
  "./assets/poses/pogo_hop.jpg",
  "./assets/poses/seated_cable_row.jpg",
  "./assets/poses/overhead_press.jpg",
  "./assets/poses/arnold_press.jpg",
  "./assets/poses/reverse_pec_deck.jpg",
  "./assets/poses/pike_push_up.jpg",
  "./assets/poses/back_squat.jpg",
  "./assets/poses/barbell_rdl.jpg",
  "./assets/poses/conventional_barbell_deadlift.jpg",
  "./assets/poses/barbell_hip_thrust.jpg",
  "./assets/poses/standing_calf_raise.jpg",
  "./assets/poses/single_arm_db_row.jpg",
  "./assets/poses/forearm_plank.jpg",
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
