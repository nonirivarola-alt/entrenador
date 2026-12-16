// Service worker: precarga toda la app para uso sin conexión.
// Al publicar una versión nueva, incrementá VERSION (los datos del usuario NO están en esta caché: viven en IndexedDB).
const VERSION = 'v1.0.0';
const CACHE = 'entrenador-' + VERSION;
const FILES = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png',
  './src/app.js', './src/util.js', './src/db.js', './src/store.js', './src/workoutService.js',
  './src/data/muscles.js', './src/data/exercises.js', './src/data/program.js', './src/data/activities.js',
  './src/engine/progression.js', './src/engine/volume.js', './src/engine/sessions.js', './src/engine/symptoms.js',
  './src/engine/energy.js', './src/engine/estimate.js', './src/engine/load.js', './src/engine/planner.js',
  './src/engine/cycles.js', './src/engine/reports.js', './src/engine/assistant.js', './src/engine/importers.js',
  './src/ui/components.js', './src/ui/charts.js',
  './src/ui/views/home.js', './src/ui/views/today.js', './src/ui/views/workout.js', './src/ui/views/routine.js',
  './src/ui/views/calendar.js', './src/ui/views/log.js', './src/ui/views/library.js', './src/ui/views/stats.js',
  './src/ui/views/body.js', './src/ui/views/back.js', './src/ui/views/energy.js', './src/ui/views/cycles.js',
  './src/ui/views/reports.js', './src/ui/views/assistant.js', './src/ui/views/settings.js', './src/ui/views/more.js',
  './src/ui/views/onboarding.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('entrenador-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Cache-first para archivos propios; nunca se cachean pedidos a otros orígenes (no hay ninguno).
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
