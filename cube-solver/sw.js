// Hors ligne : le réseau d'abord (toujours la dernière version), la copie gardée sinon.
const CACHE = 'cube-solver';
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/192.png', 'vendor/onest.woff2', 'vendor/three.js', 'vendor/kociemba.js', 'vendor/mp4-muxer.js',
  ...['algorithms', 'app', 'backup', 'big-cubes', 'colors', 'cube-3d', 'cube-state', 'detect', 'lessons', 'methods', 'player', 'progress', 'puzzle-solvers', 'puzzles', 'reduction', 'scan', 'solve-core', 'solver', 'solver-worker', 'thumbs', 'timer', 'times'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) cache.put(e.request, fresh.clone());
      return fresh;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await cache.match('./'))) || Response.error();
    }
  })());
});
