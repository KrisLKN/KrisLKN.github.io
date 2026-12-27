import * as T from '../commun/three.js';

// Une couleur par époque. La même partout : une étoile, une montagne ou une barre
// de la même couleur parle de la même génération.

/** Une teinte par décennie, de 1900 à 2020 (rouge, vert, bleu entre 0 et 1). */
const TEINTES = [
  [1.0, 0.77, 0.32], [1.0, 0.62, 0.33], [1.0, 0.48, 0.38], [1.0, 0.42, 0.52],
  [1.0, 0.45, 0.72], [0.9, 0.5, 0.92], [0.7, 0.56, 1.0], [0.5, 0.64, 1.0],
  [0.38, 0.75, 1.0], [0.32, 0.86, 0.97], [0.36, 0.93, 0.82], [0.55, 0.95, 0.66],
  [0.8, 0.93, 0.5],
];

const melange = (a, b, k) => a + (b - a) * k;

/** Couleur d'une année, avec un passage progressif d'une décennie à l'autre. */
export function teinte(annee) {
  const x = Math.min(12, Math.max(0, (annee - 1900) / 10));
  const i = Math.min(11, Math.floor(x));
  return TEINTES[i].map((v, c) => melange(v, TEINTES[i + 1][c], x - i));
}

/** Éclaircit (vers le blanc) une couleur, pour qu'un texte reste lisible sur la nuit. */
export const eclaircir = (couleur, k) => couleur.map((v) => melange(v, 1, k));

/** Écrit une couleur pour le CSS ou pour une toile 2D. */
export const css = (couleur, opacite = 1) => `rgba(${couleur.map((v) => Math.round(v * 255)).join(', ')}, ${opacite})`;

/** Couleurs bien séparées, pour distinguer des prénoms côte à côte sur la carte. */
const CATEGORIES = [
  [1.0, 0.45, 0.4], [0.35, 0.72, 1.0], [1.0, 0.77, 0.32], [0.4, 0.9, 0.72], [0.85, 0.52, 1.0], [1.0, 0.6, 0.8],
  [0.62, 0.85, 0.35], [1.0, 0.62, 0.25], [0.5, 0.58, 1.0], [0.3, 0.85, 0.92], [0.92, 0.86, 0.6], [0.75, 0.68, 0.95],
];

/** Un prénom garde toujours la même couleur sur la carte. */
export function categorie(nom) {
  let h = 7;
  for (const c of nom) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return CATEGORIES[h % CATEGORIES.length];
}

/** Fond de la nuit, identique dans le CSS et dans la 3D. */
export const NUIT = [11 / 255, 9 / 255, 22 / 255];
/** La même, pour les matières de la 3D qui se fondent dans la nuit. */
export const nuit = new T.Color().setRGB(...NUIT, T.LinearSRGBColorSpace);
