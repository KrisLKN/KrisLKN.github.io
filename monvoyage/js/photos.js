// Photos : lecture de la date et de la position sur l'appareil, réduction, rangement par jour.
import { photosBrutes, mettrePhoto, oterPhoto, imagePhoto } from './coffre.js';
import { cle, jourDe, ecart } from './dom.js';
import { calendrier, finVoyage } from './modele.js';
import { distance } from './geo.js';

export const TAILLE = 1600, MINI = 220; // choix : côté le plus long des photos gardées, et des miniatures
let liste = null; const urls = new Map();
export async function photos() { if (!liste) { liste = await photosBrutes(); trier(); } return liste; }
const trier = () => liste.sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || String(a.id).localeCompare(String(b.id)));
export const oublier = () => { liste = null; for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); };
export const mini = (p) => { if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(p.blob)); return urls.get(p.id); };
export const grande = async (p) => imagePhoto(p.id);
const vers = (img, max, q) => { const w0 = img.width, h0 = img.height, k = Math.min(1, max / Math.max(w0, h0)), c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return new Promise((ok, ko) => c.toBlob((b) => (b ? ok({ blob: b, w: c.width, h: c.height }) : ko(new Error('image'))), 'image/jpeg', q)); };
async function decoder(f) { try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); return Object.assign(i, {}); } finally { setTimeout(() => URL.revokeObjectURL(u), 4000); } } }
// Étape et jour d'une photo : la position d'abord (moins de 120 km d'une étape), sinon la date de prise de vue.
export function situerPhoto(p, v) {
  if (!v || !v.etapes.length) return p; const jour = p.date?.slice(0, 10), c = calendrier(v), dans = v.debut && jour && jour >= v.debut && jour <= finVoyage(v), i = dans ? ecart(v.debut, jour) : null; let e = null;
  if (p.gps) { const t = v.etapes.map((x, k) => [distance([x.lon, x.lat], [p.lon, p.lat]), k]).sort((a, b) => a[0] - b[0])[0]; if (t[0] < 120) e = t[1]; }
  if (e === null && i !== null) { e = c.e.findIndex((x) => i >= x.a && i < x.d); if (e < 0) e = v.etapes.length - 1; }
  if (e === null) return p; const x = v.etapes[e]; Object.assign(p, { voyage: v.id, etape: x.id }); if (!p.gps) Object.assign(p, { lon: x.lon, lat: x.lat }); return p;
}
export async function ajouter(fichiers, v, avance = () => {}) {
  const { default: exifr } = await import('../vendor/exifr.js'); await photos(); let ok = 0, rate = 0, place = 0, double = 0, n = 0;
  for (const f of fichiers) {
    avance(++n, fichiers.length);
    try {
      const m = await exifr.parse(f, { tiff: true, ifd0: false, exif: ['DateTimeOriginal', 'CreateDate'], gps: true, reviveValues: false, translateValues: false }).catch(() => null), brut = m?.DateTimeOriginal || m?.CreateDate, d = typeof brut === 'string' && /^\d{4}[:-]\d\d[:-]\d\d/.test(brut) ? `${brut.slice(0, 10).replace(/:/g, '-')}T${brut.slice(11, 19) || '12:00:00'}` : null, gps = Number.isFinite(m?.latitude) && Number.isFinite(m?.longitude) && (Math.abs(m.latitude) > 1e-6 || Math.abs(m.longitude) > 1e-6);
      const signe = `${f.name}|${f.size}|${d || f.lastModified}`; if (liste.some((x) => x.signe === signe)) { double++; continue; }
      const img = await decoder(f), g = await vers(img, TAILLE, 0.84), t = await vers(img, MINI, 0.8); img.close?.();
      const p = situerPhoto({ id: cle(), signe, date: d || `${jourDe(new Date(f.lastModified || Date.now()))}T12:00:00`, sure: !!d, gps, lon: gps ? m.longitude : null, lat: gps ? m.latitude : null, w: g.w, h: g.h, voyage: v?.id || null, etape: null, texte: '', blob: t.blob }, v);
      if (p.lat !== null) place++; await mettrePhoto(p, g.blob); liste.push(p); ok++;
    } catch (e) { console.warn('photo', f.name, e); rate++; if (e?.name === 'QuotaExceededError') { trier(); throw e; } }
  }
  trier(); return { ok, rate, place, double };
}
export async function modifier(p, o) { Object.assign(p, o); trier(); await mettrePhoto(p); }
export async function retirer(p) { liste = liste.filter((x) => x !== p); const u = urls.get(p.id); if (u) { URL.revokeObjectURL(u); urls.delete(p.id); } await oterPhoto(p.id); }
export async function remettre(p, image) { await photos(); await mettrePhoto(p, image); liste.push(p); trier(); }
