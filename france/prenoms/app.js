// La galaxie des prénoms : ce qu'on regarde, ce qu'on en dit, et le passage d'un graphe à l'autre.
import { lancer } from '../commun/application.js';
import * as nuee from './nuee.js';
import { donnees, charger, chercher, classement, naissances, serie, adresse, parAdresse, proches } from './donnees.js';
import { teinte, css, eclaircir } from './couleurs.js';
import { t, nombre, virgule, rang, enumerer, TEXTES } from './textes.js';
import { methode } from './methode.js';
import galaxie from './vues/galaxie.js';
import montagnes from './vues/montagnes.js';
import bulles, { pourLaMoitie } from './vues/bulles.js';
import france from './vues/france.js';
import course from './vues/course.js';

/** La galaxie et les montagnes montrent toutes les années à la fois, tant qu'on n'en choisit pas une. */
const TOUTES = ['galaxie', 'montagnes'], fin = () => donnees.fin + 1;
const annee = (e) => Math.min(donnees.fin, Math.round(e.temps)), libre = (e) => TOUTES.includes(e.vue) && e.temps > donnees.fin + 0.5;
const traduire = (e) => ({ sexe: e.sexe, annee: libre(e) ? null : Math.min(donnees.fin, e.temps), choisi: e.lieu, compares: e.compares, vrai: e.vrai });
const habiller = (v) => ({
  groupe: v.groupe, creer: () => v.creer(), ...(v.charger && { charger: () => v.charger() }), cadre: () => v.cadre(), regler: (e) => v.regler(traduire(e)), presence: (p) => v.opacite(p), image: (dt) => v.image(dt), etiquettes: () => v.etiquettes(), semer: (...a) => v.semer(...a),
  toucher: (x, y, e) => { const p = v.toucher(x, y); return p ? { lieu: p } : e.lieu ? { lieu: null } : null; },
});

/* ---------- Ce que disent les graphes ---------- */
const genre = (s) => t(s === 'f' ? 'fille' : 'garcon');
/** Les trois chiffres d'un prénom, tels que l'Insee les donne. */
const reperes = (p) => [{ v: nombre(p.total), l: t('naissancesDepuis', donnees.debut) }, { v: nombre(p.sommet), l: t('auSommet', p.anneeSommet) }, p.rang ? { v: rang(p.rang), l: t('meilleurRang', genre(p.sexe), p.anneeRang) } : { v: '–', l: t('jamaisClasse') }];
function paroles(e) {
  const a = annee(e), p = e.lieu, s = e.sexe, tete = (x, n = 1) => classement(a, x).slice(0, n).map((q) => q.nom), tout = libre(e), r = p ? reperes(p) : null;
  if (e.intro) return { titre: t('titre'), phrase: t('galaxieAide', nombre(donnees.prenoms.length), donnees.debut, donnees.fin) };
  const phrase = (cle, ...v) => t(cle, ...v);
  if (e.vue === 'galaxie') {
    if (p) return { titre: t('etoileDe', p.nom, Math.min(donnees.fin, Math.round(p.epoque))), constat: true, phrase: p.total >= 200 ? t('memeCourbe', enumerer(proches(p, 3).map((q) => q.nom))) : '', reperes: r };
    if (tout) return { titre: t('titre'), phrase: t('galaxieAide', nombre(donnees.prenoms.length), donnees.debut, donnees.fin) };
    return { titre: s ? t('galaxieAnneeSexe', a, enumerer(tete(s, 3))) : t('galaxieAnnee', a, tete('f')[0], tete('m')[0]), phrase: t('galaxieLumiere'), constat: true };
  }
  if (e.vue === 'montagnes') {
    if (e.compares.length > 1) return { titre: t('compare', enumerer(e.compares.map((q) => q.nom))), phrase: t('compareAide'), constat: true };
    if (p) return { titre: t('montagneDe', p.nom, p.anneeSommet, nombre(p.sommet)), phrase: t('montagnesAide'), constat: true, reperes: r };
    if (!tout) return { titre: t('montagnesAnnee', a), phrase: t(e.vrai ? 'montagnesVraiAide' : 'montagnesAide'), constat: true };
    if (e.vrai) { const l = montagnes.liste, haut = l.reduce((x, y) => (y.sommet > x.sommet ? y : x)), recents = l.filter((q) => q.anneeSommet > donnees.fin - 25), jeune = (recents.length ? recents : l).reduce((x, y) => (y.sommet > x.sommet ? y : x)); return { titre: t('montagnesVrai', haut.nom, nombre(haut.sommet), haut.anneeSommet, jeune.nom, nombre(jeune.sommet), jeune.anneeSommet), phrase: t('montagnesVraiAide'), constat: true }; }
    return { titre: t('montagnesTitre'), phrase: t('montagnesAide'), constat: true };
  }
  if (e.vue === 'bulles') {
    if (p) { const n = naissances(p, a); return { titre: n ? t('bulleDe', p.nom, a, nombre(n)) : t('bulleVide', p.nom, a), constat: true, reperes: r }; }
    const repere = a > (donnees.debut + donnees.fin) / 2 ? donnees.debut : donnees.fin; return { titre: t('bullesTitre', a, nombre(pourLaMoitie(a, s))), phrase: phrase('bullesAide', repere, nombre(pourLaMoitie(repere, s)), repere > a), constat: true };
  }
  if (e.vue === 'france') {
    const d = donnees.debut + Math.floor((a - donnees.debut) / 10) * 10, periode = t('decennie', d, Math.min(d + 9, donnees.fin));
    if (p) { if (france.vide) return { titre: t('franceRare', p.nom), phrase: t('franceRareAide', nombre(donnees.infos.seuil_carte)), constat: true, reperes: r }; const m = france.maximum; return { titre: m?.n ? t('franceDe', p.nom, m.departement, virgule(m.valeur), t(p.sexe === 'f' ? 'filles' : 'garcons').toLowerCase()) : t('franceVide', p.nom, periode), phrase: t('franceDeAide', p.nom, periode), constat: true, reperes: r }; }
    const l = france.partage, total = l.reduce((x, y) => x + y[1], 0); return { titre: l.length ? t('franceTitre', a, l[0][0], l[0][1], total) : t('france'), phrase: t('franceAide', genre(s || 'f')), constat: true };
  }
  return { titre: t('courseTitre', a, enumerer(classement(a, s).slice(0, 3).map((q) => q.nom))), phrase: t('courseAide'), constat: true, reperes: r || undefined };
}

/* ---------- La frise : la courbe du prénom, ou les couleurs des époques ---------- */
function rail(p, l, h, e) {
  const n = donnees.annees, choisis = e.compares.length > 1 ? e.compares : e.lieu ? [e.lieu] : [], large = TOUTES.includes(e.vue) ? n : n - 1;
  for (let x = 0; x < l; x++) { const c = teinte(donnees.debut + (x / l) * large); p.fillStyle = css(choisis.length ? c.map((v) => v * 0.2) : c.map((v) => v * 0.86)); p.fillRect(x, 0, 1.2, h); }
  const max = Math.max(...choisis.map((q) => q.sommet)); for (const q of choisis) { const s = serie(q); p.beginPath(); p.moveTo(0, h); s.forEach((v, i) => p.lineTo((i / large) * l, h - (v / max) * (h - 4))); p.lineTo(((n - 1) / large) * l, h); p.closePath(); p.fillStyle = css(eclaircir(teinte(q.epoque), 0.12), choisis.length > 1 ? 0.62 : 1); p.fill(); }
}

let attente = 0;
lancer({
  nom: 'prenoms', vues: { galaxie: habiller(galaxie), montagnes: habiller(montagnes), bulles: habiller(bulles), france: habiller(france), course: habiller(course) }, intro: true, depart: { sexe: '', compares: [], vrai: false, ajout: false },
  rendu: { champ: 40, fond: '#0b0916', teintes: 'aucune', encre: '#ffffff', halo: 'rgba(8, 7, 16, .86)' }, charger: () => charger(), passage: nuee,
  temps: (e) => ({ debut: donnees.debut, fin: TOUTES.includes(e.vue) ? fin() : donnees.fin, pas: 1, vitesse: e.intro ? 19 : { galaxie: 8, montagnes: 8, bulles: 5, france: 4.5, course: 3.4 }, lire: (x) => (TOUTES.includes(e.vue) && x > donnees.fin + 0.5 ? `${donnees.debut}-${donnees.fin}` : e.vue === 'france' && e.lieu ? t('decennie', Math.floor(Math.min(x, donnees.fin) / 10) * 10, Math.min(donnees.fin, Math.floor(Math.min(x, donnees.fin) / 10) * 10 + 9)) : String(Math.min(donnees.fin, Math.round(x)))) }),
  chercher: (texte) => chercher(texte, 6).map((p) => ({ lieu: p, nom: p.nom, detail: `${genre(p.sexe)}, ${nombre(p.total)}` })),
  parCode: (code, e) => { const l = code.split('+').map(parAdresse).filter(Boolean); if (l.length > 1) { e.compares = l.slice(0, 5); return null; } return l[0] || null; }, adresse: (e) => (e.compares.length > 1 ? e.compares.map(adresse).join('+') : e.lieu ? adresse(e.lieu) : ''),
  choisir(p, e) { // choisir un prénom, ou en ajouter un à la comparaison
    if (p && e.ajout) { const l = [...new Set([...(e.compares.length ? e.compares : [e.lieu]), p])].filter(Boolean).slice(0, 5); e.ajout = false; if (l.length > 1) { e.compares = l; e.temps = fin(); return null; } }
    e.ajout = false; e.compares = []; if (TOUTES.includes(e.vue)) e.temps = fin(); return p;
  },
  enChoisissant(e, app) { if (e.compares.length > 1 && e.vue !== 'montagnes') app.montrer('montagnes'); },
  enChangeant(e, app) { // la course part toute seule ; la galaxie et les montagnes reviennent à toutes les années
    clearTimeout(attente); if (TOUTES.includes(e.vue)) e.temps = fin(); if (e.vue !== 'montagnes') e.compares = []; if (e.vue === 'course' && !e.lieu) { e.temps = donnees.debut; attente = setTimeout(() => { if (e.vue === 'course' && !e.lecture) app.jouerDepuis(donnees.debut); }, 1600); }
  },
  effacable: (e) => e.compares.length > 1 || e.ajout, invite: (e) => (e.ajout ? t('comparerAvec', e.lieu ? e.lieu.nom : e.compares.at(-1).nom) : ''),
  options: (e, app) => {
    const s = e.vue === 'france' && !e.sexe ? 'f' : e.sexe, l = []; if (!e.lieu && e.compares.length < 2) l.push(['f', 'm'].map((q) => ({ texte: t(q === 'f' ? 'filles' : 'garcons'), actif: s === q, action: () => { e.sexe = e.sexe === q && e.vue !== 'france' ? '' : q; app.actualiser(); } })));
    if (e.lieu || e.compares.length > 1) l.push([{ texte: t('comparer'), actif: e.ajout, action: () => { e.ajout = true; app.actualiser(); const c = document.getElementById('champ'); c.value = ''; c.focus(); } }]);
    if (e.vue === 'montagnes' && !e.lieu && e.compares.length < 2) l.push([{ texte: t('vraie'), actif: e.vrai, action: () => { e.vrai = !e.vrai; app.actualiser(); } }]); return l;
  },
  paroles, rail, methode: (fr) => methode(fr), textes: TEXTES,
});
