// Garde sur l'appareil ce qui a déjà été vu : le site rouvre sans connexion.
// Les pages et le code : réseau d'abord. Les images, polices et données : copie gardée d'abord.
const V = 'depuis-toujours-3', LOURD = /\/(donnees|polices|vendor|images)\//;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(['./', './style.css', './vendor/three.js?v=3'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('depuis-toujours') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const garder = (r) => { if (r.ok && r.type === 'basic') { const k = r.clone(); caches.open(V).then((c) => c.put(e.request, k)).catch(() => {}); } return r; };
  e.respondWith(LOURD.test(u.pathname) ? caches.match(e.request).then((x) => x || fetch(e.request).then(garder)) : fetch(e.request).then(garder).catch(() => caches.match(e.request, { ignoreSearch: true }).then((x) => x || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
