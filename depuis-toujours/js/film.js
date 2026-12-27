// Le film : 13 chapitres, 99 plans. L'image ne dépend que de l'instant t.
import * as M from './moteur.js';
import { $, borne, lerp, doux, COURBES, etat, dit, nf, dateEcrite, dateCourte, retenir, memoire, lireJson } from './outils.js';
const { T, DECOR, U, camera, toile, vecteur, entre, bondEntre, trace, pointSur, avance, ecran } = M;

const v3 = new T.Vector3();
const DUREE_VOL = 1.9, DUREE_PASSAGE = 3.4;
export const F = await lireJson('film.json');
for (const [an, l] of Object.entries(F.teintes)) M.teintes.set(+an, l);

/* ---------- Le temps du film : une suite de morceaux, chacun calculé à partir de sa seule position ---------- */
export const plans = F.chapitres.flatMap((c, k) => c.plans.map((p, i) => ({ ...p, chapitre: k, rang: i, matiere: c.matiere })));
export const morceaux = []; export let total = 0;
plans.forEach((p, i) => {
  const avant = plans[i - 1];
  if (avant && avant.chapitre !== p.chapitre) { morceaux.push({ type: 'passage', debut: total, duree: DUREE_PASSAGE, avant, apres: p }); total += DUREE_PASSAGE; }
  else if (avant && p.raccord === 'vol') { morceaux.push({ type: 'vol', debut: total, duree: DUREE_VOL, avant, apres: p }); total += DUREE_VOL; }
  p.debut = total; morceaux.push({ type: 'plan', debut: total, duree: p.duree, plan: p }); total += p.duree;
});
F.chapitres.forEach((c, k) => { c.debut = morceaux.find((m) => (m.plan || m.apres).chapitre === k).debut; });
F.chapitres.forEach((c, k) => { c.fin = F.chapitres[k + 1]?.debut ?? total; });
export const morceauA = (t) => { let a = 0, b = morceaux.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (morceaux[m].debut <= t) a = m; else b = m - 1; } return morceaux[a]; };
const precharger = (i) => (plans[i] ? Promise.all([M.precharger(plans[i]), M.preparer(F.chapitres[plans[i].chapitre + 1]?.matiere)]) : Promise.resolve());

/* ---------- Ce que l'on voit à l'instant t ---------- */
export function calculer(t) {
  const m = morceauA(t), u = borne((t - m.debut) / m.duree, 0, 1), e = { m, u };
  if (m.type === 'plan') {
    const p = m.plan, pose = ['plongee', 'traversee', 'grue', 'recul', 'chute', 'envol'].includes(p.mouvement), c = pose ? (COURBES[p.courbe] || COURBES.douce)(borne(u / .74, 0, 1)) * .985 + u * .015 : (COURBES[p.courbe] || COURBES.douce)(u); e.p = p; e.oeil = entre(p.de, p.a, c, p.mouvement === 'traversee' ? bondEntre(p.de, p.a, .85) : 0); if (p.suivre) e.oeil.P = pointSur(trace(p)[0], avance(u)).P; e.annee = lerp(p.annee[0], p.annee[1], ['arret', 'orbite'].includes(p.mouvement) ? u : c);
    e.rel = p.relief; e.mRel = doux(.05, .95, u); e.et = p.etats || null; e.mEt = p.etats ? doux(.18, .72, u) : 0; e.etats = p.etats ? 1 : 0; e.gros = p.gros || []; e.glace = lerp(p.glace?.[0] ?? 0, p.glace?.[1] ?? 0, u); e.phase = p.phase == null ? 0 : p.phase + u; e.mat = p.matiere; e.espace = p.id === '12-5' ? doux(.16, .42, u) : 0; e.foyers = p.foyers ? p.foyers.map((f) => [...f.slice(0, 2), lerp(f[2], f[3], doux(.05, .9, u))]) : null;
  } else {
    const a = m.avant, b = m.apres, c = COURBES.douce(u); e.p = b; e.oeil = entre(a.a, b.de, c, bondEntre(a.a, b.de, m.type === 'passage' ? .5 : 1)); e.annee = u < .5 ? a.annee[1] : b.annee[0];
    e.rel = [a.relief[1], b.relief[0]]; e.mRel = a.relief[1] === b.relief[0] ? 0 : doux(.2, .8, u); const ea = a.etats?.[1], eb = b.etats?.[0]; e.et = ea || eb ? [ea || eb, eb || ea] : null; e.mEt = ea && eb && ea !== eb ? doux(.1, .9, u) : eb ? 1 : 0; e.etats = lerp(ea ? 1 : 0, eb ? 1 : 0, c);
    e.gros = [a.gros?.[1], b.gros?.[0]]; e.glace = lerp(a.glace?.[1] ?? 0, b.glace?.[0] ?? 0, c); e.phase = a.phase == null ? 0 : a.phase + 1 + (b.phase != null ? 0 : 0); e.mat = a.matiere; e.espace = a.id === '12-5' ? 1 - doux(.2, .8, u) : 0; e.foyers = (b.foyers && a.foyers ? a.foyers : null)?.map((f) => [f[0], f[1], f[3]]);
    if (m.type === 'passage') { e.vers = b.matiere; e.masque = doux(.12, .86, u); }
  }
  return e;
}

/* ---------- Texte, noms, frise des chapitres ---------- */
const noms = $('#lieux'), etiquettes = []; for (let i = 0; i < 3; i++) { const d = document.createElement('div'); d.className = 'lieu'; d.innerHTML = '<i></i><b></b>'; noms.append(d); etiquettes.push(d); }
let dernier = '';
function textes(e) {
  const pl = e.m.type === 'plan', p = e.p, l = etat.langue, d = DECOR[e.vers && e.masque > .5 ? e.vers : e.mat], ent = pl ? doux(.7, 1.2, e.u * p.duree) * (1 - doux(p.duree - .35, p.duree, e.u * p.duree)) : 0; document.body.classList.toggle('sombre', d.clair || (e.espace || 0) > .5); const mat = e.vers && e.masque > .5 ? e.vers : e.mat; if (document.body.dataset.matiere !== mat) document.body.dataset.matiere = mat;
  const cle = p.id + l + pl; if (cle !== dernier) { dernier = cle; $('#phrase').textContent = p.texte[l]; $('#compteur').hidden = !p.compteur; if (p.compteur) $('#compteur span').textContent = p.compteur.unite[l]; etiquettes.forEach((x, i) => { const q = pl && p.lieux?.[i]; x.hidden = !q; if (q) x.lastChild.textContent = q[l]; }); if (e.m.type === 'passage') { const c = F.chapitres[p.chapitre]; $('#numero').textContent = c.id.replace(/^0/, ''); $('#nom').textContent = c.titre[l]; } }
  $('#date').textContent = dateEcrite(e.annee); $('#phrase').style.opacity = ent; $('#phrase').style.transform = `translateY(${(1 - ent) * 8}px)`; if (p.compteur) { const g = doux(.10, .42, e.u); $('#compteur b').textContent = nf().format(+(p.compteur.valeur * g).toFixed(Math.abs(p.compteur.valeur) < 100 && p.compteur.valeur % 1 ? 1 : 0)); $('#compteur').style.opacity = ent; }
  const pa = e.m.type === 'passage' ? doux(.12, .34, e.u) * (1 - doux(.80, .98, e.u)) : 0; $('#titre').style.opacity = etat.libre ? 0 : pa; $('#legende').style.opacity = etat.libre ? 1 : e.m.type === 'passage' ? 1 - doux(.02, .2, e.u) * (1 - doux(.86, 1, e.u)) : 1;
  const W = toile.clientWidth, H = toile.clientHeight, bas = $('#legende').getBoundingClientRect().top - 10; const poses = []; etiquettes.forEach((x, i) => { const q = pl && p.lieux?.[i]; if (!q) return; const P = vecteur(q.ancien?.[0] ?? q.lat, q.ancien?.[1] ?? q.lon), vu = P.dot(camera.position) > 1.02 && U.uAlt.value < 90000; v3.copy(P).multiplyScalar(1.004).project(camera); const X = (v3.x + 1) / 2 * W, Y = (1 - v3.y) / 2 * H, lg = x.lastChild.offsetWidth + 14; let g = X > W - lg - 10, dy = 0; const gene = (h, w) => poses.some((o) => Math.abs(o[1] - (Y + w)) < 27 && (h ? X - lg : X) < o[0] + o[2] && (h ? X : X + lg) > o[0]); if (gene(g, 0)) { if (!gene(!g, 0) && X - lg > 6 && X + lg < W - 6) g = !g; else dy = poses.some((o) => o[1] > Y) ? -30 : 30; } poses.push([g ? X - lg : X, Y + dy, lg]); x.classList.toggle('gauche', g); x.lastChild.style.marginTop = dy + 'px'; x.style.transform = `translate(${X}px,${Y}px)`; x.style.opacity = vu && Y > 60 && Y < bas && X > 8 && X < W - 8 ? (etat.libre ? 1 : ent) : 0; });
}
const frise = $('#frise'); F.chapitres.forEach((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.style.flexGrow = c.fin - c.debut; b.innerHTML = '<i></i>'; b.dataset.k = k; frise.append(b); });
const barres = [...frise.children];
function majFrise() { barres.forEach((b, k) => { const c = F.chapitres[k]; b.firstChild.style.transform = `scaleX(${borne((etat.t - c.debut) / (c.fin - c.debut), 0, 1)})`; b.classList.toggle('ici', etat.t >= c.debut && etat.t < c.fin); b.title = c.titre[etat.langue]; b.setAttribute('aria-label', `${+c.id}. ${c.titre[etat.langue]}`); }); }


/* ---------- Lecture ---------- */
// L'écran reste allumé pendant le film, si le navigateur le permet
let veille = null;
async function veiller(v) { try { if (v && !veille && !document.hidden) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!v && veille) await veille.release(); } catch { veille = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) veiller(etat.joue); });
export function lire(v) { etat.joue = v; document.body.classList.toggle('joue', v); $('#lire').setAttribute('aria-label', dit(v ? ['Mettre en pause', 'Pause'] : ['Lire', 'Play'])); if (v && etat.t >= total - .05) etat.t = 0; veiller(v); }
export function aller(t) { etat.t = borne(t, 0, total - .01); etat.libre = etat.retour = null; document.body.classList.remove('libre'); }
export const chapitreIci = () => F.chapitres.findIndex((c) => etat.t < c.fin);
// Choix : on propose de reprendre à partir du troisième plan
export const reprise = plans.slice(2).find((p) => p.id === memoire.plan) || null;

let prevu = -1; M.pertes.push(() => { prevu = -1; });
export const planIci = () => { const m = morceauA(etat.t); return m.plan || m.apres; };
// Une image du film : on attend ce que le plan demande plutôt que de montrer une Terre vide
export function avancer(dt) {
  if (etat.retour) { etat.retour.u += dt / 1.1; if (etat.retour.u >= 1) { etat.libre = etat.retour = null; document.body.classList.remove('libre'); lire(true); } }
  const i = plans.indexOf(planIci()); if (i !== prevu) { prevu = i; precharger(i).then(() => precharger(i + 1)).then(() => precharger(i + 2)); M.menage(); if (etat.mode === 'film') retenir({ plan: plans[i].id }); }
  const manque = M.besoins(plans[i]).some((x) => !M.cache.get(x)?.tex && !x.startsWith('gros')); document.body.classList.toggle('attend', manque);
  if (etat.joue && !manque && !etat.libre) { etat.t = Math.min(total - .01, etat.t + dt * etat.vitesse); if (etat.t >= total - .02) { lire(false); retenir({ plan: null }); } }
  return montrer();
}
// L'état à dessiner, avec la main du spectateur s'il a touché la Terre
export function montrer() {
  const e = calculer(etat.t); if (etat.libre) { const l = etat.libre, r = etat.retour; e.oeil = r ? entre(l, { ...e.oeil, ...M.versLieu(e.oeil.P) }, doux(0, 1, r.u), 0) : { ...l, P: vecteur(l.lat, l.lon) }; }
  return e;
}
export function dessiner() { const e = montrer(); M.rendre(e); textes(e); majFrise(); return e; }
export { textes, majFrise, precharger };

/* ---------- Boutons ---------- */
export function prendre() { if (etat.libre && !etat.retour) return; const o = calculer(etat.t).oeil; etat.libre = { ...M.versLieu(o.P), altitude: o.altitude, inclinaison: o.inclinaison, azimut: o.azimut }; etat.retour = null; lire(false); document.body.classList.add('libre'); }
$('#lire').onclick = () => (etat.libre ? (etat.retour = { u: 0 }) : lire(!etat.joue)); $('#reprendre').onclick = () => { etat.retour = { u: 0 }; };
$('#avant').onclick = () => { const k = chapitreIci(), c = F.chapitres[k]; aller(etat.t - c.debut > 4 ? c.debut : F.chapitres[Math.max(0, k - 1)].debut); }; $('#apres').onclick = () => { const k = chapitreIci(); aller(F.chapitres[Math.min(F.chapitres.length - 1, k + 1)].debut); };
export const ecrireVitesse = () => { $('#vitesse').textContent = '× ' + etat.vitesse.toLocaleString(etat.langue === 'fr' ? 'fr-FR' : 'en-GB'); };
$('#vitesse').onclick = () => { etat.vitesse = etat.vitesse === 1 ? 1.5 : etat.vitesse === 1.5 ? 2 : 1; ecrireVitesse(); };
let tire = false; const surFrise = (e) => { const x = e.clientX; for (const b of barres) { const r = b.getBoundingClientRect(); if (x <= r.right || b === barres.at(-1)) { const c = F.chapitres[+b.dataset.k]; aller(lerp(c.debut, c.fin - .05, borne((x - r.left) / r.width, 0, 1))); return; } } };
frise.addEventListener('pointerdown', (e) => { tire = true; frise.setPointerCapture(e.pointerId); surFrise(e); }); frise.addEventListener('pointermove', (e) => tire && surFrise(e)); frise.addEventListener('pointerup', () => { tire = false; });
export function touche(e) { if (e.code === 'Space') { e.preventDefault(); $('#lire').click(); } else if (e.key === 'ArrowRight') { const p = plans.find((x) => x.debut > etat.t + .05); if (p) aller(p.debut); } else if (e.key === 'ArrowLeft') { const p = [...plans].reverse().find((x) => x.debut < etat.t - 1); aller(p ? p.debut : 0); } }
export const oublier = () => { dernier = ''; };
