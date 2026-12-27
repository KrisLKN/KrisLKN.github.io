// Le relief du chômage : les données, ce qu'on en dit, et les deux vues.
import { lancer } from '../commun/application.js';
import { creerCarte } from '../commun/carte.js';
import { eclairer, sol, scene, limites, mouvement } from '../commun/scene.js';
import { t, virgule, pourcent, rang, echelle, css } from '../commun/outils.js';
import { departements, Dans } from '../commun/territoires.js';
import { creerRelief, PALIERS } from './relief.js';
import { methode } from './methode.js';
import { TEXTES } from './textes.js';

let D = null, N = 0, classes = []; const S = {}; // S : une suite de taux par zone, un trimestre par case (null avant la première mesure)
const teinte = echelle([...PALIERS, [28, '#ffffff']]), an = (q) => D.debut + Math.floor(q / 4), trim = (q) => (Math.round(q) % 4) + 1;
const quand = (q) => t('trimestre', trim(q), an(Math.round(q)));

async function charger() {
  D = await fetch('donnees/chomage.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); N = (D.fin[0] - D.debut) * 4 + D.fin[1];
  for (const [z, s] of Object.entries(D.zones)) { const o = (s.debut - D.debut) * 4; S[z] = Array.from({ length: N }, (_, q) => (q < o ? null : s.taux[q - o] / 10)); }
  const moyenne = (l) => l.reduce((a, b) => a + b, 0) / l.length; classes = departements.filter((d) => D.zones[d.code]?.debut === D.debut).map((d) => ({ d, m: moyenne(S[d.code]) })).sort((a, b) => a.m - b.m).map((x) => x.d);
}
const suite = (l) => S[l ? l.code : 'metropole'];
const extremes = (s) => { let a = null, b = null; s.forEach((v, q) => { if (v === null) return; if (a === null || v > s[a]) a = q; if (b === null || v < s[b]) b = q; }); return [a, b]; };
/** Du plus bas au plus haut, tous les départements mesurés ce trimestre. */
const ordre = (q) => departements.filter((d) => S[d.code]?.[q] != null).map((d) => [d, S[d.code][q]]).sort((a, b) => a[1] - b[1]);

const relief = {}, carte = {}; let massif = null, france = null;
function preparerVues() {
  massif = creerRelief({ lignes: classes.map((d) => S[d.code]), n: N, annee: an });
  let r = 0, q = 0; classes.forEach((d, i) => S[d.code].forEach((v, k) => { if (v > S[classes[r].code][q]) { r = i; q = k; } })); const sommet = () => ({ r, q, texte: `${pourcent(S[classes[r].code][q])}, ${classes[r].nom}, ${an(q)}` });
  Object.assign(relief, massif, {
    regler: (e) => massif.regler(e, { valeurs: suite(e.lieu), rang: e.lieu ? classes.indexOf(e.lieu) : -1, titre: e.lieu ? e.lieu.nom : 'France' }),
    etiquettes: (e) => { const v = suite(e.lieu)[Math.round(e.temps)]; massif.etiquettes(e, { valeur: v === null ? t('pasEncore') : pourcent(v), sommet: sommet() }); },
    toucher: (x, y) => { const c = massif.toucher(x, y); return c ? { lieu: classes[c.rang], temps: c.q } : null; },
  });
  Object.assign(carte, {
    creer() { france = creerCarte({ garder: (d) => !!D.zones[d.code], socle: 0.03, haut: 0.36, neutre: [0.86, 0.9, 0.91], trait: 0x5a3b22, opaciteTrait: 0.42, accent: 0xcf1f2b, flanc: 0.7 }); carte.groupe = france.groupe; },
    cadre() { Object.assign(limites, { elMin: 0.25, elMax: 1.5, azMin: -0.9, azMax: 0.9, zoomMin: 0.16, zoomMax: 1.5 }); mouvement.tourne = mouvement.balance = 0; return france.cadre; },
    regler(e) { const a = Math.floor(e.temps), b = Math.min(N - 1, a + 1), k = e.temps - a; france.regler((d) => { const s = S[d.code]; if (!s || s[a] === null) return null; const v = s[a] + (s[b] - s[a]) * k; return { v, h: Math.max(0, (v - 3) / 13), couleur: teinte(v) }; }, e.lieu); },
    presence(p) { carte.p = p; france.groupe.visible = p > 0.001; }, image(dt) { france.image(dt, carte.p); },
    etiquettes(e) { france.etiquettes({ choisi: e.lieu, texte: (d, i) => [d.nom, i ? pourcent(i.v) : t('pasEncore')], court: (d, i) => virgule(i.v), halo: 'rgba(255, 252, 244, .9)' }); },
    toucher(x, y) { const d = france.viser(x, y); return d && D.zones[d.code] ? { lieu: d } : null; },
  });
}

function paroles(e) {
  if (e.intro) return { titre: t('titre'), phrase: t('aide', D.debut, D.fin[0]) };
  const q = Math.round(e.temps), l = e.lieu, s = suite(l), v = s[q], o = ordre(q), haut = o.at(-1), bas = o[0], metro = S.metropole[q], [a, b] = extremes(s);
  if (e.vue === 'carte' && !l) return { titre: t('carte', quand(q), virgule(bas[1]), pourcent(haut[1])), constat: true, phrase: t('carteAide'), reperes: [{ v: pourcent(haut[1]), l: t('leMax', haut[0].nom) }, { v: pourcent(bas[1]), l: t('leMin', bas[0].nom) }, { v: pourcent(metro), l: t('enMetropole') }] };
  if (v === null) return { titre: t('pasDeMesure', Dans(l), quand(q)), constat: true, phrase: t('depuis', D.zones[l.code].debut), reperes: [] };
  const reperes = [{ v: pourcent(s[a]), l: t('sommet', quand(a)) }, { v: pourcent(s[b]), l: t('creux', quand(b)) }, l ? { v: rang(o.findIndex((x) => x[0] === l) + 1), l: t('rang', o.length) } : { v: pourcent(haut[1]), l: t('leMax', haut[0].nom) }];
  return { titre: l ? t('constatLieu', Dans(l), pourcent(v), quand(q)) : t('constat', quand(q), pourcent(v)), constat: true, phrase: e.vue === 'carte' ? t('carteAide') : t(l ? 'reliefLieu' : 'reliefAide'), reperes };
}

lancer({
  nom: 'chomage', vues: { relief, carte }, intro: true, garder: (d) => !!D.zones[d.code],
  rendu: { champ: 30, ombres: true, encre: '#17262c', halo: 'rgba(255, 255, 255, .88)', police: 'Barlow, Geist, system-ui, sans-serif' },
  async charger() { await charger(); preparerVues(); },
  eclairer() { eclairer({ soleil: [-3.6, 3.4, 2.2], force: 2.5, ambiance: 0.5, etendue: 2.3, flou: 4, ombre: 0.8, rebond: 0.5, sous: 0xd9e6ea }); scene.add(sol(0, 0.2, 0x1f3b46)); },
  temps: (e) => ({ debut: 0, fin: N - 1, pas: 1, vitesse: e.intro ? 34 : 11, lire: (x) => t('court', trim(x), an(Math.round(x))) }),
  rail(p, l, h, e) { const s = suite(e.lieu); p.fillStyle = '#dbe8ec'; p.fillRect(0, 0, l, h); const max = Math.max(...s.filter((v) => v !== null)) * 1.12; for (let x = 0; x < l; x++) { const v = s[Math.min(N - 1, Math.floor((x / l) * N))]; if (v === null) continue; const y = h - (v / max) * h; p.fillStyle = css(teinte(v).map((c) => c * 0.94)); p.fillRect(x, y, 1.2, h - y); p.fillStyle = '#7a4a2a'; p.fillRect(x, y - 1, 1.2, 1.8); } },
  paroles, methode: (fr) => methode(fr, D, N),
  textes: TEXTES,
});
