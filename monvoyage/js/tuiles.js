// Images satellite et relief, carreau par carreau (Web Mercator). Sert au globe de près et au survol.
import { etat } from './services.js';
import { borne } from './geo.js';

export const RT = 6378137, C = 2 * Math.PI * RT; // sphère de la projection Web Mercator, en mètres
export const versMerc = (lon, lat) => { const s = Math.sin((borne(lat, -85.05, 85.05) * Math.PI) / 180); return [0.5 + lon / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; }; // 0 à 1, y vers le sud
export const deMerc = (x, y) => [(x - 0.5) * 360, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
// Du plus détaillé au plus simple. Si une source ne répond pas, la suivante prend le relais.
const SOURCES = [
  { max: 14, url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`, credit: 'EOxCloudless (cloudless.eox.at) par EOX IT Services GmbH, contient des données Copernicus Sentinel 2020 modifiées' },
  { max: 14, url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, credit: 'EOxCloudless (cloudless.eox.at) par EOX IT Services GmbH, contient des données Copernicus Sentinel 2016 et 2017 modifiées' },
  { max: 8, url: (z, x, y) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`, credit: 'NASA Blue Marble, service GIBS' },
];
export const sat = { source: 0, rates: 0, bons: 0, get max() { return SOURCES[this.source]?.max ?? 0; }, get credit() { return SOURCES[this.source]?.credit || ''; }, get coupe() { return this.source >= SOURCES.length; } };
async function image(url, signal, options) { const r = await fetch(url, { signal, mode: 'cors', credentials: 'omit' }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return createImageBitmap(await r.blob(), options); }
// Une image satellite, ou null si elle manque. Trois échecs de suite sans aucune réussite font passer à la source suivante.
export async function tuileSat(z, x, y, signal) {
  if (!etat.actif || sat.coupe) return null; const n = 2 ** z, s = sat.source; x = ((x % n) + n) % n; if (y < 0 || y >= n || z > sat.max) return null;
  try { const i = await image(SOURCES[s].url(z, x, y), signal); if (i) sat.bons++; return i; } catch (e) { if (signal?.aborted) throw e; if (s === sat.source && navigator.onLine !== false && sat.bons === 0 && ++sat.rates >= 3) { sat.source++; sat.rates = 0; } if (s !== sat.source) return tuileSat(Math.min(z, sat.max), x >> Math.max(0, z - sat.max), y >> Math.max(0, z - sat.max), signal); return null; }
}
/* Relief : carreaux « terrarium », hauteur = rouge × 256 + vert + bleu / 256 − 32 768 mètres */
const hauteurs = new Map(); let toile = null; export const relief = { ok: 0, rate: 0 };
export function tuileRelief(z, x, y) {
  const n = 2 ** z; x = ((x % n) + n) % n; if (y < 0 || y >= n) return Promise.resolve(null); const k = `${z}/${x}/${y}`; if (hauteurs.has(k)) { const v = hauteurs.get(k); hauteurs.delete(k); hauteurs.set(k, v); return v; }
  const p = (async () => { if (!etat.actif) return null; const i = await image(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, undefined, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); if (!i) return null; toile ??= Object.assign(document.createElement('canvas'), { width: 256, height: 256 }); const g = (toile.g ??= toile.getContext('2d', { willReadFrequently: true })); g.drawImage(i, 0, 0, 256, 256); i.close(); const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536); for (let j = 0, o = 0; j < 65536; j++, o += 4) h[j] = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768; relief.ok++; return h; })();
  hauteurs.set(k, p); p.catch(() => { relief.rate++; hauteurs.delete(k); }); if (hauteurs.size > 90) hauteurs.delete(hauteurs.keys().next().value); return p;
}
// Hauteur à une position (0 à 1) dans un carreau, lissée entre quatre points.
export function lireHauteur(h, u, v) { const a = borne(u * 256 - 0.5, 0, 255), b = borne(v * 256 - 0.5, 0, 255), i = Math.min(254, Math.floor(a)), j = Math.min(254, Math.floor(b)), x = a - i, y = b - j, o = j * 256 + i; return (h[o] * (1 - x) + h[o + 1] * x) * (1 - y) + (h[o + 256] * (1 - x) + h[o + 257] * x) * y; }
export async function hauteurA(lon, lat, z = 11) { const [x, y] = versMerc(lon, lat), n = 2 ** z, h = await tuileRelief(z, Math.floor(x * n), Math.floor(y * n)); return h ? lireHauteur(h, (x * n) % 1, (y * n) % 1) : null; }
