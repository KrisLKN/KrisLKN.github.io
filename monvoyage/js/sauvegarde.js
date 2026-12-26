// Sauvegarde : un fichier ZIP avec les données et les photos, écrit et relu sur l'appareil.
import { actif } from './coffre.js';
import { D, sauver, REGLAGES } from './donnees.js';
import { verifierVoyage } from './modele.js';
import * as P from './photos.js';
import { estJour } from './dom.js';

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = TABLE[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
// ZIP sans compression : les photos JPEG sont déjà compressées.
export function zip(fichiers) {
  const parts = [], central = [], t = new Date(), h = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), j = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate(); let pos = 0, tc = 0;
  for (const [nom, u] of fichiers) { const n = new TextEncoder().encode(nom), c = crc(u), e = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x04034b50, true); e.setUint16(4, 20, true); e.setUint16(6, 0x800, true); e.setUint16(10, h, true); e.setUint16(12, j, true); e.setUint32(14, c, true); e.setUint32(18, u.length, true); e.setUint32(22, u.length, true); e.setUint16(26, n.length, true); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(12, h, true); d.setUint16(14, j, true); d.setUint32(16, c, true); d.setUint32(20, u.length, true); d.setUint32(24, u.length, true); d.setUint16(28, n.length, true); d.setUint32(42, pos, true); parts.push(new Uint8Array(e.buffer), n, u); central.push(new Uint8Array(d.buffer), n); pos += 30 + n.length + u.length; tc += 46 + n.length; }
  const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true); f.setUint32(12, tc, true); f.setUint32(16, pos, true); return new Blob([...parts, ...central, new Uint8Array(f.buffer)], { type: 'application/zip' });
}
export async function dezip(blob) {
  const u = new Uint8Array(await blob.arrayBuffer()), v = new DataView(u.buffer); let f = u.length - 22; while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--; if (f < 0) throw new Error('zip'); const n = v.getUint16(f + 10, true), r = new Map(); let p = v.getUint32(f + 16, true);
  for (let i = 0; i < n; i++) { if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip'); const m = v.getUint16(p + 10, true), tc = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), o = v.getUint32(p + 42, true), nom = new TextDecoder().decode(u.subarray(p + 46, p + 46 + ln)), d = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), brut = u.subarray(d, d + tc); if (m === 0) r.set(nom, brut); else if (m === 8) r.set(nom, new Uint8Array(await new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())); p += 46 + ln + le + lc; }
  return r;
}
export async function sauvegarder(avecPhotos = true, avance = () => {}) {
  const l = avecPhotos ? await P.photos() : [], f = [], o = { site: 'monvoyage', version: 1, nom: actif()?.nom || '', date: new Date().toISOString(), donnees: structuredClone(D), photos: l.map(({ blob, ...m }) => m) }; delete o.donnees.recentes;
  f.push(['monvoyage.json', new TextEncoder().encode(JSON.stringify(o))]); let n = 0; for (const p of l) { const g = await P.grande(p); if (g) f.push([`photos/${p.id}.jpg`, new Uint8Array(await g.arrayBuffer())]); f.push([`miniatures/${p.id}.jpg`, new Uint8Array(await p.blob.arrayBuffer())]); avance(++n, l.length); }
  return zip(f);
}
// Relit un fichier sans rien écrire. Renvoie null si ce n'est pas une sauvegarde MonVoyage.
export async function lire(blob) { let z = null, o; try { const d = new Uint8Array(await blob.slice(0, 4).arrayBuffer()); if (d[0] === 0x50 && d[1] === 0x4b) { z = await dezip(blob); o = JSON.parse(new TextDecoder().decode(z.get('monvoyage.json'))); } else o = JSON.parse(await blob.text()); } catch { return null; } return o?.site === 'monvoyage' && o.donnees && typeof o.donnees === 'object' ? { o, z } : null; }
const lieuOk = (l) => l && typeof l.nom === 'string' && Number.isFinite(l.lat) && Number.isFinite(l.lon);
export async function restaurer({ o, z }, avance = () => {}) {
  const d = o.donnees, vs = (Array.isArray(d.voyages) ? d.voyages : []).map(verifierVoyage).filter(Boolean); for (const v of vs) { const i = D.voyages.findIndex((x) => x.id === v.id); if (i >= 0) D.voyages[i] = v; else D.voyages.push(v); }
  for (const l of Array.isArray(d.envies) ? d.envies : []) if (lieuOk(l) && !D.envies.some((x) => x.nom === l.nom && Math.abs(x.lat - l.lat) < 0.02)) D.envies.push(l); D.visites = [...new Set([...D.visites, ...(Array.isArray(d.visites) ? d.visites.filter((c) => /^[A-Z]{2}$/.test(c)) : [])])];
  const r = d.reglages || {}; for (const k in REGLAGES) if (k !== 'voir' && r[k] !== undefined && typeof r[k] === typeof REGLAGES[k]) D.reglages[k] = r[k]; if (lieuOk(r.maison)) D.reglages.maison = r.maison; if (!D.voyages.some((v) => v.id === D.reglages.voyage)) D.reglages.voyage = D.voyages[0]?.id || null; sauver('voyages', 'envies', 'visites', 'reglages');
  let n = 0, ajoutees = 0; const l = z && Array.isArray(o.photos) ? o.photos : [], deja = new Set((await P.photos()).map((p) => p.id)); for (const p of l) { avance(++n, l.length); const g = z.get(`photos/${p.id}.jpg`), m = z.get(`miniatures/${p.id}.jpg`); if (!g || !m || deja.has(p.id) || !estJour(String(p.date).slice(0, 10))) continue; await P.remettre({ id: String(p.id), signe: String(p.signe || p.id), date: String(p.date), sure: !!p.sure, gps: !!p.gps, lon: Number.isFinite(p.lon) ? p.lon : null, lat: Number.isFinite(p.lat) ? p.lat : null, w: +p.w || 0, h: +p.h || 0, voyage: p.voyage || null, etape: p.etape || null, texte: String(p.texte || '').slice(0, 140), blob: new Blob([m], { type: 'image/jpeg' }) }, new Blob([g], { type: 'image/jpeg' })); ajoutees++; }
  return { voyages: vs.length, photos: ajoutees };
}
