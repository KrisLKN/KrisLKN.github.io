// La Station spatiale internationale : sa trajectoire vient d'Internet, le reste est calculé ici.
import { twoline2satrec, propagate, gstime, eciToEcf, ecfToLookAngles } from '../vendor/satellite.js';
import { A, soleilA } from './astres.js';
import { RAD, DEG, horizon, fois, transp, norme, vent, hauteurMots, auVent } from './maths.js';
import { E, ici, temps } from './etat.js';
import { V, extras } from './ciel.js';
const SERVICES = [['https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE', (t) => t], ['https://tle.ivanstanojevic.me/api/tle/25544', (t) => { const j = JSON.parse(t); return `${j.name}\n${j.line1}\n${j.line2}`; }], ['https://api.wheretheiss.at/v1/satellites/25544/tles', (t) => { const j = JSON.parse(t); return `${j.header}\n${j.line1}\n${j.line2}`; }]], CLE = 'ciel:station', JOUR = 864e5;
export let orbite = null, epoque = 0; let enCours = null;
export function lireOrbite(texte) { const l = texte.split(/\r?\n/).map((x) => x.trim()), a = l.find((x) => /^1 25544/.test(x)), b = l.find((x) => /^2 25544/.test(x)); if (!a || !b) throw new Error('orbite illisible'); const r = twoline2satrec(a, b), an = +a.slice(18, 20) + 2000; epoque = Date.UTC(an, 0, 1) + (+a.slice(20, 32) - 1) * JOUR; return (orbite = r); }
// Garde la trajectoire douze heures. Au-delà, redemande ; sans réseau, garde l'ancienne jusqu'à dix jours (choix).
export function charger() {
  let g = null; try { g = JSON.parse(localStorage.getItem(CLE)); } catch {} if (g && Date.now() - g.t < 432e5) { try { return Promise.resolve(orbite || lireOrbite(g.x)); } catch {} }
  return (enCours ??= (async () => { if (E.reglages.enLigne) for (const [u, f] of SERVICES) try { const r = await fetch(u, { signal: AbortSignal.timeout?.(9000), referrerPolicy: 'no-referrer' }); if (!r.ok) continue; const x = f(await r.text()), o = lireOrbite(x); try { localStorage.setItem(CLE, JSON.stringify({ t: Date.now(), x })); } catch {} return o; } catch {} if (g && Date.now() - g.t < 10 * JOUR) return lireOrbite(g.x); throw new Error('station'); })().finally(() => { enCours = null; }));
}
// Direction vue d'un lieu, et présence dans la lumière du Soleil.
export function station(date, l) {
  if (!orbite || Math.abs(date - epoque) > 12 * JOUR) return null; const p = propagate(orbite, date)?.position; if (!p) return null; const g = ecfToLookAngles({ latitude: l.lat * RAD, longitude: l.lon * RAD, height: 0 }, eciToEcf(p, gstime(date))), s = A.RotateVector(A.Rotation_EQJ_EQD(date), A.GeoVector('Sun', date, true)), S = norme([s.x, s.y, s.z]), d = p.x * S[0] + p.y * S[1] + p.z * S[2], c = Math.hypot(p.x - S[0] * d, p.y - S[1] * d, p.z - S[2] * d);
  return { az: g.azimuth * DEG, alt: g.elevation * DEG, km: g.rangeSat, soleil: d > 0 || c > 6378.1, alti: Math.hypot(p.x, p.y, p.z) - 6371, p }; }
// Passages visibles : plus de 10° de haut, station au soleil, ciel sombre au sol.
export function passages(l, debut, jours = 5, max = 12) {
  const o = []; let q = null; const fin = debut + jours * JOUR; for (let t = debut; t < fin && o.length < max; t += 3e4) { const d = new Date(t), s = station(d, l); if (!s) break; if (s.alt < 10) { if (q) { if (q.vu) o.push(q); q = null; } if (s.alt < -25) t += 3e5; else if (s.alt < -8) t += 6e4; continue; } const visible = s.soleil && soleilA(d, l) < -6; if (!visible) { if (q?.vu) { o.push(q); q = null; } continue; } if (!q) q = { debut: t, azD: s.az, haut: s.alt, azH: s.az, t, vu: true }; q.fin = t; q.azF = s.az; if (s.alt > q.haut) { q.haut = s.alt; q.azH = s.az; q.t = t; } } return o.filter((x) => x.fin - x.debut >= 6e4);
}
const du = (v) => (/^[eo]/.test(v) ? `De l’${v}` : `Du ${v}`), le = (v) => (/^[eo]/.test(v) ? `l’${v}` : `le ${v}`);
export const phrasePassage = (p) => { const a = vent(p.azD), b = vent(p.azF), h = `jusqu’à ${Math.round(p.haut)}° de haut`; return a === b ? `${auVent(p.azD).replace(/^à/, 'À').replace(/^au/, 'Au')}, ${h}` : `${du(a)} vers ${le(b)}, ${h}`; };
/* Dans le ciel */
export const objet = { t: 'sat', k: 'iss', nom: 'Station spatiale', icone: 'station', get u() { const s = station(temps.date, ici()); return s ? fois(transp(V.M), horizon(s.az, s.alt)) : [0, 0, -1]; }, detail: () => { const s = station(temps.date, ici()); return !s ? 'Position inconnue' : s.alt < 0 ? 'Sous l’horizon en ce moment' : `${s.soleil ? 'Au soleil' : 'Dans l’ombre de la Terre'} · ${auVent(s.az)}, ${hauteurMots(s.alt)}`; } };
let pose = false; export async function suivre() { await charger(); if (pose) return; pose = true; extras.add(() => { if (!E.reglages.station) return null; const s = station(temps.date, ici()); if (!s || s.alt < 0) return null; return [{ h: () => horizon(s.az, s.alt), nom: 'Station spatiale', o: objet, coul: '#9ff0d0', dessin: (c, p) => { c.globalAlpha = s.soleil ? 1 : 0.5; c.fillStyle = '#eafff7'; c.strokeStyle = '#9ff0d0'; c.lineWidth = 1.6; c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); c.beginPath(); c.moveTo(p.x - 9, p.y); c.lineTo(p.x - 5, p.y); c.moveTo(p.x + 5, p.y); c.lineTo(p.x + 9, p.y); c.stroke(); c.globalAlpha = 1; } }]; }); }
