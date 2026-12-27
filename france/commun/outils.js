// Langue, nombres et petits textes partagés par les cinq projets.
let langue = 'fr';
export const enFrancais = () => langue === 'fr';
export function choisirLangue(l) { langue = l === 'fr' ? 'fr' : 'en'; document.documentElement.lang = langue; try { localStorage.setItem('france-langue', langue); } catch { /* sans mémoire */ } }
/** La langue déjà choisie, sinon celle du téléphone. */
export function langueDuTelephone() { try { return new URLSearchParams(location.search).get('lang') || localStorage.getItem('france-langue') || (navigator.language || 'fr').slice(0, 2); } catch { return 'fr'; } }

const region = () => (langue === 'fr' ? 'fr-FR' : 'en-GB');
export const nombre = (n) => Math.round(n).toLocaleString(region());
export const virgule = (n, d = 1) => n.toLocaleString(region(), { minimumFractionDigits: d, maximumFractionDigits: d });
/** Un écart garde toujours son signe : +1,2 ou −0,4. */
export const signe = (n, d = 1) => `${n >= 0 ? '+' : '−'}${virgule(Math.abs(n), d)}`;
export const pourcent = (n, d = 1) => (langue === 'fr' ? `${virgule(n, d)} %` : `${virgule(n, d)}%`);
export function rang(n, feminin = false) {
  if (langue === 'fr') return n === 1 ? (feminin ? '1re' : '1er') : `${nombre(n)}e`;
  const u = n % 10, d = n % 100; return `${nombre(n)}${d > 10 && d < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][u] || 'th'}`;
}
/** « Marie, Jean et Paul » */
export const enumerer = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${langue === 'fr' ? 'et' : 'and'} ${l.at(-1)}`);
/** Enlève accents, tirets et majuscules, pour comparer ce qui est tapé avec les noms. */
export const simplifier = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const TEXTES = {
  fr: {
    lire: 'Lire', pause: 'Pause', fermer: 'Fermer', methode: 'Comment c’est fait', partager: 'Partager en image', langue: 'EN', langueAria: 'Read this page in English', tous: 'Les autres projets',
    effacer: 'Revenir à la France', loupe: 'Paris, vu de près', scene: 'Graphe en 3D. Fais glisser ou utilise les flèches pour tourner.', vues: 'Les vues', recherche: 'Chercher un lieu', panne: 'Les données n’ont pas pu se charger. Recharge la page.', sans3d: 'La 3D n’est pas disponible sur cet appareil.',
    inconnu: 'Aucun département ni aucune grande ville ne commence comme ça. Essaie avec un numéro, comme 59.', chercher: 'Ta ville ou ton département',
  },
  en: {
    lire: 'Play', pause: 'Pause', fermer: 'Close', methode: 'How it is made', partager: 'Share as an image', langue: 'FR', langueAria: 'Lire cette page en français', tous: 'The other projects',
    effacer: 'Back to all of France', loupe: 'Paris, close up', scene: '3D chart. Drag or use the arrow keys to turn it.', vues: 'Views', recherche: 'Search a place', panne: 'The data could not be loaded. Please reload the page.', sans3d: '3D is not available on this device.',
    inconnu: 'No department or large city starts like this. Try a number, such as 59.', chercher: 'Your city or department',
  },
};
/** Ajoute les textes d'un projet à ceux qui sont communs. */
export function ajouterTextes(t) { Object.assign(TEXTES.fr, t.fr); Object.assign(TEXTES.en, t.en); }
/** Texte courant : t('titre') ou t('sommet', 120, 1991). */
export const t = (cle, ...v) => { const x = TEXTES[langue][cle] ?? TEXTES.fr[cle]; return typeof x === 'function' ? x(...v) : x; };

const chiffre = (c) => (c < 58 ? c - 48 : c - 87); // '0'-'9' puis 'a'-'z'
/** Lit une suite écrite par construire.py : des nombres en base 36, « .3 » pour trois zéros de suite. */
export function lireSuite(texte, longueur) {
  const v = new Float64Array(longueur); let p = 0, a = 0; const n = texte.length;
  const lire = () => { let x = 0; while (p < n && texte.charCodeAt(p) !== 44) x = x * 36 + chiffre(texte.charCodeAt(p++)); p++; return x; };
  while (p < n && a < longueur) { if (texte.charCodeAt(p) === 46) { p++; a += lire(); } else v[a++] = lire(); }
  return v;
}

/** Garde un nombre et son unité sur la même ligne. */
export const insecable = (texte) => texte.replace(/ (?=[%‰°:;?!»])/g, '\u00a0').replace(/(\d) (?=(jours?|ans|sur|m|voitures?|personnes|cars?|days?)\b)/g, '$1\u00a0');

/* ---------- Couleurs ---------- */
export const hexa = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const css = (c, opacite = 1) => `rgba(${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(', ')}, ${opacite})`;
/** La même couleur, en lumière linéaire, comme la veulent les matériaux éclairés. */
export const lineaire = (c) => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
/** Une couleur dans une échelle [[valeur, '#rrggbb'], …], avec un passage progressif. */
export function echelle(paliers) {
  const p = paliers.map(([x, h]) => [x, hexa(h)]);
  return (v) => { if (v <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (v <= p[i][0]) { const k = (v - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1].map((x, c) => x + (p[i][1][c] - x) * k); } return p.at(-1)[1]; };
}
