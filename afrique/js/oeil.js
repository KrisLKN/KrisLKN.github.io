// L'œil qui regarde le globe, les gestes, et les noms posés dessus.
import * as G from './globe.js';
import { $, body, borne, calme, el, feuille, lerp } from './outils.js';
// Ce que l'écran en cours veut faire quand on touche ou quand on bouge le globe
export const crochets = { toucher() {}, bouge() {} };
/* ---------- L'œil ---------- */
export const oeil = { lat: 3, lon: 18, alt: 30000, inclinaison: 0, azimut: 0 }, but = { lat: 3, lon: 18, alt: 15000, inclinaison: 0, azimut: 0 }; export let libre = false; let tourne = 0; const place = { x: 0, y: 0 };
// large : combien de kilomètres doivent tenir dans la partie visible
export function visible() { const large = innerWidth >= 860 || (innerWidth >= 640 && innerHeight <= 520), e = body.dataset.ecran, r = feuille.hidden ? null : feuille.getBoundingClientRect(); if (e === 'accueil') return large ? { x: 480 / innerWidth, y: 0, w: innerWidth - 480, h: innerHeight } : { x: 0, y: .30, w: innerWidth, h: innerHeight * .60 }; if (!r) return { x: 0, y: 0, w: innerWidth, h: innerHeight }; return large ? { x: r.right / innerWidth, y: 0, w: innerWidth - r.right, h: innerHeight } : { x: 0, y: (innerHeight - r.top - 50) / innerHeight, w: innerWidth, h: r.top - 50 }; }
export function viser(lat, lon, large, inclinaison = 0) { const v = visible(), th = Math.tan(G.camera.fov * G.rad / 2), k = Math.min(v.h / innerHeight, v.w / innerWidth * G.camera.aspect) * th; Object.assign(but, { lat, lon, alt: borne(large / 2 / k, 700, 60000), inclinaison, azimut: 0 }); libre = false; vue = [lat, lon, large, inclinaison]; }
export let vue = [3, 18, 9800, 0]; export const reviser = () => viser(...vue);
export function bougerOeil(dt) {
  const v = visible(), k = calme ? 1 : 1 - Math.exp(-dt * 3.2); place.x = lerp(place.x, v.x / 2, calme ? 1 : 1 - Math.exp(-dt * 6)); place.y = lerp(place.y, v.y / 2, calme ? 1 : 1 - Math.exp(-dt * 6)); G.cadre.x = place.x; G.cadre.y = place.y;
  if (!libre) { let d = but.lon - oeil.lon; d -= Math.round(d / 360) * 360; const loin = Math.abs(d) + Math.abs(but.lat - oeil.lat); oeil.lat = lerp(oeil.lat, but.lat, k); oeil.lon += d * k; const haut = Math.max(but.alt, Math.min(22000, but.alt * (1 + loin / 60))); oeil.alt = Math.exp(lerp(Math.log(oeil.alt), Math.log(haut), k)); oeil.inclinaison = lerp(oeil.inclinaison, but.inclinaison, k); oeil.azimut = lerp(oeil.azimut, 0, k); }
  if (body.dataset.ecran === 'accueil' && !calme) { tourne += dt; oeil.lon = lerp(oeil.lon, 18 + Math.sin(tourne * .16) * 13, .02); } G.regarder(oeil);
}
/* Les gestes : un doigt tourne, deux doigts approchent, un appui choisit */
export const doigts = new Map(); let ecart = 0, chemin = 0; const elan = { x: 0, y: 0 };
G.toile.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); try { G.toile.setPointerCapture(e.pointerId); } catch {} if (doigts.size === 1) chemin = 0; elan.x = elan.y = 0; ecart = 0; });
G.toile.addEventListener('pointermove', (e) => { const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; chemin += Math.abs(dx) + Math.abs(dy); if (chemin < 7) return; doigts.set(e.pointerId, [e.clientX, e.clientY]); libre = true; crochets.bouge(); if (doigts.size === 1) { tourner(dx, dy); elan.x = dx; elan.y = dy; } else { const [a, b] = [...doigts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) oeil.alt = borne(oeil.alt * ecart / n, 700, 60000); ecart = n; oeil.inclinaison = borne(oeil.inclinaison - dy * .08, 0, 60); } });
export const tourner = (dx, dy) => { const k = Math.min(.35, oeil.alt / G.RAYON * .058); oeil.lon -= dx * k / Math.max(.3, Math.cos(oeil.lat * G.rad)); oeil.lat = borne(oeil.lat + dy * k, -80, 80); };
export const lacher = (e) => { if (doigts.delete(e.pointerId) && chemin < 7 && e.type === 'pointerup') crochets.toucher(e.clientX, e.clientY); ecart = 0; }; G.toile.addEventListener('pointerup', lacher); G.toile.addEventListener('pointercancel', lacher);
G.toile.addEventListener('wheel', (e) => { e.preventDefault(); libre = true; oeil.alt = borne(oeil.alt * Math.exp(e.deltaY * .0012), 700, 60000); }, { passive: false });

/* ---------- Les noms sur le globe ---------- */
export const noms = $('#noms'), poses = new Map(); let affiche = [];
export function nommer(l) { affiche = l; const cles = new Set(l.map((x) => x.cle)); for (const [k, e] of poses) if (!cles.has(k)) { e.remove(); poses.delete(k); } for (const x of l) { let e = poses.get(x.cle); if (!e) { e = el('span', { style: 'opacity:0' }); noms.append(e); poses.set(x.cle, e); } e.className = x.classe || ''; e.textContent = x.texte; e.style.color = x.couleur || ''; e._w = e._h = 0; } }
export function placerNoms() { const v = visible(), haut = 54, large = v.x > 0, gauche = large ? innerWidth * v.x + 6 : 6, bas = large ? innerHeight - 6 : innerHeight * (1 - v.y) - 58 + 50, pris = []; for (const x of affiche) { const e = poses.get(x.cle); if (!e) continue; if (!e._w) { e._w = e.offsetWidth; e._h = e.offsetHeight; } let [px, py, devant] = G.ecran(x.fixe ? G.vers(x.lat, x.lon, 1.012) : G.placer(x.lat, x.lon, 1.02)); if (x.classe === 'lien') { px = borne(px, gauche + e._w / 2, innerWidth - e._w / 2 - 6); py = borne(py - 16, haut + e._h / 2, bas - e._h / 2); devant = true; } const ici = [px - e._w / 2 - 2, py - e._h / 2 - 1, px + e._w / 2 + 2, py + e._h / 2 + 1], ok = devant && ici[0] >= gauche - 2 && ici[2] <= innerWidth - 2 && ici[1] >= haut - 2 && ici[3] <= bas + 2 && !pris.some((q) => q[0] < ici[2] && q[2] > ici[0] && q[1] < ici[3] && q[3] > ici[1]); e.style.opacity = ok ? 1 : 0; if (ok) { pris.push(ici); } e.style.transform = `translate(${(px - e._w / 2).toFixed(1)}px,${(py - e._h / 2).toFixed(1)}px)`; } }

