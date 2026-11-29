// Service worker Reborn (généré par tools/build_mobile.py, ne pas modifier)
const VERSION = '6b3c07203672';
const CACHE = 'reborn-' + VERSION;
const ASSETS = [
  "./",
  "css/app.css",
  "data/ciqual.json",
  "icon-180.png",
  "icon-512.png",
  "icon.svg",
  "index.html",
  "js/backend-local.js",
  "js/backend-server.js",
  "js/barcode.js",
  "js/body.js",
  "js/bus.js",
  "js/charts.js",
  "js/config.js",
  "js/exercises.js",
  "js/exporter.js",
  "js/foods.js",
  "js/main.js",
  "js/mealtools.js",
  "js/multisport.js",
  "js/nutrition.js",
  "js/program.js",
  "js/running.js",
  "js/stats.js",
  "js/store.js",
  "js/ui.js",
  "js/util.js",
  "js/views/body.js",
  "js/views/calendar.js",
  "js/views/components.js",
  "js/views/dashboard.js",
  "js/views/day.js",
  "js/views/meal.js",
  "js/views/nutrition.js",
  "js/views/onboarding.js",
  "js/views/performance.js",
  "js/views/programsetup.js",
  "js/views/run.js",
  "js/views/settings.js",
  "js/views/stats.js",
  "js/views/tracking.js",
  "js/views/training.js",
  "js/views/workout.js",
  "manifest.webmanifest"
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('reborn-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then((c) => c.match('index.html')).then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((r) => r || fetch(req)),
  );
});
