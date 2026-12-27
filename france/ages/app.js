// Le vase des âges : les données, ce qu'on en dit, et les trois vues.
import { lancer } from '../commun/application.js';
import { creerCarte } from '../commun/carte.js';
import { eclairer, sol, scene, limites, mouvement, borner } from '../commun/scene.js';
import { t, nombre, virgule, pourcent, echelle, lireSuite } from '../commun/outils.js';
import { departements, Dans } from '../commun/territoires.js';
import { creerVase, creerCollection, AGES } from './vase.js';
import { methode } from './methode.js';
import { TEXTES } from './textes.js';

let infos = null; const F = new Map(), DEP = new Map(), DEBUT = 1901, FIN = 2026, BABY_BOOM = [1946, 1973]; // choix : les bornes du baby-boom retenues par l'Ined
const publiee = (a) => F.has(a);

async function charger() {
  const [f, d, i] = await Promise.all(['france.txt', 'departements.txt', 'infos.json'].map((n) => fetch(`donnees/${n}`).then((r) => { if (!r.ok) throw new Error(r.status); return n.endsWith('json') ? r.json() : r.text(); }))); infos = i;
  for (const l of f.trim().split('\n')) { const [a, s, x] = l.split(';'); if (!F.has(+a)) F.set(+a, {}); F.get(+a)[s] = lireSuite(x, AGES); }
  for (const l of d.trim().split('\n')) { const [c, s, a, x] = l.split(';'); if (!DEP.has(c)) DEP.set(c, { debut: +a }); DEP.get(c)[s] = lireSuite(x, 20 * (FIN - a + 1)); }
}

/* ---------- Des effectifs aux profils ---------- */
/** Passe une courbe douce, sans rebond, par les vingt tranches de cinq ans : un effectif par âge. */
function adoucirTranches(v) {
  const n = 20, x = (i) => i * 5 + 2.5, y = Array.from(v, (q) => q / 5), p = y.slice(1).map((q, i) => (q - y[i]) / 5), m = y.map((_, i) => (i === 0 ? p[0] : i === n - 1 ? p[n - 2] : p[i - 1] * p[i] <= 0 ? 0 : (2 * p[i - 1] * p[i]) / (p[i - 1] + p[i])));
  return Float64Array.from({ length: AGES }, (_, a) => { const q = a + 0.5; if (q <= 2.5) return Math.max(0, y[0] + m[0] * (q - 2.5)); if (q >= 97.5) return y[n - 1] * Math.max(0, 1 - (q - 97.5) / 4); const i = Math.floor((q - 2.5) / 5), k = (q - x(i)) / 5, k2 = k * k, k3 = k2 * k; return Math.max(0, y[i] * (2 * k3 - 3 * k2 + 1) + m[i] * 5 * (k3 - 2 * k2 + k) + y[i + 1] * (3 * k2 - 2 * k3) + m[i + 1] * 5 * (k3 - k2)); });
}
const tranches = (code, s, a) => { const d = DEP.get(code), o = (a - d.debut) * 20; return a < d.debut ? null : d[s].subarray(o, o + 20); };
const caches = new Map(); function parAge(code, s, a) { if (!code) return F.get(a)[s]; const k = `${code}${s}${a}`; if (!caches.has(k)) caches.set(k, adoucirTranches(tranches(code, s, a))); return caches.get(k); }
const debutDe = (lieu) => (lieu ? DEP.get(lieu.code).debut : DEBUT);
const maxima = new Map(); function maximum(code) { if (!maxima.has(code)) { let m = 0; for (let a = code ? DEP.get(code).debut : DEBUT; a <= FIN; a++) if (code || publiee(a)) for (const s of 'hf') for (const v of parAge(code, s, a)) if (v > m) m = v; maxima.set(code, m); } return maxima.get(code); }
/** Entre deux 1er janvier, chaque génération monte : on suit les mêmes personnes, pas les mêmes âges. */
function profil(code, temps, sortie, decalage, max) {
  let a = Math.floor(temps), b = Math.min(FIN, a + 1); if (!code) { while (!publiee(a)) a--; while (!publiee(b)) b++; } const k = b > a ? (temps - a) / (b - a) : 0, da = temps - a, db = b - temps;
  ['h', 'f'].forEach((s, i) => { const u = parAge(code, s, a), w = parAge(code, s, b), lire = (v, x) => { x = borner(x, 0, AGES - 1); const j = Math.floor(x); return v[j] + (v[Math.min(AGES - 1, j + 1)] - v[j]) * (x - j); }; for (let x = 0; x < AGES; x++) sortie[decalage + i * AGES + x] = (lire(u, x - da) * (1 - k) + lire(w, x + db) * k) / max; });
}

/* ---------- Quelques comptes ---------- */
const somme = (v, a = 0, b = v.length) => { let s = 0; for (let i = a; i < b; i++) s += v[i]; return s; };
const total = (lieu, a) => (lieu ? somme(tranches(lieu.code, 'h', a)) + somme(tranches(lieu.code, 'f', a)) : somme(F.get(a).h) + somme(F.get(a).f));
/** Habitants de l'âge x (compris) à l'âge y (non compris) ; pour un département, x et y sont des multiples de cinq. */
const entre = (lieu, a, x, y) => ['h', 'f'].reduce((s, q) => s + (lieu ? somme(tranches(lieu.code, q, a), x / 5, Math.min(20, y / 5)) : somme(F.get(a)[q], x, Math.min(AGES, y))), 0);
const part65 = (lieu, a) => (100 * entre(lieu, a, 65, 200)) / total(lieu, a);
const annee = (e) => { let a = Math.round(e.temps); if (!e.lieu && e.vue === 'vase') while (!publiee(a)) a--; return a; };
const mesures = (a) => departements.filter((d) => DEP.get(d.code).debut <= a).map((d) => [d, part65(d, a)]).sort((x, y) => x[1] - y[1]);

/* ---------- Les vues ---------- */
const vase = {}, collection = {}, carte = {}; let presentoir = null, france = null, dalle = null, lumiere = null; const SOLEIL = [-2.6, 4.2, 3.4]; const bleu = echelle([[2, '#fffaf0'], [10, '#f3eee4'], [15, '#c9d5ee'], [20, '#94ade0'], [26, '#5478cb'], [33, '#1c3a9c']]);
function preparerVues() {
  const max = (l) => maximum(l ? l.code : '');
  Object.assign(vase, creerVase({
    lire: (lieu, temps, sortie) => profil(lieu ? lieu.code : '', temps, sortie, 0, max(lieu)),
    textes: {
      age: (a) => t('ans', a), get hommes() { return t('hommes'); }, get femmes() { return t('femmes'); }, toi: (a) => t('toi', a),
      reperes: (e) => { const l = [[`${t('babyBoom')}\n${BABY_BOOM.join('-')}`, ...BABY_BOOM]]; if (!e.lieu) l.push([t('guerre14'), 1915, 1919], [t('guerre39'), 1940, 1944]); return l.filter(([, a, b]) => !e.naissance || Math.abs(e.naissance - (a + b) / 2) > 9); },
    },
  }));
  presentoir = creerCollection({
    nombre: departements.length, soleil: (a) => { const [x, y, z] = SOLEIL; lumiere.position.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)); scene.environmentRotation.y = a; }, textes: { vase: (i, e) => { const d = departements[i]; return [d.nom, pourcent(part65(d, Math.round(e.temps)))]; } },
    lireTous(temps, sortie) { departements.forEach((d, i) => { if (temps < DEP.get(d.code).debut) return; const o = i * AGES * 2; profil(d.code, temps, sortie, o, 1); let m = 0; for (let k = o; k < o + AGES * 2; k++) if (sortie[k] > m) m = sortie[k]; for (let k = o; k < o + AGES * 2; k++) sortie[k] /= m; }); },
  });
  let vu = null, rangs = null; Object.assign(collection, presentoir, {
    regler(e) { const a = Math.round(e.temps); if (a !== vu) { vu = a; const l = mesures(a); rangs = departements.map((d) => l.findIndex((q) => q[0] === d)); } presentoir.regler(e, rangs); },
    toucher(x, y) { const i = presentoir.toucher(x, y); return i === null ? null : { lieu: departements[i] }; },
  });
  Object.assign(carte, {
    creer() { france = creerCarte({ socle: 0.03, haut: 0.36, neutre: [0.9, 0.78, 0.71], trait: 0x5a3a2c, opaciteTrait: 0.34, accent: 0xd08a00, flanc: 0.74, rugosite: 0.6 }); carte.groupe = france.groupe; },
    cadre() { Object.assign(limites, { elMin: 0.25, elMax: 1.5, azMin: -0.9, azMax: 0.9, zoomMin: 0.16, zoomMax: 1.5 }); mouvement.tourne = mouvement.balance = 0; return france.cadre; },
    regler(e) { const a = Math.floor(e.temps), b = Math.min(FIN, a + 1), k = e.temps - a; france.regler((d) => { if (a < DEP.get(d.code).debut) return null; const v = part65(d, a) * (1 - k) + part65(d, b) * k; return { v, h: Math.max(0, (v - 6) / 28), couleur: bleu(v) }; }, e.lieu); },
    presence(p) { carte.p = p; france.groupe.visible = p > 0.001; }, image(dt) { france.image(dt, carte.p); },
    etiquettes(e) { france.etiquettes({ choisi: e.lieu, texte: (d, i) => [d.nom, i ? pourcent(i.v) : t('pasEncore')], court: (d, i) => nombre(i.v), halo: 'rgba(255, 250, 244, .9)' }); },
    toucher(x, y) { const d = france.viser(x, y); return d ? { lieu: d } : null; },
  });
  // Le sol qui reçoit l'ombre du vase et de la carte couperait le présentoir en deux : on le retire.
  for (const v of [vase, collection, carte]) { const regler = v.regler; v.regler = (e) => { dalle.visible = v !== collection; if (v !== collection) { lumiere.position.set(...SOLEIL); scene.environmentRotation.y = 0; } return regler.call(v, e); }; }
}

/* ---------- Ce que disent les graphes ---------- */
const millions = (n) => (n >= 1e6 ? t('millions', virgule(n / 1e6)) : nombre(n));
function paroles(e) {
  if (e.intro) return { titre: t('titre'), phrase: t('aide') };
  const a = annee(e), l = e.lieu, ne = e.naissance, trou = !l && e.vue === 'vase' && !publiee(Math.round(e.temps)), age = ne ? a - 1 - ne : -1;
  if (e.vue !== 'vase' && !l) { const m = mesures(a), h = m.at(-1), b = m[0], moyenne = (100 * m.reduce((s, q) => s + entre(q[0], a, 65, 200), 0)) / m.reduce((s, q) => s + total(q[0], a), 0); return { titre: t(e.vue, a, pourcent(b[1]), pourcent(h[1])), constat: true, phrase: t(`${e.vue}Aide`), reperes: [{ v: pourcent(b[1]), l: t('leMin', b[0].nom) }, { v: pourcent(h[1]), l: t('leMax', h[0].nom) }, { v: pourcent(moyenne), l: t('ensemble') }] }; }
  if (trou) return { titre: t('trou'), constat: true, phrase: t('trouAide'), reperes: [] };
  const n = total(l, a), ou = l ? Dans(l) : '';
  if (ne && age >= 0 && age <= 100) {
    const g = Math.floor(age / 5) * 5, meme = l ? entre(l, a, g, g + 5) : entre(l, a, age, age + 1), jeunes = l ? entre(l, a, 0, g) + (meme * (age - g)) / 5 : entre(l, a, 0, age);
    return { titre: l ? t('toiLieu', ou, nombre(meme), g, a) : t('toiFrance', ne, nombre(meme), a), constat: true, phrase: t('toiAide'), reperes: [{ v: t('ans', age), l: t('auPremier', a) }, { v: pourcent((100 * jeunes) / n, l ? 0 : 1), l: t('plusJeunes') }, { v: pourcent((100 * (n - jeunes - meme)) / n, l ? 0 : 1), l: t('plusAges') }] };
  }
  let mieux = 0, plus = 0; if (l) for (let g = 0; g < 100; g += 5) { const v = entre(l, a, g, g + 5); if (v > plus) { plus = v; mieux = g; } } else for (let x = 0; x < 100; x++) { const v = entre(l, a, x, x + 1); if (v > plus) { plus = v; mieux = x; } }
  return { titre: l ? t('constatLieu', ou, mieux, a) : t('constat', mieux, a), constat: true, phrase: t(l ? 'lieuAide' : 'aideCourte'), reperes: [{ v: millions(n), l: t(l ? 'habitants' : 'enMetropole') }, { v: pourcent((100 * entre(l, a, 0, 15)) / n), l: t('jeunes') }, { v: pourcent((100 * entre(l, a, 65, 200)) / n), l: t('vieux') }] };
}

lancer({
  nom: 'ages', vues: { vase, collection, carte }, intro: true, depart: { naissance: null },
  rendu: { champ: 26, ombres: true, encre: '#2b1710', halo: 'rgba(250, 228, 216, .88)' },
  async charger() { await charger(); preparerVues(); },
  eclairer() { lumiere = eclairer({ soleil: SOLEIL, force: 1.9, ambiance: 0.85, etendue: 3.7, flou: 6, ombre: 0.75, rebond: 0.35, sous: 0xf0c3ae }); dalle = sol(-0.36, 0.2, 0x6b2f1c); scene.add(dalle); },
  temps: (e) => ({ debut: e.vue === 'vase' ? debutDe(e.lieu) : Math.max(1975, debutDe(e.lieu)), fin: FIN, pas: 1, vitesse: e.intro ? 17 : { vase: 7, collection: 4, carte: 5 }, lire: (x) => String(Math.round(x)) }),
  /** La frise est un diagramme de Lexis : l'année de gauche à droite, l'âge de bas en haut. Une génération y trace une diagonale. */
  rail(p, l, h, e) {
    const d = e.vue === 'vase' ? debutDe(e.lieu) : Math.max(1975, debutDe(e.lieu)), n = FIN - d + 1, code = e.lieu ? e.lieu.code : '', max = maximum(code) * 1.9, pas = 1, u = new Float64Array(AGES * 2); p.fillStyle = '#fffaf4'; p.fillRect(0, 0, l, h);
    for (let x = 0; x < l; x += pas) { const an = d + (x / l) * (n - 1); profil(code, an, u, 0, max); for (let y = 0; y < h; y += pas) { const age = (1 - (y + 1) / h) * 100, i = Math.min(AGES - 1, Math.floor(age)), ne = an - age, v = u[i] + u[AGES + i]; p.fillStyle = e.naissance && Math.abs(ne - e.naissance - 0.5) < 2.2 ? '#e0a010' : ne >= BABY_BOOM[0] && ne < BABY_BOOM[1] + 1 ? `rgba(28, 58, 156, ${0.2 + v * 0.95})` : `rgba(150, 90, 66, ${v * 0.8})`; p.fillRect(x, y, pas, pas); } }
  },
  prolonger({ etat, actualiser, jouerDepuis, finirIntro }) {
    const c = Object.assign(document.createElement('input'), { id: 'naissance', type: 'text', inputMode: 'numeric', maxLength: 4, autocomplete: 'off' }); document.getElementById('recherche').append(c); const ecrire = () => { c.placeholder = t('naissance'); c.setAttribute('aria-label', t('naissanceAria')); }; ecrire(); new MutationObserver(ecrire).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    c.onfocus = () => { finirIntro(); c.select(); }; c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); c.blur(); } };
    c.oninput = () => { c.value = c.value.replace(/\D/g, ''); const a = +c.value; if (c.value.length === 4 && a >= 1901 && a < FIN) { etat.naissance = a; c.blur(); if (etat.vue === 'vase') jouerDepuis(a + 1); else actualiser(); } else if (!c.value && etat.naissance) { etat.naissance = null; actualiser(); } };
    c.onblur = () => { if (c.value.length !== 4 || +c.value < 1901 || +c.value >= FIN) { c.value = etat.naissance || ''; } };
  },
  paroles, methode: (fr) => methode(fr, infos),
  textes: TEXTES,
});
