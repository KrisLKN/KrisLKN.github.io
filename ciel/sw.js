// Hors connexion : réseau d'abord pour le code, copie gardée sinon. Les données et les bibliothèques viennent de la copie. Changer le nom du cache à chaque mise à jour.
const CACHE = 'ciel-1';
const FICHIERS = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/192.png', 'vendor/three.js', 'vendor/astronomie.js', 'vendor/satellite.js', 'vendor/jost-latin.woff2', 'vendor/jost-latin-ext.woff2',
  ...['etoiles.bin', 'ciel.json', 'magnetisme.json', 'pays.json', 'figures.webp', 'voie-lactee.webp', 'lune.webp', 'astres.webp', 'espace.webp', 'terre-mini.webp'].map((f) => `data/${f}`),
  ...['affichages', 'affiche', 'app', 'astres', 'calque', 'capteurs', 'carnet', 'catalogue', 'cesoir', 'ciel', 'coquille', 'demarrage', 'dom', 'entree', 'espace', 'etat', 'evenements', 'evenements-atelier', 'fiche', 'jeu', 'lieu', 'magnetisme', 'maths', 'recherche', 'scene', 'station', 'vignettes', 'villes-atelier', 'voute'].map((f) => `js/${f}.js`)];
// Chargés juste après, sans retarder l'installation : étoiles faibles, villes, images des planètes.
const ENSUITE = ['etoiles-faibles.bin', 'villes.txt', 'mercure.webp', 'venus-sol.webp', 'terre.webp', 'mars.webp', 'jupiter.webp', 'saturne.webp', 'uranus.webp', 'neptune.webp', 'soleil.webp'].map((f) => `data/${f}`);
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('ciel-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); const c = await caches.open(CACHE); for (const f of ENSUITE) if (!(await c.match(f))) await c.add(f).catch(() => {}); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), garde = await c.match(e.request, { ignoreSearch: true }); if (garde && /\/data\/|\/vendor\//.test(u.pathname)) return garde;
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; } catch { return garde || (e.request.mode === 'navigate' && (await c.match('./'))) || Response.error(); }
  })());
});
