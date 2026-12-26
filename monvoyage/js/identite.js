// Morceaux d'écran partagés par l'entrée et « Mon compte » : code, code de secours, confidentialité.
import { h, telecharger } from './dom.js';
import { REGLES_CODE, defautCode } from './coffre.js';

export const TEINTES = ['#ffb39e', '#9fdcd4', '#f7d774', '#b9cdf4', '#d9c1ec', '#f3b6cb'];
export const pastille = (c, classe = '') => h(`span.pastille${classe}`, { 'aria-hidden': 'true', style: `background:${TEINTES[[...c.id].reduce((a, x) => a + x.charCodeAt(0), 0) % TEINTES.length]}` }, ([...(c.nom.trim() || 'M')][0]).toUpperCase());
// Champ masqué avec bouton pour voir ce qu'on tape.
export function champCode(titre, neuf, auto) {
  const i = h('input', { type: 'password', autocomplete: neuf ? 'new-password' : 'current-password', maxlength: 100, autocapitalize: 'off', spellcheck: 'false' }), b = h('button.btn', { 'aria-pressed': 'false', onclick: () => { const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Cacher' : 'Voir'; b.setAttribute('aria-pressed', String(v)); } }, 'Voir');
  const l = h('label.champ', titre, h('div.ligne.serre.nowrap', i, b));
  l.champ = i;
  if (auto) setTimeout(() => i.focus(), 60);
  return l;
}
export const erreur = () => { const e = h('p.alerte', { hidden: true, role: 'alert' }); e.dit = (t) => { e.textContent = t; e.hidden = !t; }; return e; };
// Deux champs pour choisir un code. lire() renvoie le code, ou null en affichant ce qui ne va pas.
export function nouveauCode(err, nom, titre = 'Code secret') {
  const a = champCode(titre, true), b = champCode('Répète le code', true);
  return { champs: [a, b, h('p.note', `Au moins ${REGLES_CODE.min} caractères, chiffres ou lettres. Un code court arrête un curieux. Une phrase de plusieurs mots protège vraiment.`)], lire: () => { const v = a.champ.value, d = defautCode(v, nom?.() || ''); if (d) { err.dit(d); return null; } if (v !== b.champ.value) { err.dit('Les deux codes sont différents.'); return null; } return v; } };
}
// Pendant le calcul du code (volontairement lent), le bouton le dit.
export async function occupe(bouton, texte, f) { const t = bouton.textContent; bouton.disabled = true; bouton.textContent = texte; await new Promise((ok) => setTimeout(ok, 30)); try { return await f(); } finally { bouton.disabled = false; bouton.textContent = t; } }
export function ecranSecours(code, nom, suite, titre = true) {
  const copier = h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(code); copier.textContent = 'Copié'; } catch { copier.textContent = 'Copie impossible'; } } }, 'Copier');
  return [titre ? h('h1', 'Ton code de secours') : null, h('p', 'Garde-le ailleurs que sur ce téléphone. C’est le seul moyen de retrouver tes données si tu oublies ton code. Il ne sera plus affiché.'), h('p.secours', code.split('-').map((x) => h('span', x))),
    h('div.ligne', copier, h('button.btn', { onclick: () => telecharger('monvoyage-code-de-secours.txt', `MonVoyage, profil « ${nom} »\nCode de secours : ${code}\n`, 'text/plain') }, 'Enregistrer')), h('button.btn.fort', { onclick: suite }, 'C’est noté, continuer')];
}
// Ce qui sort du téléphone, service par service. Cette liste suit la liste d'adresses autorisées dans index.html.
const SORTIES = [['Recherche en ligne', 'le texte que tu valides', 'Nominatim, OpenStreetMap'], ['Autour d’un lieu et maquette du quartier', 'la position du lieu affiché', 'Overpass : private.coffee ou dresel.systems'], ['Météo et climat', 'la position du lieu affiché', 'Open-Meteo'], ['Description et photos', 'le nom et la position du lieu', 'Wikipédia et Wikimedia Commons'], ['Monnaies', 'rien de toi : une table de taux est chargée', 'ExchangeRate-API'], ['Survol et vue satellite de près', 'la zone affichée ou survolée', 'EOX, Terrain Tiles (Amazon S3) et NASA GIBS']];
export const confidentialite = () => [
  h('div.section', h('h2', 'Sur ton téléphone'), h('p', 'Tes voyages, photos, dépenses et notes sont gardés dans ce navigateur. MonVoyage n’a pas de serveur, pas de compte en ligne, pas de publicité et pas de mesure d’audience.')),
  h('div.section', h('h2', 'Ce qui sort du téléphone'), h('p', 'Seulement quand tu ouvres l’écran qui en a besoin. Chaque service voit aussi ton adresse IP.'), h('ul.liste', SORTIES.map(([a, b, c]) => h('li', h('div.rang', h('span.large', h('b', a), h('small', `${b[0].toUpperCase()}${b.slice(1)}. Service : ${c}.`)))))), h('p.note', 'Le site est hébergé par GitHub. Tu peux couper tous ces services dans Mon compte : le globe, la recherche des villes et ton voyage marchent sans eux.')),
  h('div.section', h('h2', 'Ta position'), h('p', 'Elle sert à te placer sur le globe et n’est pas gardée. Si tu demandes ce qu’il y a autour de toi, elle est envoyée au service Overpass, arrondie à une centaine de mètres.')),
  h('div.section', h('h2', 'Tes photos'), h('p', 'La date et la position sont lues sur le téléphone. Les photos ne sont jamais envoyées.')),
  h('div.section', h('h2', 'Le code secret'), h('p', 'Avec un code, tes données sont chiffrées. Sans ce code ni le code de secours, personne ne peut les relire, pas même l’auteur du site. Le prénom reste visible sur l’écran de connexion.')),
  h('div.section', h('h2', 'Effacer'), h('p', 'Supprimer un profil efface toutes ses données de ce téléphone. Vider les données du navigateur les efface aussi. Sur iPhone et iPad, Safari peut effacer les données d’un site non installé après sept jours d’utilisation sans y revenir : installe l’application ou enregistre une sauvegarde.'))];
