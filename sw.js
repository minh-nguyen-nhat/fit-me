// Offline Service Worker for Fit Me PWA (network-first with offline cache fallback)
const CACHE_NAME = "fit-me-v35";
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
  "./js/firebase-config.js",
  "./js/firebase-sync.js",
  "./js/audio.js",
  "./js/app.js",
  "./assets/poses/bench_press.jpg",
  "./assets/poses/incline_db_press.jpg",
  "./assets/poses/cable_chest_fly.jpg",
  "./assets/poses/chest_dip.jpg",
  "./assets/poses/push_up.jpg",
  "./assets/poses/pull_up.jpg",
  "./assets/poses/lat_pulldown.jpg",
  "./assets/poses/cable_face_pull.jpg",
  "./assets/poses/cat_cow_tspine.jpg",
  "./assets/poses/ek/ek_83_0.jpg",
  "./assets/poses/ek/ek_83_1.jpg",
  "./assets/poses/ek/ek_272_0.jpg",
  "./assets/poses/ek/ek_272_1.jpg",
  "./assets/poses/ek/ek_348_0.jpg",
  "./assets/poses/ek/ek_348_1.jpg",
  "./assets/poses/ek/ek_567_0.jpg",
  "./assets/poses/ek/ek_567_1.jpg",
  "./assets/poses/pogo_hop.jpg",
  "./assets/poses/seated_cable_row.jpg",
  "./assets/poses/overhead_press.jpg",
  "./assets/poses/arnold_press.jpg",
  "./assets/poses/reverse_pec_deck.jpg",
  "./assets/poses/pike_push_up.jpg",
  "./assets/poses/back_squat.jpg",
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
