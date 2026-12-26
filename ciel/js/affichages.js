// Ce que montre le ciel : styles tout prêts, puis chaque réglage un par un. Et « À propos ».
import { h, ico, segments, interrupteur } from './dom.js';
import { E, REGLAGES, garder } from './etat.js';
import { QUALITES } from './voute.js';
import { V, rouge } from './ciel.js';
import { montrer, ouvrir, confirmer, rafraichir } from './coquille.js';
const STYLES = { // réglages groupés
  guide: ['Guide', 'Noms, traits, dessin au centre', 'constellation', { traits: 1, dessins: 1, nomsEtoiles: 1, nomsConst: 1, objets: 1, grille: 0, equateur: 0, ecliptique: 0, frontieres: 0, jourEtoile: 1 }],
  reel: ['Comme en vrai', 'Rien que le ciel', 'oeil', { traits: 0, dessins: 0, nomsEtoiles: 0, nomsConst: 0, objets: 0, grille: 0, equateur: 0, ecliptique: 0, frontieres: 0, jourEtoile: 0 }],
  legendes: ['Légendes', 'Tous les dessins à la fois', 'etoile', { traits: 1, dessins: 2, nomsEtoiles: 0, nomsConst: 1, objets: 0, grille: 0, equateur: 0, ecliptique: 0, frontieres: 0, jourEtoile: 1 }],
  astronome: ['Astronome', 'Grilles, frontières, objets', 'boussole', { traits: 1, dessins: 0, nomsEtoiles: 1, nomsConst: 1, objets: 1, grille: 1, equateur: 1, ecliptique: 1, frontieres: 1, jourEtoile: 1 }] };
const actif = () => Object.keys(STYLES).find((k) => Object.entries(STYLES[k][3]).every(([a, b]) => E.reglages[a] === b));
const regler = (o) => { Object.assign(E.reglages, o); garder('reglages'); V.sale = true; };
export function ecranAffichages(_, garderPlace) {
  const r = E.reglages, a = actif(), oui = (k, t, s) => h('li', interrupteur(t, !!r[k], (v) => { regler({ [k]: v ? 1 : 0 }); if (k === 'rouge') rouge(); }, s));
  montrer({ titre: 'Affichages', garder: garderPlace, pos: 'mi', corps: [
    h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:9px' }, Object.entries(STYLES).map(([k, [n, d, i, o]]) => h('button.carte', { 'aria-pressed': String(a === k), style: `text-align:left;gap:4px;align-content:start;border:2px solid ${a === k ? 'var(--or)' : 'transparent'}`, onclick: () => { regler(o); rafraichir(); } }, ico(i), h('b', { style: 'font-weight:620;line-height:1.15' }, n), h('span.note', { style: 'font-size:14.5px;line-height:1.2' }, d)))),
    h('ul.liste', oui('rouge', 'Mode rouge', 'Garde tes yeux habitués à la nuit')),
    h('div.section', h('h2', 'Ton ciel'), h('p.note', 'Plus il y a de lumières autour de toi, moins tu vois d’étoiles.'), segments(Object.entries(QUALITES).map(([k, [n]]) => [k, k === 'noir' ? 'Très noir' : n]), r.qualite, (v) => regler({ qualite: v }), 'Qualité du ciel')),
    h('div.section', h('h2', 'Dessins des constellations'), segments([[0, 'Aucun'], [1, 'Au centre'], [2, 'Tous']], r.dessins, (v) => { regler({ dessins: v }); }, 'Dessins')),
    h('div.section', h('h2', 'Dans le ciel'), h('ul.liste', oui('traits', 'Traits des constellations'), oui('nomsConst', 'Noms des constellations'), oui('nomsEtoiles', 'Noms des étoiles'), oui('objets', 'Galaxies, nébuleuses, amas'), oui('voie', 'Voie lactée'), oui('station', 'Station spatiale', 'Avec une connexion'), oui('jourEtoile', 'Étoiles visibles en plein jour'), oui('sol', 'Paysage', 'Sans lui, tu vois aussi le ciel sous tes pieds'))),
    h('div.section', h('h2', 'Repères'), h('ul.liste', oui('ecliptique', 'Chemin du Soleil', 'Les planètes restent près de cette ligne'), oui('grille', 'Hauteur et direction'), oui('equateur', 'Équateur du ciel'), oui('frontieres', 'Frontières des constellations'))),
    h('div.section', h('h2', 'Connexion'), h('ul.liste', oui('enLigne', 'Services en ligne', 'Nuages, passages de la station, photos')), h('p.note', 'Le reste marche sans réseau.')),
    h('button.btn', { onclick: () => ouvrir('apropos') }, ico('info'), 'Données, sources et crédits')] });
}
const lien = (t, u) => h('a.lien', { href: u, target: '_blank', rel: 'noopener' }, t);
export function ecranApropos() {
  montrer({ titre: 'Données et sources', pos: 'haut', corps: [
    h('div.section', h('h2', 'Tes données'), h('p', 'Ton lieu, ton carnet et tes réglages sont écrits dans ce navigateur, sur cet appareil. Il n’y a ni compte ni serveur. L’image de la caméra n’est ni gardée ni envoyée.'), h('p', 'Si « Services en ligne » est activé, l’application demande :'), h('ul', { style: 'padding-left:20px;display:grid;gap:6px' }, h('li', 'les nuages à Open-Meteo, avec ton lieu arrondi à 10 km environ ;'), h('li', 'la trajectoire de la station spatiale à CelesTrak, sans ton lieu ;'), h('li', 'une photo du ciel au Centre de données astronomiques de Strasbourg, seulement quand tu touches « Voir une vraie photo ».'))),
    h('div.section', h('h2', 'Précision'), h('p', 'Les positions sont calculées sur ton appareil. Celles des planètes sont justes à une minute d’arc près : trente fois moins que la largeur de la Lune. La boussole du téléphone, elle, peut se tromper de plusieurs degrés : c’est pour cela que tu peux la caler.')),
    h('div.section', h('h2', 'Sources'), h('ul', { style: 'padding-left:20px;display:grid;gap:7px' }, [
      ['Positions des astres : ', lien('Astronomy Engine', 'https://github.com/cosinekitty/astronomy'), ', Don Cross (MIT)'], ['Étoiles : catalogue HYG (CC BY-SA 4.0) ; Hipparcos, Tycho et Gaia (ESA), par Starplot'], ['Traits et dessins des constellations : ', lien('Stellarium', 'https://stellarium.org'), ' ; dessins de Johan Meuris (Free Art License)'], ['Frontières : d3-celestial, Olaf Frohn (BSD)'], ['Voie lactée : Kevin M. Loch, d’après Gaia (CC BY-SA 4.0)'], ['Lune et Terre : NASA. Vénus : NASA, USGS. Planètes et Soleil : ', lien('Solar System Scope', 'https://www.solarsystemscope.com/textures/'), ' (CC BY 4.0)'], ['Galaxies, nébuleuses, amas : OpenNGC et catalogue Messier'], ['Boussole : modèle magnétique mondial 2025 (NOAA)'], ['Villes : ', lien('GeoNames', 'https://www.geonames.org'), ' (CC BY 4.0)'], ['Nuages : ', lien('Open-Meteo', 'https://open-meteo.com'), ' (CC BY 4.0). Station : ', lien('CelesTrak', 'https://celestrak.org')], ['Photos : Digitized Sky Survey (STScI/NASA), CDS Strasbourg'], ['Affichage 3D : three.js (MIT). Police : Jost (OFL)']].map((x) => h('li', x)))),
    h('div.section', h('h2', 'Tout effacer'), h('button.btn.danger', { onclick: () => confirmer('Tout effacer ?', 'Ton lieu, ton carnet, tes scores et tes réglages seront supprimés de cet appareil. C’est définitif.', 'Tout effacer', () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('ciel:')) localStorage.removeItem(k); } catch {} location.reload(); }) }, ico('corbeille'), 'Effacer mes données'))] });
}
export { REGLAGES };
