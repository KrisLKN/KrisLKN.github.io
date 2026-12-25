// Hors ligne : réseau d'abord, copie gardée sinon. La détection de posture (12 Mo) n'est gardée qu'après une première utilisation.
const CACHE = 'gabarit';
const FICHIERS = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/192.png', 'vendor/three.js', 'vendor/chiffre.js', 'vendor/archivo.woff2', 'vendor/mp4-muxer.js', 'data/corps.json', 'data/corps.bin', 'data/aliments.json',
  ...['aliments', 'app', 'aujourdhui', 'bilan', 'calculs', 'camera', 'cardio', 'coffre', 'compte', 'compteur', 'corps', 'courriel', 'decor', 'dom', 'donnees', 'entree', 'exercices', 'film', 'identite', 'moteur', 'mouvements', 'muscles', 'photos', 'programmes', 'repas', 'scene', 'seances', 'suivi'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), lourd = /\/vendor\/(pose|zxing)\/|\/vignettes\/|corps\.bin$/.test(u.pathname), garde = await c.match(e.request, { ignoreSearch: true });
    if (lourd && garde) return garde;
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; } catch { return garde || (e.request.mode === 'navigate' && (await c.match('./'))) || Response.error(); }
  })());
});
