// Hors ligne : réseau d'abord, copie gardée sinon. Les gros fichiers qui ne changent pas viennent de la copie.
const CACHE = 'monvoyage-2';
const FICHIERS = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/192.png', 'vendor/three.js', 'vendor/chiffre.js', 'vendor/exifr.js', 'vendor/sofia-sans-latin.woff2', 'vendor/sofia-sans-latin-ext.woff2', 'vendor/sofia-sans-extra-condensed-latin.woff2', 'vendor/sofia-sans-extra-condensed-latin-ext.woff2',
  'data/teinte-2k.jpg', 'data/monde-50.json', 'data/pays.json', 'data/reperes.json', 'data/drapeaux.webp', 'data/miniatures.webp', 'data/styles.webp', 'data/nuit.jpg',
  ...['affichages', 'ajouter', 'app', 'budget', 'calque', 'carte', 'carte-atelier', 'coffre', 'compte', 'cote', 'decor', 'dom', 'donnees', 'entree', 'explorer', 'film', 'geo', 'globe', 'identite', 'lieu', 'modele', 'modeles', 'musique', 'passeport', 'photos', 'preparer', 'quartier', 'satellite', 'sauvegarde', 'services', 'souvenirs', 'survol', 'terrain', 'traces', 'tuiles', 'valise', 'villes', 'villes-atelier', 'voyage'].map((f) => `js/${f}.js`)];
// Chargés juste après, sans retarder l'installation : la carte fine, toutes les villes, la grande image de la Terre.
const ENSUITE = ['data/villes.txt', 'data/monde-10.json', 'data/teinte.jpg', 'vendor/mp4-muxer.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('monvoyage') && k !== CACHE) await caches.delete(k); await self.clients.claim(); const c = await caches.open(CACHE); for (const f of ENSUITE) if (!(await c.match(f))) await c.add(f).catch(() => {}); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), garde = await c.match(e.request, { ignoreSearch: true }); if (garde && /\/data\/|\/vendor\//.test(u.pathname)) return garde;
    try { const r = await fetch(e.request); if (r.ok && r.status === 200) c.put(e.request, r.clone()); return r; } catch { return garde || (e.request.mode === 'navigate' && (await c.match('./'))) || Response.error(); }
  })());
});
