// Les données : lecture des fichiers préparés par pipeline/, puis calculs faits une seule fois.

import { chargerTerritoires } from '../commun/territoires.js';

/** @typedef {{ i:number, nom:string, sexe:'f'|'m', cle:string, rang:number, anneeRang:number, total:number,
 *   sommet:number, anneeSommet:number, quart:number, milieu:number, troisQuarts:number, epoque:number, fidelite:number }} Prenom */

export const donnees = { debut: 1900, fin: 2025, annees: 126, infos: null, carte: null, prenoms: [], series: null, plafond: null };

/** Un tour complet de la galaxie vaut 130 ans : 2025 rejoint 1900 avec un petit vide entre les deux. */
export const TOUR = 130;

/** Enlève accents, tirets et majuscules, pour comparer ce qui est tapé avec les prénoms. */
export const simplifier = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase().replace(/[^a-z]+/g, ' ').trim();

const chiffre = (c) => (c < 58 ? c - 48 : c - 87); // '0'-'9' puis 'a'-'z'

/** Lit prenoms.txt : « Nom;sexe;rang;année du rang;naissances… » (voir pipeline.py, fonction serie). */
function lirePrenoms(octets) {
  const n = donnees.annees, lignes = octets.reduce((t, c) => t + (c === 10), 0);
  const series = new Uint16Array(lignes * n), prenoms = [], texte = new TextDecoder();
  let p = 0;
  for (let i = 0; i < lignes; i++) {
    const d = p;
    while (octets[p] !== 59) p++;
    const nom = texte.decode(octets.subarray(d, p)), sexe = octets[p + 1] === 102 ? 'f' : 'm';
    p += 3;
    const lire = () => { let v = 0; while (octets[p] !== 59 && octets[p] !== 44 && octets[p] !== 10) v = v * 36 + chiffre(octets[p++]); return v; };
    const rang = lire(); p++;
    const anneeRang = donnees.debut + lire();
    let a = 0;
    while (octets[p] !== 10) {
      p++; // le « ; » ou la « , » qui précède la valeur
      if (octets[p] === 46) { p++; a += lire(); } else series[i * n + a++] = lire();
    }
    p++;
    prenoms.push({ i, nom, sexe, cle: simplifier(nom), rang, anneeRang });
  }
  donnees.series = series; donnees.prenoms = prenoms;
}

/** Naissances d'un prénom une année donnée (l'Insee les arrondit au multiple de 5). */
export const naissances = (prenom, annee) => donnees.series[prenom.i * donnees.annees + annee - donnees.debut] * 5;

/** Naissances entre deux années, pour les animations. */
export function naissancesLisses(prenom, annee) {
  const a = Math.floor(annee), b = Math.min(donnees.fin, a + 1), k = annee - a;
  return naissances(prenom, a) * (1 - k) + naissances(prenom, b) * k;
}

/** Toutes les années d'un prénom. */
export const serie = (prenom) => Array.from({ length: donnees.annees }, (_, a) => naissances(prenom, donnees.debut + a));

/** Résume chaque prénom : total, sommet, années du milieu, époque et fidélité à cette époque. */
function resumer() {
  const { series, annees: n, debut, infos } = donnees;
  const cos = Float64Array.from({ length: n }, (_, a) => Math.cos((a / TOUR) * 2 * Math.PI)), sin = Float64Array.from({ length: n }, (_, a) => Math.sin((a / TOUR) * 2 * Math.PI));
  const plafond = new Float64Array(n);
  for (const p of donnees.prenoms) {
    const o = p.i * n, totaux = infos.totaux[p.sexe];
    let total = 0, sommet = 0, partMax = 0;
    for (let a = 0; a < n; a++) {
      const v = series[o + a]; total += v;
      if (v > sommet) { sommet = v; p.anneeSommet = debut + a; }
      if (v > plafond[a]) plafond[a] = v;
      partMax = Math.max(partMax, v / totaux[a]);
    }
    let cumul = 0, x = 0, y = 0, poids = 0;
    for (let a = 0; a < n; a++) {
      const v = series[o + a]; if (!v) continue;
      cumul += v;
      if (!p.quart && cumul >= total * 0.25) p.quart = debut + a;
      if (!p.milieu && cumul >= total * 0.5) p.milieu = debut + a;
      if (!p.troisQuarts && cumul >= total * 0.75) p.troisQuarts = debut + a;
      const part = v / totaux[a] / partMax, w = part * part; // les années de succès comptent plus que les autres
      x += w * cos[a]; y += w * sin[a]; poids += w;
    }
    p.total = total * 5; p.sommet = sommet * 5;
    // Moyenne circulaire : la direction donne l'époque, la longueur dit si le prénom y est resté fidèle.
    p.epoque = debut + (((Math.atan2(y, x) / (2 * Math.PI)) * TOUR) + TOUR) % TOUR;
    p.fidelite = Math.hypot(x, y) / poids;
  }
  donnees.plafond = plafond.map((v) => v * 5);
}

/** Télécharge un fichier en annonçant sa progression. */
async function telecharger(url, avance) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
  if (!r.body?.getReader) return new Uint8Array(await r.arrayBuffer());
  const morceaux = [], lecteur = r.body.getReader(); let recu = 0;
  for (;;) { const { done, value } = await lecteur.read(); if (done) break; morceaux.push(value); recu += value.length; avance?.(recu); }
  const tout = new Uint8Array(recu); let o = 0; for (const m of morceaux) { tout.set(m, o); o += m.length; } return tout;
}

export async function charger(avance) {
  const [infos, octets] = await Promise.all([fetch('donnees/infos.json').then((r) => r.json()), telecharger('donnees/prenoms.txt', avance)]);
  Object.assign(donnees, { infos, debut: infos.debut, fin: infos.fin, annees: infos.fin - infos.debut + 1 });
  lirePrenoms(octets); resumer();
}

/** La carte et les contours des départements ne sont chargés que si on ouvre la carte. */
export async function chargerCarte() { if (!donnees.carte) { const [c] = await Promise.all([fetch('donnees/carte.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), chargerTerritoires()]); donnees.carte = c; } return donnees.carte; }

const lettres = new Map();
/** Naissances d'un prénom par décennie et par département, ou null s'il est trop rare pour avoir sa carte. */
export async function departements(prenom) {
  const lettre = prenom.nom.normalize('NFD')[0].toLowerCase();
  if (!lettres.has(lettre)) lettres.set(lettre, fetch(`donnees/departements/${lettre}.txt`).then((r) => (r.ok ? r.text() : '')));
  const ligne = (await lettres.get(lettre)).split('\n').find((l) => l.startsWith(`${prenom.nom};${prenom.sexe};`));
  if (!ligne) return null;
  const decennies = {};
  for (const bloc of ligne.split(';').slice(2)) { const [d, valeurs] = bloc.split(':'); decennies[parseInt(d, 36)] = Object.fromEntries(valeurs.split(' ').map((v) => v.split('.').map((x) => parseInt(x, 36))).map(([k, v]) => [k, v * 5])); }
  return decennies;
}

const classements = new Map();
/** Les prénoms d'une année, du plus donné au moins donné. sexe : 'f', 'm' ou '' pour les deux. */
export function classement(annee, sexe = '') {
  const cle = `${annee}${sexe}`; if (classements.has(cle)) return classements.get(cle);
  const { series, annees: n, debut } = donnees, a = annee - debut, l = [];
  for (const p of donnees.prenoms) if ((!sexe || p.sexe === sexe) && series[p.i * n + a]) l.push(p);
  l.sort((p, q) => series[q.i * n + a] - series[p.i * n + a] || p.i - q.i);
  if (classements.size > 60) classements.delete(classements.keys().next().value);
  classements.set(cle, l); return l;
}

/** Nombre de naissances d'une année, pour un sexe ou pour les deux. */
export const totalAnnee = (annee, sexe = '') => (sexe ? [sexe] : ['f', 'm']).reduce((t, s) => t + donnees.infos.totaux[s][annee - donnees.debut], 0);

/** Cherche ce qui est tapé : d'abord le prénom exact, puis ceux qui commencent pareil, les plus donnés en tête. */
export function chercher(texte, max = 5) {
  const t = simplifier(texte); if (!t) return [];
  const exacts = [], debuts = [];
  for (const p of donnees.prenoms) { if (p.cle === t) exacts.push(p); else if (debuts.length < max && p.cle.startsWith(t)) debuts.push(p); }
  return [...exacts, ...debuts].slice(0, Math.max(max, exacts.length));
}

/** Retrouve un prénom à partir de son adresse (« kris-m »). */
export const parAdresse = (a) => { const m = /^(.+)-([fm])$/.exec(decodeURIComponent(a || '')); return (m && donnees.prenoms.find((p) => p.sexe === m[2] && adresse(p) === `${m[1]}-${m[2]}`)) || null; };
export const adresse = (p) => `${p.nom.toLowerCase().replace(/\s+/g, '_')}-${p.sexe}`;

const RANG_CONNU = 260; // choix : on ne compare qu'à des prénoms qui sont entrés un jour dans les 260 premiers
/** Les prénoms dont la courbe ressemble le plus à celle-ci. */
export function proches(prenom, max = 7) {
  const n = donnees.annees, profil = (p) => { const v = new Float64Array(n); let l = 0; for (let a = 0; a < n; a++) { const x = Math.sqrt(donnees.series[p.i * n + a] / donnees.infos.totaux[p.sexe][a]); v[a] = x; l += x * x; } l = Math.sqrt(l) || 1; return v.map((x) => x / l); };
  const moi = profil(prenom), l = [];
  for (const p of donnees.prenoms) { if (p === prenom || p.cle === prenom.cle || !p.rang || p.rang > RANG_CONNU) continue; const v = p.profil ??= profil(p); let s = 0; for (let a = 0; a < n; a++) s += v[a] * moi[a]; l.push([s, p]); }
  return l.sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1]);
}
