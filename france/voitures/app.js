// La vague électrique : les données, ce qu'on en dit, et les deux vues.
import { lancer } from '../commun/application.js';
import { creerCarte } from '../commun/carte.js';
import { eclairer, sol, scene, limites, mouvement } from '../commun/scene.js';
import { t, nombre, pourcent, virgule, hexa, simplifier, lireSuite, enFrancais } from '../commun/outils.js';
import { departement, departements, Dans, chercher as chercherDepartement } from '../commun/territoires.js';
import { creerParking } from './parking.js';
import { methode } from './methode.js';
import { TEXTES } from './textes.js';

const ENERGIES = ['electrique', 'rechargeable', 'hybride', 'essence', 'diesel', 'autre'], COULEURS = ['#1746ff', '#4fa3f2', '#9adcea', '#f59234', '#3b3f4b', '#f4efe4'];
let D = null, N = 16; const lieux = new Map(); let communes = null;

/** Deux tableaux par lieu : toutes les voitures, puis celles des particuliers. Six énergies, seize années. */
const lire = ([tous, part]) => ({ toutes: lireSuite(tous, 6 * N), particuliers: lireSuite(part, 6 * N) });
async function charger() { D = await fetch('donnees/departements.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); N = D.fin - D.debut + 1; for (const [k, v] of Object.entries(D.lieux)) lieux.set(k, lire(v)); }

/* ---------- Les communes, chargées seulement quand on cherche ---------- */
async function chargerCommunes() { communes ??= fetch('donnees/communes.txt').then((r) => r.text()).then((x) => x.trim().split('\n').map((l) => { const [code, nom] = l.split(';'); return { code, nom, cle: simplifier(nom), commune: true }; })); return communes; }
let liste = []; const depDe = (code) => departement(code.startsWith('97') ? code.slice(0, 3) : code.slice(0, 2));
function chercher(texte) {
  const c = simplifier(texte), l = chercherDepartement(texte, () => true, 3).filter((q) => q.detail === q.lieu.code).map((q) => ({ ...q, detail: t('unDepartement', q.lieu.code) })); if (!c) return [];
  const exacts = [], debuts = []; for (const q of liste) { if (q.cle === c || q.code === texte.trim()) exacts.push(q); else if (debuts.length < 6 && q.cle.startsWith(c)) debuts.push(q); }
  return [...exacts.slice(0, 4), ...l, ...debuts].slice(0, 6).map((q) => (q.commune ? { lieu: q, nom: q.nom, detail: depDe(q.code)?.nom || '' } : q));
}
async function preparerLieu(l) { if (!l?.commune || lieux.has(l.code)) return; const d = depDe(l.code), x = await fetch(`donnees/communes/${d.code}.txt`).then((r) => r.text()); for (const ligne of x.trim().split('\n')) { const [code, , a, b] = ligne.split(';'); lieux.set(code, lire([a, b])); } }
/** « À Lille », « Au Havre », « Aux Lilas » */
const Ici = (l) => (l.commune ? (enFrancais() ? l.nom.replace(/^Le /, 'Au ').replace(/^Les /, 'Aux ').replace(/^(?!Au |Aux )/, 'À ') : `In ${l.nom}`) : Dans(l));

/* ---------- Les comptes ---------- */
const donnees = (e, l = e.lieu) => (l ? lieux.get(l.code) : lieux.get('france'))[e.qui];
const nb = (s, k, a) => s[k * N + a], total = (s, a) => ENERGIES.reduce((x, _, k) => x + nb(s, k, a), 0);
function parts(e, l) { const s = donnees(e, l), a = Math.min(N - 1, Math.floor(e.temps - D.debut + 1e-6)), b = Math.min(N - 1, a + 1), q = e.temps - D.debut - a, x = total(s, a), y = total(s, b); return ENERGIES.map((_, k) => 100 * ((x ? nb(s, k, a) / x : 0) * (1 - q) + (y ? nb(s, k, b) / y : 0) * q)); }
/** Cent voitures exactement : on arrondit en dessous, puis on donne les places restantes aux plus grands restes. */
function cent(p) { const s = p.reduce((a, b) => a + b, 0); if (!s) return p.map(() => 0); const q = p.map((v) => (v / s) * 100), n = q.map(Math.floor); let reste = 100 - n.reduce((a, b) => a + b, 0); for (const [, k] of q.map((v, k) => [v - n[k], k]).sort((a, b) => b[0] - a[0])) if (reste-- > 0) n[k]++; return n; }

const parking = {}, carte = {}; let cour = null, france = null;
/** Une échelle par énergie : du blanc à sa couleur. */
const nuance = (k, v, max) => { const c = hexa(k === 2 ? '#1f9fbd' : k === 5 ? '#a48a56' : COULEURS[k]), x = Math.min(1, Math.max(0, v / max)) ** 0.8; return c.map((q) => 0.985 + (q - 0.985) * x); };
function preparerVues() {
  cour = creerParking({ couleurs: COULEURS });
  Object.assign(parking, cour, { regler: (e) => cour.regler(cent(parts(e)), e.energie ?? -1), etiquettes() {}, toucher(x, y) { const k = cour.toucher(x, y); return k === null ? null : { energie: k }; } });
  Object.assign(carte, {
    creer() { france = creerCarte({ socle: 0.03, haut: 0.34, neutre: [0.9, 0.94, 0.92], trait: 0x12302a, opaciteTrait: 0.3, accent: 0x12302a, flanc: 0.72, rugosite: 0.7 }); carte.groupe = france.groupe; },
    cadre() { Object.assign(limites, { elMin: 0.25, elMax: 1.5, azMin: -0.9, azMax: 0.9, zoomMin: 0.16, zoomMax: 1.5 }); mouvement.tourne = mouvement.balance = 0; return france.cadre; },
    regler(e) { const k = e.energie ?? 0, max = plafond(e, k); france.regler((d) => { if (!lieux.has(d.code)) return null; const v = parts(e, d)[k]; return { v, h: v / max, couleur: nuance(k, v, max) }; }, depChoisi(e)); },
    presence(p) { carte.p = p; france.groupe.visible = p > 0.001; }, image(dt) { france.image(dt, carte.p); },
    etiquettes(e) { france.etiquettes({ choisi: depChoisi(e), texte: (d, i) => [d.nom, pourcent(i.v)], court: (d, i) => virgule(i.v, i.v < 9.95 ? 1 : 0), halo: 'rgba(255, 255, 255, .9)' }); },
    toucher(x, y) { const d = france.viser(x, y); return d ? { lieu: d } : null; },
  });
}
const depChoisi = (e) => (e.lieu?.commune ? depDe(e.lieu.code) : e.lieu);
/** Le plus haut de la carte, toutes années confondues : la hauteur garde le même sens d'une année à l'autre. */
const hauts = new Map(); function plafond(e, k) { const c = `${e.qui}${k}`; if (!hauts.has(c)) { let m = 0; for (const d of departements) { const s = lieux.get(d.code)[e.qui]; for (let a = 0; a < N; a++) m = Math.max(m, (100 * nb(s, k, a)) / total(s, a)); } hauts.set(c, m); } return hauts.get(c); }

function paroles(e, app) {
  if (e.intro) return { titre: t('titre'), phrase: t('aide') };
  const an = Math.round(e.temps), a = an - D.debut, k = e.energie ?? 0, x = { ...e, temps: an }, p = parts(x), c = cent(p), s = donnees(e), n = total(s, a), nom = t(`n_${ENERGIES[k]}`, c[k]), qui = e.qui === 'particuliers' ? t('desParticuliers') : '';
  const reperes = ENERGIES.map((g, i) => ({ v: pourcent(p[i]), l: t(`e_${g}`), c: COULEURS[i], actif: e.energie === i, action: () => { e.energie = e.energie === i ? null : i; app.actualiser(); } }));
  if (e.vue === 'carte') { const l = departements.map((d) => [d, parts(x, d)[k]]).sort((u, v) => u[1] - v[1]), d = depChoisi(e); return { titre: d ? t('carteLieu', Dans(d), pourcent(parts(x, d)[k]), t(`de_${ENERGIES[k]}`), an) : t('carte', an, pourcent(l[0][1]), pourcent(l.at(-1)[1]), t(`de_${ENERGIES[k]}`)), constat: true, phrase: t('carteAide', l.at(-1)[0].nom, l[0][0].nom), reperes }; }
  const pros = e.qui === 'toutes' ? 100 * (1 - total(donnees({ ...e, qui: 'particuliers' }), a) / n) : 0;
  return { titre: t('constat', e.lieu ? Ici(e.lieu) : t('enFrance'), c[k], nom, an), constat: true, phrase: [t('brut', nombre(nb(s, k, a)), nombre(n), qui), e.lieu?.commune && pros > 25 ? t('pros', pourcent(pros, 0)) : e.lieu ? '' : t('astuce')].filter(Boolean).join(' '), reperes };
}

lancer({
  nom: 'voitures', vues: { parking, carte }, intro: true, depart: { qui: 'toutes', energie: null },
  rendu: { champ: 28, ombres: true, encre: '#12302a', halo: 'rgba(222, 244, 233, .9)', police: 'Geist, system-ui, sans-serif' },
  async charger() { await charger(); preparerVues(); },
  eclairer() { eclairer({ soleil: [-3.4, 6.2, 3.6], force: 2.6, ambiance: 0.75, etendue: 8.2, flou: 3, ombre: 0.72, rebond: 0.35, sous: 0xbfe6d2 }); scene.add(sol(-0.121, 0.17, 0x0d3b2c)); },
  chercher, preparerRecherche: async () => { liste = await chargerCommunes(); }, avantLieu: preparerLieu,
  parCode: async (code) => { const d = departement(code); if (d) return d; liste = await chargerCommunes(); return liste.find((q) => q.code === code) || null; },
  touche: (r, e, app) => { if (r.energie !== undefined) { e.energie = e.energie === r.energie ? null : r.energie; app.actualiser(); return true; } return false; },
  temps: (e) => ({ debut: D.debut, fin: D.fin, pas: 1, vitesse: e.intro ? 3.4 : 1.6, lire: (x) => String(Math.round(x)) }),
  options: (e, app) => [['toutes', 'particuliers'].map((q) => ({ texte: t(q), actif: e.qui === q, action: () => { e.qui = q; app.actualiser(); } }))],
  rail(p, l, h, e) { const s = donnees(e); for (let x = 0; x < l; x++) { const u = (x / l) * (N - 1), a = Math.floor(u), b = Math.min(N - 1, a + 1), q = u - a, ta = total(s, a) || 1, tb = total(s, b) || 1; let y = 0; [0, 1, 2, 3, 4, 5].forEach((k) => { const v = ((nb(s, k, a) / ta) * (1 - q) + (nb(s, k, b) / tb) * q) * h; p.fillStyle = COULEURS[k]; p.fillRect(x, y, 1.3, v + 0.5); y += v; }); } },
  paroles, methode: (fr) => methode(fr, D),
  textes: TEXTES,
});
