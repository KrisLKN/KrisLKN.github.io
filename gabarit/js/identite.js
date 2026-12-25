// Morceaux d'écran partagés par l'entrée et « Mon compte » : code, code de secours, confidentialité.
import { h, telecharger } from './dom.js';
import { REGLES_CODE, defautCode } from './coffre.js';

export const TEINTES = ['#ffd21f', '#f0a39a', '#a9d3b9', '#b9c8ee', '#e4c9a2', '#d9b8e3'];
export const pastille = (c, classe = '') => h(`span.pastille${classe}`, { 'aria-hidden': 'true', style: `background:${TEINTES[[...c.id].reduce((a, x) => a + x.charCodeAt(0), 0) % TEINTES.length]}` }, ([...(c.nom.trim() || 'M')][0]).toUpperCase());
// Champ masqué avec bouton pour voir ce qu'on tape.
export function champCode(titre, neuf, auto) {
  const i = h('input', { type: 'password', autocomplete: neuf ? 'new-password' : 'current-password', maxlength: 100, autocapitalize: 'off', spellcheck: 'false' }), b = h('button.btn', { 'aria-pressed': 'false', onclick: () => { const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Cacher' : 'Voir'; b.setAttribute('aria-pressed', String(v)); } }, 'Voir');
  const l = h('label', titre, h('div.ligne', i, b));
  l.champ = i;
  if (auto) setTimeout(() => i.focus(), 60);
  return l;
}
export const erreur = () => { const e = h('p.alerte', { hidden: true, role: 'alert' }); e.dit = (t) => { e.textContent = t; e.hidden = !t; }; return e; };
// Deux champs pour choisir un code. lire() renvoie le code, ou null en affichant ce qui ne va pas.
export function nouveauCode(err, nom, titre = 'Code secret') {
  const a = champCode(titre, true), b = champCode('Répète le code', true);
  return { champs: [a, b, h('p.note.petit', `Au moins ${REGLES_CODE.min} caractères, chiffres ou lettres. Un code court arrête un curieux. Une phrase de plusieurs mots protège vraiment.`)], lire: () => { const v = a.champ.value, d = defautCode(v, nom?.() || ''); if (d) { err.dit(d); return null; } if (v !== b.champ.value) { err.dit('Les deux codes sont différents.'); return null; } return v; } };
}
// Pendant le calcul du code (volontairement lent), le bouton le dit.
export async function occupe(bouton, texte, f) { const t = bouton.textContent; bouton.disabled = true; bouton.textContent = texte; await new Promise((ok) => setTimeout(ok, 30)); try { return await f(); } finally { bouton.disabled = false; bouton.textContent = t; } }
export function ecranSecours(code, nom, suite) {
  const copier = h('button.btn', { onclick: async () => { try { await navigator.clipboard.writeText(code); copier.textContent = 'Copié'; } catch { copier.textContent = 'Copie impossible'; } } }, 'Copier');
  return [h('h1', 'Ton code de secours'), h('p', 'Garde-le ailleurs que sur ce téléphone. C’est le seul moyen de retrouver tes données si tu oublies ton code. Il ne sera plus affiché.'), h('p.secours', code.split('-').map((x) => h('span', x))),
    h('div.ligne', copier, h('button.btn', { onclick: () => telecharger('gabarit-code-de-secours.txt', `Gabarit, profil « ${nom} »\nCode de secours : ${code}\n`, 'text/plain') }, 'Enregistrer')), h('button.btn.fort', { onclick: suite }, 'C’est noté, continuer')];
}
export const confidentialite = () => [
  h('h2', 'Sur ton téléphone'), h('p', 'Ton prénom, tes mesures, séances, photos et repas sont gardés dans ce navigateur. Gabarit n’a pas de serveur, pas de publicité et pas de mesure d’audience.'),
  h('h2', 'Ce qui sort du téléphone'), h('ul.points', h('li', 'Quand tu scannes un produit, le numéro du code-barres part chez Open Food Facts.'), h('li', 'Le site est hébergé par GitHub, qui voit ton adresse IP comme tout hébergeur.'), h('li', 'Les fichiers que tu partages ou enregistres toi-même.')),
  h('h2', 'Caméra et position'), h('p', 'Les images et la position sont traitées sur le téléphone. Ni la vidéo ni le trajet ne sont gardés.'),
  h('h2', 'Le code secret'), h('p', 'Avec un code, tes données sont chiffrées. Sans ce code ni le code de secours, personne ne peut les relire, pas même l’auteur du site. Le prénom reste visible sur l’écran de connexion.'),
  h('h2', 'Effacer'), h('p', 'Supprimer un profil efface toutes ses données de ce téléphone. Vider les données du navigateur les efface aussi.'),
  h('h2', 'Santé'), h('p', 'Gabarit donne des repères d’entraînement et de nutrition. Ce n’est pas un avis médical : en cas de douleur, de grossesse, de maladie ou de doute, demande à un professionnel.')];
