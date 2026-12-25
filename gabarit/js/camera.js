// Caméra : compte les répétitions, mesure, corrige à la voix et rejoue le geste en 3D.
import * as T from '../vendor/three.js';
import { h, nombre, dire, bip, dateTexte } from './dom.js';
import { D, sauver } from './donnees.js';
import { PAR_ID } from './exercices.js';
import { MOUV, Compteur, texteConseil, reechantillonner } from './compteur.js';

let ctx, flux = null, modele = null, actif = false, C = null, cle = 'squat', video, trace, session = 0;
const LIENS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];

export function vueCamera(c) {
  ctx = c;
  ctx.corpsActuel();
  accueil();
}
export function fermerCamera() { document.querySelector('.app').classList.remove('filme'); session++; actif = false; flux?.getTracks().forEach((t) => t.stop()); flux = null; if (video) video.srcObject = null; ctx?.scene.arreter(); try { speechSynthesis.cancel(); } catch {} }
function charger() {
  return (modele ??= new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'vendor/pose/pose.js'; s.onerror = () => ko(new Error('modele'));
    s.onload = async () => { try { const p = new window.Pose({ locateFile: (f) => 'vendor/pose/' + f }); p.setOptions({ modelComplexity: 0, smoothLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 }); await p.initialize(); ok(p); } catch (e) { ko(e); } };
    document.head.append(s);
  }).catch((e) => { modele = null; throw e; }));
}
function montrerExo() { const e = PAR_ID[MOUV[cle].ex]; ctx.couleursExercice(e); ctx.scene.vitesse = 1; ctx.scene.exercice(e); }
function accueil() {
  montrerExo();
  const m = MOUV[cle], ref = D.refs[cle];
  ctx.afficher(h('h1', 'Caméra'), h('p.note', 'Pose ton téléphone, recule, et fais ton exercice. Le site compte, mesure et te parle. L’image reste sur ton appareil : rien n’est envoyé ni enregistré.'),
    h('label', 'Exercice', h('select', { onchange: (e) => { cle = e.target.value; accueil(); } }, Object.entries(MOUV).map(([k, x]) => { const o = h('option', { value: k }, x.nom); o.selected = k === cle; return o; }))),
    h('p', h('b', 'Placement : '), m.cadre), h('button.btn.fort', { onclick: lancer }, 'Ouvrir la caméra'),
    ref ? h('div.entre', h('p.note', `Référence enregistrée le ${dateTexte(ref.d)}.`), h('button.lien', { onclick: () => { delete D.refs[cle]; sauver('refs'); accueil(); } }, 'Effacer')) : h('p.note', 'Après une série, tu peux garder ta meilleure répétition comme référence : les suivantes lui seront comparées.'),
    h('p.note.petit', 'Les angles sont estimés à partir de l’image. Ils aident à repérer un changement, ils ne remplacent pas l’œil d’un coach.'));
}
async function lancer() {
  document.querySelector('.app').classList.add('filme');
  const moi = ++session, message = h('p', 'Ouverture de la caméra…'), compte = h('b', { hidden: true, 'aria-live': 'polite' }, '0'), conseil = h('h2', { role: 'status' }, ''), chiffre = h('p.note', '');
  video = h('video', { playsinline: true, muted: true }); video.muted = true; trace = h('canvas');
  const film = h('div.film', video, trace, message, compte), voix = h('button.btn', { onclick: () => { D.profil.voix = !D.profil.voix; sauver('profil'); voix.textContent = `Voix : ${D.profil.voix ? 'oui' : 'non'}`; } }, `Voix : ${D.profil.voix ? 'oui' : 'non'}`);
  let sens = 'user';
  ctx.afficher(film, h('div.entre', h('h1', MOUV[cle].nom), h('button.lien', { onclick: () => { fermerCamera(); accueil(); } }, 'Annuler')), conseil, chiffre, h('div.ligne', voix, h('button.btn', { onclick: () => { sens = sens === 'user' ? 'environment' : 'user'; ouvrir().catch(() => {}); } }, 'Changer de caméra')), h('button.btn.fort', { onclick: () => finir() }, 'Terminer la série'));
  const ouvrir = async () => { flux?.getTracks().forEach((t) => t.stop()); const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: sens, width: { ideal: 640 }, height: { ideal: 480 } } }); if (moi !== session) return f.getTracks().forEach((t) => t.stop()); flux = f; video.srcObject = f; film.classList.toggle('miroir', (f.getVideoTracks()[0].getSettings().facingMode || sens) === 'user'); await video.play().catch(() => {}); };
  try { await ouvrir(); } catch (e) { if (moi === session) message.textContent = e?.name === 'NotAllowedError' ? 'La caméra n’est pas autorisée. Autorise-la dans les réglages du navigateur, puis réessaie.' : 'Aucune caméra disponible sur cet appareil.'; return; }
  if (moi !== session) return;
  message.textContent = 'Chargement de la détection de posture (environ 12 Mo la première fois)…';
  let pose;
  try { pose = await charger(); } catch (e) { console.error(e); if (moi === session) message.textContent = 'La détection n’a pas pu se charger. Vérifie ta connexion ou essaie avec un navigateur à jour.'; return; }
  if (moi !== session) return;
  C = new Compteur(cle); actif = true;
  let dernier = 0, vu = false, muet = 0;
  const parle = (t) => { const n = performance.now(); if (D.profil.voix && n > muet) { dire(t); muet = n + 700; } };
  pose.onResults((r) => {
    if (moi !== session || !actif) return;
    dessiner(r.poseLandmarks);
    if (!r.poseWorldLandmarks) { if (vu) conseil.textContent = 'Je ne te vois plus : recule ou recentre-toi.'; return; }
    if (!vu) { vu = true; message.hidden = true; compte.hidden = false; conseil.textContent = 'Je te vois. À toi.'; parle('Je te vois. À toi.'); }
    const o = C.ajouter(r.poseWorldLandmarks, performance.now() / 1000);
    if (o.perdu) { conseil.textContent = `Place-toi pour que je voie mieux : ${MOUV[cle].cadre.toLowerCase()}`; return; }
    chiffre.textContent = `Angle, ${MOUV[cle].partie} : ${Math.round(o.angle)}°`;
    if (o.rep) { compte.textContent = C.reps.length; bip(o.conseil ? 520 : 1040, 90); }
    if (o.conseil) { conseil.textContent = texteConseil(o.conseil, cle); parle(texteConseil(o.conseil, cle)); } else if (o.rep) { conseil.textContent = `Amplitude ${Math.round(o.rep.ampli)}°, ${nombre(o.rep.aller)} s puis ${nombre(o.rep.retour)} s`; parle(String(C.reps.length)); }
  });
  ctx.scene.arreter();
  const boucle = async () => { if (moi !== session || !actif) return; if (video.readyState >= 2 && !document.hidden && video.currentTime !== dernier) { dernier = video.currentTime; try { await pose.send({ image: video }); } catch (e) { console.error(e); } } requestAnimationFrame(boucle); };
  boucle();
}
function dessiner(l) {
  const w = video.videoWidth, hh = video.videoHeight;
  if (!w) return;
  if (trace.width !== w) { trace.width = w; trace.height = hh; }
  const g = trace.getContext('2d');
  g.clearRect(0, 0, w, hh);
  if (!l) return;
  const ok = (i) => (l[i].visibility ?? 1) > 0.4;
  g.lineWidth = w / 90; g.lineCap = 'round'; g.strokeStyle = '#ffd21f';
  for (const [a, b] of LIENS) if (ok(a) && ok(b)) { g.beginPath(); g.moveTo(l[a].x * w, l[a].y * hh); g.lineTo(l[b].x * w, l[b].y * hh); g.stroke(); }
  g.fillStyle = '#14151a';
  for (const i of new Set(LIENS.flat())) if (ok(i)) { g.beginPath(); g.arc(l[i].x * w, l[i].y * hh, w / 110, 0, 7); g.fill(); }
}
function finir() {
  const reps = C?.reps || [];
  fermerCamera();
  if (!reps.length) { accueil(); return; }
  resultat(reps, 0);
}

/* Résultat et relecture 3D */
const V = (p) => new T.Vector3(p[0], -p[1], -p[2]);
// Points filmés -> pose du corps 3D
export function versPose(pts, corps, debout = !['pompes', 'traction', 'fente'].includes(cle)) {
  const P = (i) => V(pts[i]), base = (g, d, haut) => { const x = P(g).sub(P(d)).normalize(), y = haut.clone().addScaledVector(x, -haut.dot(x)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
  const hanches = P(23).add(P(24)).multiplyScalar(0.5), epaules = P(11).add(P(12)).multiplyScalar(0.5), haut = epaules.clone().sub(hanches).normalize(), dir = (a, b) => P(b).sub(P(a)).normalize();
  const jambe = (h1, g, c, t, o, m) => { const d = dir(t, o), r = { u: dir(h1, g), f: dir(g, c) }; if (pts[o][3] > 0.5 && pts[t][3] > 0.5) r.pied = [debout ? 0 : (-Math.asin(Math.max(-1, Math.min(1, d.y))) * 180) / Math.PI, (Math.atan2(d.x, d.z) * 180 * m) / Math.PI]; return r; };
  const sol = Math.min(...[27, 28, 31, 32, 15, 16].map((i) => P(i).y)), lj = P(23).distanceTo(P(25)) + P(25).distanceTo(P(27)), k = corps.D.jambe / (lj || 0.8);
  return { ancre: 'bassin', lieu: [0, Math.max(0.1, (hanches.y - sol) * k + 0.05), 0], qBassin: base(23, 24, haut), qThorax: base(11, 12, haut), tete: [0, 0, 0], bras: { u: dir(11, 13), f: dir(13, 15), prono: 90, R: { u: dir(12, 14), f: dir(14, 16), prono: 90 } }, jambes: { ...jambe(23, 25, 27, 29, 31, 1), R: jambe(24, 26, 28, 30, 32, -1) } };
}
function rejouer(mienne, ref) {
  const s = ctx.scene, corps = s.corps;
  s.repos({ metre: false, viser: false });
  corps.colorer({});
  const autre = ref ? s.second() : null;
  if (autre) { autre.ajuster(D.profil.sexe, { stature: corps.stature * 100 }); autre.colorer({}); autre.objet.position.x = 0.6; s.ombre2.position.set(0.6, 0.002, 0); }
  corps.objet.position.x = autre ? -0.6 : 0; s.ombre.position.set(autre ? -0.6 : 0, 0.002, 0);
  s.large = autre ? 1.45 : 1;
  s.viser({ az: autre ? 6 : 30, el: 8, d: 4.6, cible: [0, 0.8, 0] });
  let t = 0;
  const duree = mienne.at(-1).t, dr = ref?.at(-1).t, image = (l, x) => { const n = l.length - 1, p = (x % 1) * n, i = Math.floor(p), k = p - i, a = l[i].pts, b = l[Math.min(n, i + 1)].pts; return a.map((q, j) => q.map((v, r) => v + (b[j][r] - v) * k)); };
  s.mvt = null;
  s.jouer((dt) => { t += dt * s.vitesse; corps.poser(versPose(image(mienne, t / (duree + 0.4) > 1 ? (t / (duree + 0.4)) % 1 : t / (duree + 0.4)), corps)); if (autre) autre.poser(versPose(image(ref, (t / (dr + 0.4)) % 1), autre)); });
}
function courbes(a, b) {
  const W = 340, H = 130, mn = Math.min(...a.map((p) => p.s), ...(b || []).map((p) => p.s)) - 5, mx = Math.max(...a.map((p) => p.s), ...(b || []).map((p) => p.s)) + 5, NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Angle pendant la répétition');
  const l = (p, c, w) => { const e = document.createElementNS(NS, 'polyline'); e.setAttribute('points', p.map((q, i) => `${(i / (p.length - 1)) * W},${H - ((q.s - mn) / (mx - mn)) * H}`).join(' ')); e.setAttribute('fill', 'none'); e.setAttribute('stroke', c); e.setAttribute('stroke-width', w); s.append(e); };
  if (b) l(b, 'var(--jaune)', 6); l(a, 'var(--encre)', 3);
  return s;
}
function resultat(reps, i) {
  const m = MOUV[cle], r = reps[i], mienne = reechantillonner(r.images), ref = D.refs[cle], moy = (f) => reps.reduce((a, x) => a + f(x), 0) / reps.length, def = {};
  reps.forEach((x) => x.defauts.forEach((d) => { def[d] = (def[d] || 0) + 1; }));
  ctx.legende(ref ? [['#c9c5be', 'À gauche : toi'], ['#c9c5be', 'À droite : ta référence']] : []);
  ctx.outils(h('button', { onclick: (e) => { ctx.scene.vitesse = ctx.scene.vitesse === 1 ? 0.35 : 1; e.target.textContent = ctx.scene.vitesse === 1 ? 'Vitesse normale' : 'Ralenti'; } }, 'Vitesse normale'));
  ctx.scene.vitesse = 1;
  rejouer(mienne, ref?.images);
  ctx.afficher(h('h1', `${reps.length} répétition${reps.length > 1 ? 's' : ''}`), h('p.note', m.nom),
    h('dl.chiffres', h('div', h('dt', 'Amplitude moyenne'), h('dd', `${Math.round(moy((x) => x.ampli))}°`)), h('div', h('dt', 'Aller moyen'), h('dd', nombre(moy((x) => x.aller)), h('small', ' s'))), h('div', h('dt', 'Retour moyen'), h('dd', nombre(moy((x) => x.retour)), h('small', ' s')))),
    Object.keys(def).length ? h('div.alerte.section', Object.entries(def).map(([d, n]) => h('p', `${texteConseil(d, cle)} : repéré sur ${n} répétition${n > 1 ? 's' : ''}.`))) : null,
    h('h2', 'Répétition affichée'), h('div.puces', { role: 'group', 'aria-label': 'Répétition' }, reps.map((_, k) => h('button', { 'aria-pressed': String(k === i), onclick: () => resultat(reps, k) }, k + 1))),
    h('p', `Angle le plus fermé : ${Math.round(r.min)}°. Amplitude : ${Math.round(r.ampli)}°. ${nombre(r.aller)} s, puis ${nombre(r.retour)} s.`), courbes(mienne, ref?.images),
    ref ? h('p.note', `En jaune, ta référence. Écart d’amplitude : ${Math.round(r.ampli - ref.ampli)}°. Écart de durée : ${nombre(r.aller + r.retour - ref.duree)} s.`) : null,
    h('button.btn', { onclick: () => { D.refs[cle] = { d: Date.now(), ampli: r.ampli, duree: r.aller + r.retour, images: mienne }; sauver('refs'); resultat(reps, i); } }, 'Garder comme référence'),
    h('button.btn.fort', { onclick: () => { const e = m.ex; D.journal.push({ d: Date.now(), nom: `Caméra : ${m.nom}`, duree: Math.round(reps.reduce((a, x) => a + x.aller + x.retour, 0)), items: [{ ex: e, sets: [{ reps: reps.length }] }] }); sauver('journal'); ctx.aller('corps'); } }, 'Noter cette série'),
    h('button.btn', { onclick: () => { ctx.legende(); ctx.outils(); ctx.scene.seul(); accueil(); } }, 'Nouvelle série'));
}
