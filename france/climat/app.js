// La spirale du climat : les données, ce qu'on en dit, et les deux vues.
import { lancer } from '../commun/application.js';
import { creerCarte } from '../commun/carte.js';
import { eclairer, sol, scene, limites, mouvement } from '../commun/scene.js';
import { t, nombre, virgule, signe, rang, echelle, css } from '../commun/outils.js';
import { departements, Dans } from '../commun/territoires.js';
import { creerSpirale } from './spirale.js';
import { methode } from './methode.js';
import { TEXTES } from './textes.js';

let D = null, mois = null; const moyenne = (l) => { const v = l.filter((x) => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/* ---------- Trois mesures ---------- */
const MESURES = {
  moyenne: { couleur: echelle([[-1.6, '#2f7fe0'], [-0.7, '#74b6f0'], [0, '#e6eef3'], [0.8, '#ffd3a6'], [1.6, '#ff9d5e'], [2.5, '#f4573d'], [3.4, '#d4203b'], [4.4, '#a00d4c']]), k: (v) => (v + 1.6) / 6, h: (v) => (v + 1.6) / 6, zero: 0 },
  chaud: { couleur: echelle([[0, '#dfeaf2'], [4, '#ffe6a3'], [14, '#ffbd59'], [30, '#ff8142'], [60, '#e63b3b'], [110, '#a00d4c']]), h: (v) => v / 118 },
  gel: { couleur: echelle([[0, '#ffc9a3'], [8, '#f4eadf'], [30, '#b8dcf4'], [60, '#74b6f0'], [100, '#2f7fe0'], [160, '#2257c8']]), h: (v) => v / 150 },
};
/** La suite d'une mesure pour un département, ou pour la France. */
function suite(lieu, mesure) { const f = lieu ? D.departements[lieu.code] : D.france; return f[mesure]; }
const valeur = (lieu, mesure, an) => suite(lieu, mesure)[an - D.debut] ?? null;
const reference = (lieu, mesure) => (mesure === 'moyenne' ? 0 : moyenne(suite(lieu, mesure).slice(1961 - D.debut, 1991 - D.debut)));
const recentes = (lieu, mesure) => moyenne(suite(lieu, mesure).slice(-10));
const maximum = (lieu, mesure) => Math.max(...suite(lieu, mesure).filter((v) => v !== null));
const an = (e) => Math.round(e.temps);

async function charger() {
  D = await fetch('donnees/climat.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  for (const f of Object.values(D.departements)) f.moyenne = f.ecart.map((v) => (v === null ? null : v / 100));
  // Pour la France, les jours viennent des stations sans aucune année manquante depuis 1961.
  const pleines = Object.values(D.departements).filter((f) => f.chaud.slice(1961 - D.debut).every((v) => v !== null)), n = D.fin - D.debut + 1; D.pleines = pleines.length;
  const deFrance = (m) => Array.from({ length: n }, (_, i) => (D.debut + i < 1961 ? null : moyenne(pleines.map((f) => f[m][i]))));
  D.france = { moyenne: D.france.map((v) => v / 100), chaud: deFrance('chaud'), gel: deFrance('gel') };
}

/* ---------- Les vues ---------- */
const spirale = {}, carte = {}; let relief = null;
function preparerVues() {
  const M = (e) => MESURES[e.mesure];
  Object.assign(spirale, creerSpirale({
    debut: D.debut, fin: D.fin, texte: (e, x) => dire(e.mesure, x.v),
    lire: (e, i) => { const v = suite(e.lieu, e.mesure)[i]; if (v === null || v === undefined) return null; return { v, couleur: M(e).couleur(v), k: e.mesure === 'moyenne' ? M(e).k(v) : 0.06 + (0.94 * v) / Math.max(12, maximum(e.lieu, e.mesure)) }; },
    normale: (e) => (e.mesure === 'moyenne' ? M(e).k(0) : 0.06 + (0.94 * reference(e.lieu, e.mesure)) / Math.max(12, maximum(e.lieu, e.mesure))),
  }));
  Object.assign(carte, {
    creer() { relief = creerCarte({ garder: (d) => !!D.departements[d.code], socle: 0.03, haut: 0.34, neutre: [0.2, 0.3, 0.4], trait: 0xffffff, opaciteTrait: 0.5, accent: 0xffffff }); carte.groupe = relief.groupe; },
    cadre() { Object.assign(limites, { elMin: 0.25, elMax: 1.5, azMin: -0.9, azMax: 0.9, zoomMin: 0.16, zoomMax: 1.5 }); mouvement.tourne = 0; return relief.cadre; },
    regler(e) { const a = Math.floor(e.temps), b = Math.min(D.fin, a + 1), q = e.temps - a, m = M(e); relief.regler((d) => { if (!D.departements[d.code]) return null; const v0 = valeur(d, e.mesure, a), v1 = valeur(d, e.mesure, b); if (v0 === null || v1 === null) return null; const v = v0 + (v1 - v0) * q; return { v, h: Math.max(0, m.h(v)), couleur: m.couleur(v) }; }, e.lieu); },
    presence(p) { carte.p = p; relief.groupe.visible = p > 0.001; }, image(dt) { relief.image(dt, carte.p); },
    etiquettes(e) { const f = (v) => (e.mesure === 'moyenne' ? signe(v) : nombre(v)); relief.etiquettes({ choisi: e.lieu, texte: (d, i) => (i ? [d.nom, dire(e.mesure, i.v)] : [d.nom, t('pasDeMesure')]), court: (d, i) => f(i.v), halo: 'rgba(8, 24, 40, .8)' }); },
    toucher(x, y) { const d = relief.viser(x, y); return d && D.departements[d.code] ? { lieu: d } : null; },
  });
}
const dire = (mesure, v) => (mesure === 'moyenne' ? `${signe(v)} °C` : t('jours', v < 10 && v % 1 ? virgule(v) : nombre(v), v));

/* ---------- Ce que disent les graphes ---------- */
function paroles(e) {
  const a = an(e), m = e.mesure, l = e.lieu, f = l && D.departements[l.code], v = valeur(l, m, a), fini = a === D.fin && !e.intro, ou = l ? Dans(l) : t('enFrance');
  if (e.intro) return { titre: t('titre'), phrase: t('aide', D.debut) };
  const classement = (x) => 1 + suite(l, m).filter((q) => q !== null && q > x).length, suivies = suite(l, m).filter((q) => q !== null).length;
  if (e.vue === 'carte') {
    const lus = departements.filter((d) => D.departements[d.code] && valeur(d, m, a) !== null).map((d) => [d, valeur(d, m, a)]).sort((x, y) => y[1] - x[1]), haut = lus[0], bas = lus.at(-1), chauds = lus.filter((q) => q[1] > 0).length;
    const reperes = [{ v: dire(m, haut[1]), l: t('leMax', haut[0].nom) }, { v: dire(m, bas[1]), l: t('leMin', bas[0].nom) }, { v: dire(m, moyenne(lus.map((q) => q[1]))), l: t('enMoyenne') }];
    const titre = l ? (v === null ? t('rien', ou, a) : t(`carteLieu_${m}`, ou, a, dire(m, v))) : m === 'moyenne' ? t('carte_moyenne', a, chauds, lus.length) : t(`carte_${m}`, a, nombre(bas[1]), nombre(haut[1]));
    return { titre, constat: true, phrase: [t(`carteAide_${m}`), fini ? t('partielle', a, D.jour) : ''].join(' '), reperes };
  }
  if (v === null) return { titre: t('rien', ou, a), constat: true, phrase: t('rienAide'), reperes: [] };
  if (m === 'moyenne') {
    const r = classement(v), dix = suite(l, m).map((q, i) => [q, D.debut + i]).filter((q) => q[0] !== null).sort((x, y) => y[0] - x[0]).slice(0, 10).map((q) => q[1]);
    const reperes = [f ? { v: `${virgule(f.normale / 100 + v)} °C`, l: t('moyenneDe', a) } : { v: dire(m, v), l: t('ecartDe', a) }, { v: rang(r, true), l: t('rangSur', suivies) }, a === D.fin ? { v: dire(m, recentes(l, m)), l: t('dixDernieres') } : { v: dire(m, valeur(l, m, D.fin)), l: t('ecartDe', D.fin) }];
    if (!l && fini) reperes[1] = { v: String(Math.min(...dix)), l: t('dixPlusChaudes') };
    const pire = f && moisLePlus(l.code, a); return { titre: t('constat', ou, a, signe(v)), constat: true, phrase: [fini ? t('partielle', a, D.jour) : '', pire ? t('moisPlus', t('mois')[pire[0]], signe(pire[1])) : '', f ? station(f, m) : t('fil')].filter(Boolean).join(' '), reperes };
  }
  const s = suite(l, m), iMax = s.indexOf(maximum(l, m)); return { titre: t(`constat_${m}`, ou, a, dire(m, v)), constat: true, phrase: [fini ? t('partielle', a, D.jour) : '', f ? station(f, m) : t('francePleine', D.pleines)].filter(Boolean).join(' '), reperes: [{ v: virgule(reference(l, m)), l: t('parAn', '1961-1990') }, { v: virgule(recentes(l, m)), l: t('parAn', `${D.fin - 9}-${D.fin}`) }, { v: nombre(s[iMax]), l: t('record', D.debut + iMax) }] };
}
const station = (f, m) => { const s = f[m === 'moyenne' ? 'temperature' : 'jours']; return t('station', s.nom, s.altitude, s.voisin); };
/** Le mois le plus éloigné de sa normale. */
function moisLePlus(code, a) { const j = mois?.[code], l = j?.mois[a]; if (!l) return null; let r = null; l.forEach((v, i) => { if (v === null || (a === D.fin && i === 11)) return; const x = (v - j.normale[i]) / 10; if (!r || Math.abs(x) > Math.abs(r[1])) r = [i, x]; }); return r; }

lancer({
  nom: 'climat', depart: { mesure: 'moyenne' }, vues: { spirale, carte }, intro: true, recadrerALaFin: true, garder: (d) => !!D.departements[d.code],
  rendu: { champ: 30, ombres: true, encre: '#ffffff', halo: 'rgba(8, 26, 44, .82)' },
  async charger() { await charger(); preparerVues(); },
  eclairer() { eclairer({ soleil: [4.4, 4.2, -1.2], force: 3.1, ambiance: 0.8, etendue: 2.3, flou: 4, ombre: 0.5, rebond: 1.7, sous: 0xb9cfe6 }); scene.add(sol(0, 0.34, 0x001022)); },
  avantLieu: async (l) => { if (l && !mois) { try { mois = await fetch('donnees/mois.json').then((r) => r.json()); } catch { /* les phrases se passent des mois */ } } },
  temps: (e) => ({ debut: D.debut, fin: D.fin, pas: 1, vitesse: e.intro ? 17 : e.vue === 'carte' ? 6 : 4, lire: (x) => String(Math.round(x)) }),
  options: (e, app) => [Object.keys(MESURES).map((m) => ({ texte: t(`m_${m}`), actif: e.mesure === m, action: () => { e.mesure = m; app.actualiser(); } }))],
  rail(p, l, h, e) { const s = suite(e.lieu, e.mesure), n = s.length; s.forEach((v, i) => { p.fillStyle = v === null ? 'rgba(255, 255, 255, .08)' : css(MESURES[e.mesure].couleur(v)); p.fillRect((i / n) * l, 0, l / n + 0.6, h); }); },
  paroles, methode: (fr) => methode(fr, D),
  textes: TEXTES,
});
