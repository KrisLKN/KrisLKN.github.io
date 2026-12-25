// Les mouvements 3D. Chaque entrée renvoie des poses entre lesquelles l'animation passe.
// Repère : y vers le haut, z vers l'avant du corps, x vers sa gauche. D : longueurs du corps (mètres).
const R = Math.PI / 180, sin = (a) => Math.sin(a * R), cos = (a) => Math.cos(a * R);

// Debout, pieds fixes : tibia et cuisse donnent la hauteur des hanches, tronc l'inclinaison du buste.
function debout(D, { tibia = 1, cuisse = 1, tronc = 0, dos = 0, w = 0.13, pointe = 12, genou = 0.3, z = 0, talon = 0, tete = 0 } = {}) {
  const L = D.tibia + D.cuisse, k = Math.sqrt(Math.max(0.5, 1 - ((w - D.hanche) / L) ** 2)), leve = 0.13 * sin(talon);
  return {
    ancre: 'hanches', lieu: [0, D.cheville + leve + k * (D.tibia * cos(tibia) + D.cuisse * cos(cuisse)), z + k * (D.tibia * sin(tibia) - D.cuisse * sin(cuisse))],
    bassin: [tronc, 0, 0], tronc: [dos, 0, 0], tete: [tete - (tronc + dos) * 0.35, 0, 0],
    jambes: { cible: [w, D.cheville + leve, z], genou: [genou, 0, 1], pied: [talon, pointe], orteils: -talon },
  };
}
const HB = 0.44; // hauteur d'un banc
// Allongé sur un banc ou au sol (incl : inclinaison du dossier).
function allonge(D, { h = HB, incl = 0, pieds = 'sol', dos = 0 } = {}) {
  const base = { ancre: 'bassin', lieu: [0, h + 0.1, 0], bassin: [-90 + incl, 0, 0], tronc: [dos, 0, 0], tete: [incl ? 6 : 4, 0, 0] };
  if (pieds === 'sol') base.jambes = { cible: [0.24, D.cheville, 0.47], genou: [0.15, 1, 0.4], pied: [0, 14], repere: 'monde' };
  if (pieds === 'plies') base.jambes = { cible: [0.13, D.cheville, 0.42], genou: [0.05, 1, 0.2], pied: [0, 6] };
  return base;
}
// Assis sur un banc ou une machine.
const assis = (D, { h = HB, tronc = 0, dos = 0, w = 0.17, avant = 0.0 } = {}) => ({
  ancre: 'hanches', lieu: [0, h + 0.09, 0], bassin: [tronc, 0, 0], tronc: [dos, 0, 0], tete: [-tronc * 0.3, 0, 0],
  jambes: { cible: [w, D.cheville, D.cuisse * 0.98 + avant], genou: [0.15, 1, 0.6], pied: [0, 10] },
});
// Planche : corps droit entre les mains et les orteils.
function planche(D, { haut, mains = 0.2, z = 0, coude = [0.7, -0.2, -0.8], hanche = 0, avant = false, w = 0.1 }) {
  // haut : hauteur des épaules
  const tronc = 0.47, long = tronc + D.jambe, bout = 0.125, a = Math.asin(Math.min(0.9, (haut - bout) / long)) / R;
  const y = haut - tronc * sin(a), zb = z - tronc * cos(a) - 0.02;
  return {
    ancre: 'hanches', lieu: [0, y + hanche, zb], bassin: [90 - a, 0, 0], tronc: [0, 0, 0], tete: [-12, 0, 0],
    jambes: { cible: [w, bout + 0.0, zb - D.jambe * cos(a)], genou: [0.1, -1, 0.2], pied: [62 + 0, 0], orteils: -55 },
    bras: avant ? { fixe: true, cible: [mains, 0.045, z + 0.24], coude: [0.2, -1, -0.4], doigts: [0, 0, 1], paume: [0, -1, 0], prise: 0.1, repere: 'monde' }
      : { fixe: true, cible: [mains, 0.075, z - 0.05], coude, doigts: [0, -0.12, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' },
  };
}
const pousse = (haut, bas, extra) => [haut, bas].map((cible) => ({ cible, repere: 'monde', ...extra }));
const NUQUE = { cible: [0.2, 0.06, -0.1], coude: [0.35, -1, -0.75], paume: [0, 0.1, 1], doigts: [0.05, 1, -0.1], repere: 'thorax' };
const aussi = (a, b) => ({ ...a, ...b });

export const MOUVEMENTS = {
  /* Pousser à l'horizontale */
  couche: (D, o = {}) => {
    const c = allonge(D, { incl: o.incl || 0 }), i = o.incl || 0, g = o.halteres;
    const haut = g ? [-0.08, 0.98, 0.02] : [0.2, 0.96, 0.02], bas = g ? [0.3, 0.12, 0.2] : [0.36, 0.16, 0.24 - i * 0.004];
    const extra = { coude: [1, -0.75, 0.35], paume: [0, 0, 1], doigts: [0, 1, 0] };
    const [A, B] = pousse(haut, bas, extra);
    return { poses: [aussi(c, { bras: A }), aussi(c, { bras: B })], decor: [['banc', { incl: i }], [g ? 'halteres' : 'barre', { poids: g ? 0.08 : 0.2 }]], vue: [50, 14], cadre: [0.75, 2.6] };
  },
  ecarte: (D) => {
    const c = allonge(D), b = (av, ec, pli) => ({ angles: [90, ec, pli, -90 * 0], repere: 'thorax', prono: 90 });
    const dir = (a) => ({ cible: [0.93 * sin(a), 0.93 * cos(a), 0], coude: [0.75, -1, 0.0], paume: [-cos(a), sin(a) * 1, 0], doigts: [sin(a) * 0.9, cos(a), 0], repere: 'monde' });
    return { poses: [aussi(c, { bras: dir(-4) }), aussi(c, { bras: dir(82) })], decor: [['banc', {}], ['halteres', { poids: 0.07 }]], vue: [20, 22], cadre: [0.75, 2.8] };
  },
  pompes: (D, o = {}) => {
    const m = o.mains || 0.29, coude = o.serre ? [0.12, 0.2, -1] : [0.75, 0.2, -0.75], h = (y) => planche(D, { haut: y, mains: m, coude });
    return { poses: [h(D.membre * 0.965 + 0.06), h(0.25)], decor: [['tapis', {}]], vue: [62, 13], cadre: [0.3, 3.5], cible: [0, 0.3, -0.42] };
  },
  pike: (D) => {
    const b = (cy, z) => ({ fixe: true, cible: [0.27, 0.075, 0.33], coude: [0.8, 0.1, -0.6], doigts: [0, -0.12, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' });
    const p = (y, z, pitch) => ({ ancre: 'hanches', lieu: [0, y, z], bassin: [pitch, 0, 0], tronc: [0, 0, 0], tete: [-5, 0, 0], jambes: { cible: [0.12, 0.13, -0.6], genou: [0.1, 0, 1], pied: [50, 4], orteils: -48 }, bras: b() });
    return { poses: [p(0.93, -0.36, 142), p(0.82, -0.2, 148)], decor: [['tapis', {}]], vue: [75, 10], cadre: [0.5, 2.6] };
  },
  dips: (D) => {
    const s = (y, z, tr) => ({ ancre: 'epaules', lieu: [0, y, z], bassin: [tr, 0, 0], tronc: [4, 0, 0], tete: [-8, 0, 0], jambes: { angles: [10, 2, 75, 0], pointe: 25 }, bras: { fixe: true, cible: [0.25, 1.13, 0], coude: [0.25, 0.1, -1], paume: [0, -1, 0.05], doigts: [0, -0.35, 1], repere: 'monde' } });
    return { poses: [s(1.13 + D.membre * 0.985, 0.03, 8), s(1.13 + D.membre * 0.5, 0.14, 26)], decor: [['paralleles', { x: 0.25, y: 1.09 }]], vue: [62, 10], cadre: [1.05, 3.2] };
  },
  ecartePoulie: (D) => {
    const c = debout(D, { tibia: 8, cuisse: 6, tronc: 16, w: 0.12 }), b = (a, y) => ({ cible: [0.92 * sin(a), y, 0.92 * cos(a)], coude: [0.8, 0.35, -0.6], paume: [-cos(a), 0, sin(a)], doigts: [sin(a), y, cos(a)], repere: 'monde' });
    return { poses: [aussi(c, { bras: b(78, 0.12) }), aussi(c, { bras: b(-3, -0.3) })], decor: [['poulies', { x: 1.15, y: 1.75, z: -0.25 }]], vue: [25, 12], cadre: [1.0, 3.7] };
  },

  /* Tirer */
  tractions: (D, o = {}) => {
    const w = o.w || 0.33, y = 2.18, s = (e, z, tr) => ({ ancre: 'epaules', lieu: [0, y - e, z], bassin: [tr, 0, 0], tronc: [-6, 0, 0], tete: [tr ? -14 : 6, 0, 0], jambes: { angles: [2, 2, 45, 0], pointe: 25 }, bras: { fixe: true, cible: [w, y - 0.09, 0], coude: [o.supin ? 0.1 : 0.7, -1, o.supin ? 0.6 : 0.1], paume: o.supin ? [0, 0, -1] : [0, 0, 1], doigts: [0, 1, 0], repere: 'monde' } });
    return { poses: [s(D.membre * 0.94 + 0.09, 0, 0), s(0.13, -0.13, 12)], decor: [['barreFixe', { y }]], vue: [150, 6], cadre: [1.35, 4.1] };
  },
  tirageVertical: (D) => {
    const c = (t) => assis(D, { tronc: t }), b = (cible, coude) => ({ cible, coude, paume: [0, 0, 1], doigts: [0.1, 1, 0], repere: 'monde' });
    return { poses: [aussi(c(-3), { bras: b([0.32, 0.92, 0.2], [0.8, -0.4, 0.2]) }), aussi(c(-14), { bras: b([0.36, 0.1, 0.3], [0.7, -1, -0.15]) })], decor: [['siege', {}], ['poulieHaute', { y: 2.25, z: 0.12, barre: 1.0 }]], vue: [38, 8], cadre: [1.05, 3.7] };
  },
  rowingBarre: (D, o = {}) => {
    const c = debout(D, { tibia: 12, cuisse: 32, tronc: 52, w: 0.13 }), b = (cible) => ({ cible, coude: [0.35, 0.6, -1], paume: o.supin ? [0, 0, 1] : [0, 0, -1], doigts: [0, -1, 0], repere: 'monde' });
    return { poses: [aussi(c, { bras: b([0.12, -0.97, 0.02]) }), aussi(c, { bras: b([0.14, -0.42, -0.36]) })], decor: [['barre', { poids: 0.2 }]], vue: [62, 10], cadre: [0.75, 3.2] };
  },
  rowingUn: (D) => {
    const base = { ancre: 'hanches', lieu: [0, HB + D.cuisse * 0.97 + 0.04, -0.28], bassin: [76, 0, 0], tronc: [0, 0, 0], tete: [-18, 0, 0],
      jambes: { cible: [0.24, D.cheville, -0.3], genou: [0.2, 0, 1], pied: [0, 8], R: { angles: [78, 2, 92, 0], pointe: 45 } } };
    const b = (cible, coude) => ({ cible, coude, paume: [-1, 0, 0], doigts: [0, -1, 0.1], repere: 'monde', R: { cible: [-0.02, -0.97, 0.12], coude: [0.3, 0, -1], doigts: [0, -0.2, 1], paume: [0, -1, 0], prise: 0.1, repere: 'monde' } });
    return { poses: [aussi(base, { bras: b([0.02, -0.98, 0.08], [0.2, 0.3, -1]) }), aussi(base, { bras: b([0.06, -0.3, -0.42], [0.15, 1, -0.6]) })], decor: [['banc', { z: 0.0, long: 1.15 }], ['haltereG', { poids: 0.1 }]], vue: [60, 14], cadre: [0.65, 3.0] };
  },
  tirageAssis: (D) => {
    const c = (t, e) => ({ ancre: 'hanches', lieu: [0, 0.42, -0.35], bassin: [t, 0, 0], tronc: [e, 0, 0], tete: [0, 0, 0], jambes: { cible: [0.12, 0.3, 0.36], genou: [0.1, 1, 0], pied: [-62, 0] } });
    const b = (cible, r) => ({ cible, coude: [0.12, -0.6, -1], paume: [-1, 0, 0], doigts: [0, 0.05, 1], repere: 'monde', epaule: r });
    return { poses: [aussi(c(8, 8), { bras: b([-0.16, -0.3, 0.92], [0, 12]) }), aussi(c(-3, -4), { bras: b([-0.14, -0.5, 0.22], [0, -10]) })], decor: [['planche', { y: 0.31, z: -0.35 }], ['poulieBasse', { y: 0.62, z: 1.0, poignee: 'v' }], ['repose', { z: 0.5, y: 0.28 }]], vue: [62, 12], cadre: [0.7, 3.2] };
  },
  rowingInverse: (D) => {
    const y = 0.95, long = 0.47 + D.jambe, p = (h) => { const a = Math.asin((h - 0.1) / long) / R; return { ancre: 'epaules', lieu: [0, h, 0], bassin: [-90 + a, 0, 0], tronc: [0, 0, 0], tete: [8, 0, 0], jambes: { angles: [0, 3, 3, 0], pointe: -8 }, bras: { fixe: true, cible: [0.3, y - 0.085, 0.03], coude: [0.6, -1, 0.35], paume: [0, 0, 1], doigts: [0, 1, 0], repere: 'monde' } }; };
    return { poses: [p(y - 0.09 - D.membre * 0.93), p(y - 0.2)], decor: [['barreFixe', { y, bas: true }]], vue: [55, 12], cadre: [0.55, 3.2], cible: [0, 0.5, 0.5] };
  },
  pullover: (D) => {
    const c = debout(D, { tibia: 8, cuisse: 12, tronc: 24, w: 0.12 }), b = (a) => ({ cible: [0.0, 0.95 * -cos(a), 0.95 * sin(a)], coude: [0.8, 0.2, -0.4], doigts: [0, -cos(a), sin(a)], paume: [0, -sin(a), -cos(a)], repere: 'monde' });
    return { poses: [aussi(c, { bras: b(122) }), aussi(c, { bras: b(8) })], decor: [['poulieHaute', { y: 2.2, z: 0.85, barre: 0.5 }]], vue: [65, 8], cadre: [1.0, 3.6] };
  },
  facePull: (D) => {
    const c = debout(D, { w: 0.13 }), A = { cible: [-0.12, 0.08, 0.95], coude: [1, 0, -0.2], paume: [-0.4, -1, 0], doigts: [0, 0, 1], repere: 'monde' }, B = { cible: [0.2, 0.26, 0.12], coude: [1, 0.1, -0.6], paume: [-1, 0, 0.1], doigts: [0.1, 0.75, 0.6], repere: 'monde' };
    return { poses: [aussi(c, { bras: A }), aussi(c, { bras: B })], decor: [['poulieHaute', { y: 1.55, z: 1.35, corde: true }]], vue: [48, 8], cadre: [1.1, 3.4] };
  },
  souleve: (D, o = {}) => {
    const roumain = o.roumain, sumo = o.sumo, w = sumo ? 0.36 : 0.13, bas = roumain ? { tibia: 5, cuisse: 24, tronc: 68 } : sumo ? { tibia: 4, cuisse: 58, tronc: 42, genou: 1.1, pointe: 32 } : { tibia: 14, cuisse: 52, tronc: 56 };
    const haut = debout(D, { w, pointe: sumo ? 32 : 12, genou: sumo ? 0.7 : 0.3 }), b = (z) => ({ cible: [sumo ? -0.05 : 0.1, -0.985, z], coude: [0.4, 0, -1], paume: [0, 0, -1], doigts: [0, -1, 0], repere: 'monde' });
    return { poses: [aussi(haut, { bras: b(0.17) }), aussi(debout(D, { w, ...bas }), { bras: b(roumain ? -0.08 : -0.02) })], decor: [[o.halteres ? 'halteres' : 'barre', { poids: 0.225 }]], vue: [62, 9], cadre: [0.85, 3.3], depart: roumain ? 0 : 1 };
  },
  shrug: (D) => {
    const c = debout(D), b = (e) => ({ angles: [0, 9, 4, 0], prono: 90, epaule: [e, 0] });
    return { poses: [aussi(c, { bras: b(-3) }), aussi(c, { bras: b(17) })], decor: [['halteres', { poids: 0.1 }]], vue: [160, 8], cadre: [1.1, 3.1] };
  },
  extensionDos: (D) => {
    const p = (a, dos) => ({ ancre: 'hanches', lieu: [0, 0.92, 0.1], bassin: [a, 0, 0], tronc: [dos, 0, 0], tete: [0, 0, 0], jambes: { cible: [0.1, 0.36, -0.5], genou: [0, -0.4, 1], pied: [38, 0] }, bras: { cible: [-0.12, -0.1, 0.24], coude: [1, -0.4, 0], paume: [0, 0, -1], doigts: [-0.7, 0.6, 0], prise: 0.1, repere: 'thorax' } });
    return { poses: [p(118, 22), p(48, 0)], decor: [['lombaire', {}]], vue: [70, 8], cadre: [0.8, 3.1] };
  },
  birdDog: (D) => {
    const h = D.cuisse + 0.06, base = { ancre: 'hanches', lieu: [0, h, -0.25], bassin: [84, 0, 0], tronc: [0, 0, 0], tete: [-8, 0, 0] };
    const main = { fixe: true, cible: [0.17, 0.075, 0.2], coude: [0.5, 0, -1], doigts: [0, -0.1, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' }, genou = { angles: [86, 1, 92, 0], pointe: 60 };
    return { poses: [aussi(base, { bras: { ...main, R: main }, jambes: { ...genou, R: genou } }), aussi(base, { bras: { fixe: true, cible: [0.19, h + 0.12, 0.74], coude: [1, 0, 0], doigts: [0, 0.1, 1], paume: [-1, 0, 0], prise: 0, repere: 'monde', R: main }, jambes: { ...genou, R: { angles: [-8, 1, 4, 0], pointe: 30 } } })], decor: [['tapis', {}]], vue: [64, 14], cadre: [0.45, 3.0] };
  },

  /* Épaules */
  militaire: (D, o = {}) => {
    const g = o.halteres, c = g ? assis(D) : debout(D, { w: 0.14 }), A = { cible: g ? [0.24, 0.12, 0.06] : [0.12, 0.05, 0.22], coude: g ? [0.9, -1, 0.15] : [0.35, -1, 0.35], paume: [0, 0, 1], doigts: [0, 1, 0], repere: 'monde' }, B = { ...A, cible: g ? [-0.02, 0.97, 0.02] : [0.13, 0.95, -0.01], coude: [1, -0.1, 0.2] };
    return { poses: [aussi(c, { bras: A }), aussi(c, { bras: B, tete: [2, 0, 0] })], decor: g ? [['siege', { dossier: true }], ['halteres', { poids: 0.09 }]] : [['barre', { poids: 0.17 }]], vue: [32, 6], cadre: [g ? 1.0 : 1.15, g ? 3.2 : 3.9] };
  },
  laterale: (D) => {
    const c = debout(D, { tibia: 4, cuisse: 6, tronc: 5 }), b = (e, av) => ({ angles: [av, e, 14, 0], prono: 90 + e * 0.95, repere: 'monde' });
    return { poses: [aussi(c, { bras: b(8, 6) }), aussi(c, { bras: b(86, 14) })], decor: [['halteres', { poids: 0.07 }]], vue: [18, 8], cadre: [1.0, 3.4] };
  },
  frontale: (D) => {
    const c = debout(D), b = (a) => ({ angles: [a, 5, 8, 0], prono: 178, repere: 'monde' });
    return { poses: [aussi(c, { bras: b(8) }), aussi(c, { bras: b(90) })], decor: [['halteres', { poids: 0.07 }]], vue: [55, 8], cadre: [1.0, 3.3] };
  },
  oiseau: (D) => {
    const c = debout(D, { tibia: 12, cuisse: 30, tronc: 66 }), b = (a) => ({ cible: [0.94 * sin(a), -0.94 * cos(a), 0.06], coude: [0.6, 0.8, -0.3], paume: [-cos(a), -sin(a), 0], doigts: [sin(a), -cos(a), 0], repere: 'monde' });
    return { poses: [aussi(c, { bras: b(2) }), aussi(c, { bras: b(84) })], decor: [['halteres', { poids: 0.065 }]], vue: [28, 14], cadre: [0.8, 3.2] };
  },

  /* Bras */
  curl: (D, o = {}) => {
    const c = o.incline ? { ...assis(D), bassin: [-34, 0, 0], tete: [8, 0, 0] } : debout(D), av = o.incline ? -32 : 3, pr = o.marteau ? 90 : 12, b = (p) => ({ angles: [av, 5, p, 0], prono: pr, repere: 'monde' });
    return { poses: [aussi(c, { bras: b(6) }), aussi(c, { bras: b(132) })], decor: [...(o.incline ? [['banc', { incl: 56, assise: true }]] : []), [o.barre ? 'barre' : 'halteres', { poids: o.barre ? 0.13 : 0.075, long: 1.3 }]], vue: [o.incline ? 65 : 42, 8], cadre: [o.incline ? 0.85 : 1.1, 3.0] };
  },
  curlPoignet: (D) => {
    const c = assis(D, { tronc: 38, w: 0.15 }), b = (a) => ({ cible: [-0.03, -0.62, 0.5], coude: [0.3, -0.4, -1], doigts: [0, sin(a), cos(a)], paume: [0, cos(a), -sin(a)], repere: 'monde' });
    return { poses: [aussi(c, { bras: b(-42) }), aussi(c, { bras: b(48) })], decor: [['banc', {}], ['halteres', { poids: 0.06 }]], vue: [60, 14], cadre: [0.7, 2.4] };
  },
  tricepsPoulie: (D) => {
    const c = debout(D, { tibia: 5, cuisse: 5, tronc: 9 }), b = (p) => ({ angles: [4, 4, p, 0], prono: 100, repere: 'monde' });
    return { poses: [aussi(c, { bras: b(108) }), aussi(c, { bras: b(8) })], decor: [['poulieHaute', { y: 2.2, z: 0.42, corde: true }]], vue: [58, 8], cadre: [1.1, 3.4] };
  },
  barreFront: (D) => {
    const c = allonge(D), b = (p) => ({ angles: [98, 2, p, 0], prono: 178, repere: 'thorax' });
    return { poses: [aussi(c, { bras: b(4) }), aussi(c, { bras: b(104) })], decor: [['banc', {}], ['barre', { poids: 0.12, long: 1.2 }]], vue: [62, 14], cadre: [0.75, 2.7] };
  },
  tricepsNuque: (D) => {
    const c = assis(D), b = (p) => ({ angles: [172, -6, p, 8], prono: 150, repere: 'monde' });
    return { poses: [aussi(c, { bras: b(8) }), aussi(c, { bras: b(118) })], decor: [['siege', { dossier: true }], ['haltereDeux', { poids: 0.1 }]], vue: [70, 8], cadre: [1.1, 3.3] };
  },

  /* Jambes */
  squat: (D, o = {}) => {
    const w = o.sumo ? 0.34 : 0.2, pt = o.sumo ? 34 : 18, g = o.sumo ? 0.95 : 0.5, haut = debout(D, { w, pointe: pt, genou: g }), bas = debout(D, { w, pointe: pt, genou: g, tibia: o.sumo ? 16 : 30, cuisse: 88, tronc: o.gobelet || o.sumo ? 24 : o.barre ? 40 : 36 });
    const bras = o.barre ? [NUQUE, NUQUE] : o.gobelet ? [0, 1].map(() => ({ cible: [-0.2, -0.14, 0.3], coude: [0.25, -1, 0.1], paume: [-1, 0.3, 0], doigts: [0, 1, 0.2], repere: 'thorax', prise: 0.35 })) : o.sumo ? [0, 1].map(() => ({ cible: [-0.26, -0.97, 0.1], coude: [0.5, 0, -1], paume: [-0.4, 0, -1], doigts: [0, -1, 0], repere: 'monde' })) : [{ angles: [12, 6, 10, 0], prono: 90, repere: 'monde', prise: 0.2 }, { angles: [84, 4, 6, 0], prono: 100, repere: 'monde', prise: 0.2 }];
    return { poses: [aussi(haut, { bras: bras[0] }), aussi(bas, { bras: bras[1] })], decor: o.barre ? [['barre', { poids: 0.225 }]] : o.gobelet ? [['haltereDeux', { poids: 0.1, debout: true }]] : o.sumo ? [['kettlebell', {}]] : [], vue: [48, 9], cadre: [0.95, 3.6] };
  },
  fente: (D, o = {}) => {
    const elev = o.bulgare, h = elev ? HB : 0, zr = -0.62, b = { angles: [0, 9, 5, 0], prono: 90, repere: 'monde' };
    const p = (y, z, t) => ({ ancre: 'hanches', lieu: [0, y, z], bassin: [t, 0, 0], tronc: [0, 0, 0], tete: [-t * 0.3, 0, 0], bras: b, jambes: { cible: [0.11, D.cheville, 0.3], genou: [0.1, 0, 1], pied: [0, 3], R: { cible: [0.11, h + (elev ? 0.13 : 0.16), zr], genou: [0.05, -0.55, 1], pied: [elev ? 80 : 58, 0], orteils: elev ? 0 : -52 } } });
    return { poses: [p(D.cheville + D.jambe * (elev ? 0.94 : 0.93), elev ? 0.12 : -0.08, elev ? 8 : 3), p(elev ? 0.56 : 0.53, elev ? -0.1 : -0.14, elev ? 20 : 6)], decor: [['halteres', { poids: 0.09 }], ...(elev ? [['banc', { z: -0.72, travers: true }]] : [])], vue: [66, 9], cadre: [0.85, 3.4] };
  },
  montee: (D) => {
    const H = 0.42, b = { angles: [0, 9, 6, 0], prono: 90, repere: 'monde' };
    const bas = { ancre: 'hanches', lieu: [0, D.cheville + D.jambe * 0.97, -0.24], bassin: [16, 0, 0], tronc: [0, 0, 0], tete: [-5, 0, 0], bras: b, jambes: { cible: [0.1, H + D.cheville, 0.16], genou: [0.1, 0, 1], pied: [0, 4], R: { cible: [0.1, D.cheville, -0.3], genou: [0.1, 0, 1], pied: [0, 4] } } };
    const haut = { ...bas, lieu: [0, H + D.cheville + D.jambe * 0.985, 0.14], bassin: [3, 0, 0], jambes: { ...bas.jambes, R: { cible: [0.1, H + D.cheville + 0.05, 0.02], genou: [0.1, 0, 1], pied: [10, 4] } } };
    return { poses: [bas, haut], decor: [['boite', { h: H, z: 0.2 }], ['halteres', { poids: 0.08 }]], vue: [62, 9], cadre: [1.0, 3.9] };
  },
  presse: (D) => {
    const base = { ancre: 'hanches', lieu: [0, 0.5, -0.2], bassin: [-46, 0, 0], tronc: [0, 0, 0], tete: [10, 0, 0], bras: { cible: [0.1, -0.8, 0.36], coude: [0.6, 0, -1], paume: [-1, 0, 0], doigts: [0, -0.4, 1], repere: 'monde' } };
    const j = (l) => ({ cible: [0.17, 0.5 + l * sin(45), -0.2 + l * cos(45)], genou: [0.35, 1, 0.2], pied: [-45, 12] });
    return { poses: [aussi(base, { jambes: j(D.jambe * 0.965) }), aussi(base, { jambes: j(D.jambe * 0.55) })], decor: [['presse', {}]], vue: [68, 10], cadre: [0.8, 3.5], cible: [0, 0.75, 0.15] };
  },
  extensionJambes: (D) => {
    const c = assis(D, { h: 0.52, tronc: -8 }), b = { cible: [0.05, -0.92, 0.1], coude: [0.5, 0, -1], paume: [-1, 0, 0], doigts: [0, -1, 0.2], repere: 'monde' }, j = (p) => ({ angles: [90, 2, p, 0], repere: 'monde', pointe: -15 });
    return { poses: [aussi(c, { bras: b, jambes: j(92) }), aussi(c, { bras: b, jambes: j(8) })], decor: [['siege', { h: 0.52, dossier: true, incl: -8 }], ['rouleau', { devant: true }]], vue: [62, 9], cadre: [0.8, 3.1] };
  },
  curlJambes: (D) => {
    const c = { ancre: 'hanches', lieu: [0, 0.68, -0.1], bassin: [88, 0, 0], tronc: [0, 0, 0], tete: [-20, 0, 0], bras: { cible: [0.02, -0.5, 0.5], coude: [0.9, -0.4, 0], paume: [-1, 0, 0], doigts: [0, -1, 0.2], repere: 'monde' } }, j = (p) => ({ angles: [2, 2, p, 0], pointe: -10 });
    return { poses: [aussi(c, { jambes: j(8) }), aussi(c, { jambes: j(118) })], decor: [['planche', { y: 0.57, z: 0.12, long: 1.35 }], ['rouleau', {}]], vue: [66, 12], cadre: [0.7, 3.2] };
  },
  hipThrust: (D, o = {}) => {
    const sol = o.sol, ye = sol ? 0.13 : HB + 0.07, hanches = (y) => { const L = 0.47, a = Math.asin((ye - y) / L) / R; return { ancre: 'epaules', lieu: [0, ye, 0], bassin: [-90 + a, 0, 0], tronc: [0, 0, 0], tete: [sol ? 4 : 22, 0, 0], jambes: { cible: [0.15, D.cheville, sol ? 0.86 : 0.93], genou: [0.2, 1, 0], pied: [0, 10] }, bras: sol ? { angles: [2, 18, 5, 0], prono: 170, prise: 0.1, repere: 'thorax' } : { cible: [0.13, -0.82, 0.3], coude: [1, -0.2, -0.4], paume: [0, 0, -1], doigts: [0, -1, 0.1], repere: 'thorax' } }; };
    return { poses: [hanches(sol ? 0.12 : 0.27), hanches(sol ? 0.4 : HB + 0.05)], decor: sol ? [['tapis', { z: 0.3 }]] : [['banc', { travers: true, z: -0.13 }], ['barreHanches', { poids: 0.2 }]], vue: [70, 10], cadre: [0.45, 2.9], cible: [0, 0.4, 0.4] };
  },
  mollets: (D, o = {}) => {
    if (o.assis) { const p = (t) => { const c = assis(D, { h: 0.48 }); return { ...c, jambes: { ...c.jambes, cible: [0.12, D.cheville + 0.1 + 0.13 * sin(t), D.cuisse * 0.98], pied: [t, 4], orteils: -Math.max(0, t) }, bras: { cible: [-0.05, -0.62, 0.55], coude: [0.4, -0.3, -1], paume: [0, -1, 0], doigts: [0, 0, 1], prise: 0.2, repere: 'monde' } }; }; return { poses: [p(-10), p(34)], decor: [['siege', { h: 0.48 }], ['marche', { z: 0.64, h: 0.1 }], ['genoux', {}]], vue: [62, 9], cadre: [0.7, 2.9] }; }
    const p = (t) => { const c = debout(D, { talon: t, w: 0.1, pointe: 4 }); c.lieu[1] += 0.12; c.jambes.cible[1] += 0.12; return aussi(c, { bras: { angles: [0, 8, 5, 0], prono: 90 } }); };
    return { poses: [p(-14), p(36)], decor: [['marche', { z: 0.13, h: 0.12 }], ['halteres', { poids: 0.09 }]], vue: [120, 8], cadre: [0.95, 3.4] };
  },
  abduction: (D, o = {}) => {
    const c = assis(D, { h: 0.5, tronc: -8 }), b = { cible: [0.08, -0.9, 0.12], coude: [0.5, 0, -1], paume: [-1, 0, 0], doigts: [0, -1, 0.2], repere: 'monde' }, j = (e) => ({ angles: [84, e, 88, 0], repere: 'monde' });
    const l = [aussi(c, { bras: b, jambes: j(2) }), aussi(c, { bras: b, jambes: j(34) })];
    return { poses: o.serre ? l.reverse() : l, decor: [['siege', { h: 0.5, dossier: true, incl: -8 }], ['coussins', { dedans: !!o.serre }]], vue: [22, 16], cadre: [0.8, 3.0] };
  },
  swing: (D) => {
    const haut = debout(D, { w: 0.21, pointe: 14 }), bas = debout(D, { w: 0.21, pointe: 14, tibia: 10, cuisse: 42, tronc: 58 }), b = (a) => ({ cible: [-0.27, 0.95 * -cos(a), 0.95 * sin(a)], coude: [0.8, 0, -0.5], doigts: [0, -cos(a), sin(a)], paume: [0, -sin(a), -cos(a)], repere: 'monde' });
    return { poses: [aussi(bas, { bras: b(-32) }), aussi(haut, { bras: b(82) })], decor: [['kettlebell', {}]], vue: [64, 8], cadre: [0.95, 3.6] };
  },

  /* Tronc */
  crunch: (D) => {
    const c = (f) => ({ ...allonge(D, { h: 0.0, pieds: 'plies' }), tronc: [f, 0, 0], tete: [f * 0.35 + 4, 0, 0], bras: { cible: [0.02, 0.22, -0.02], coude: [1, 0.2, 0.15], doigts: [-0.5, 0.6, -0.4], paume: [-0.6, 0, 1], prise: 0.15, repere: 'thorax' } });
    return { poses: [c(0), c(44)], decor: [['tapis', {}]], vue: [70, 12], cadre: [0.3, 2.6], cible: [0, 0.25, 0] };
  },
  gainage: (D) => {
    const p = planche(D, { haut: D.bras + 0.075, mains: 0.17, avant: true }), q = { ...p, lieu: [0, p.lieu[1] + 0.008, p.lieu[2]] };
    return { poses: [p, q], decor: [['tapis', {}]], vue: [68, 12], cadre: [0.3, 3.4], cible: [0, 0.25, -0.38], tenir: true };
  },
  gainageLateral: (D) => {
    const h = D.bras + 0.07, L = 0.47 + D.jambe, a = Math.asin((h + 0.06) / L) / R;
    const p = (y) => ({ ancre: 'epaules', lieu: [0, h + 0.18, 0], bassin: [0, 0, -(90 - a) + y], tronc: [0, 0, 0], tete: [0, 0, 6], jambes: { angles: [0, -5, 2, 0], repere: 'bassin', pointe: 0 }, bras: { cible: [0.06, 0.95, 0], coude: [0, 0, -1], doigts: [0, 1, 0], paume: [0, 0, 1], prise: 0.05, repere: 'monde', R: { fixe: true, cible: [0, 0.045, D.avant * 0.99], coude: [0, -1, -0.3], doigts: [0, 0, 1], paume: [0, -1, 0], prise: 0.3, repere: 'monde' } } });
    return { poses: [p(0), p(0.6)], decor: [['tapis', { travers: true }]], vue: [16, 12], cadre: [0.45, 3.4], cible: [-0.42, 0.42, 0], tenir: true };
  },
  releveJambes: (D) => {
    const c = allonge(D, { h: 0.0, pieds: 'non' }), b = { angles: [0, 14, 4, 0], prono: 180, prise: 0, repere: 'thorax' };
    return { poses: [aussi(c, { bras: b, jambes: { angles: [6, 2, 8, 0], pointe: 20 } }), aussi(c, { bras: b, jambes: { angles: [86, 2, 10, 0], pointe: 10 } })], decor: [['tapis', {}]], vue: [68, 12], cadre: [0.4, 2.9], cible: [0, 0.35, 0.1] };
  },
  suspendu: (D) => {
    const y = 2.18, s = (j, bp, t) => ({ ancre: 'epaules', lieu: [0, y - 0.09 - D.membre * 0.94, 0], bassin: [bp, 0, 0], tronc: [t, 0, 0], tete: [6, 0, 0], jambes: { angles: j, pointe: 15 }, bras: { fixe: true, cible: [0.24, y - 0.09, 0], coude: [0.7, -1, 0.1], paume: [0, 0, 1], doigts: [0, 1, 0], repere: 'monde' } });
    return { poses: [s([2, 2, 6, 0], 0, 0), s([98, 3, 104, 0], -20, 22)], decor: [['barreFixe', { y }]], vue: [58, 6], cadre: [1.35, 4.1] };
  },
  rotationRusse: (D) => {
    const c = (ty) => ({ ancre: 'hanches', lieu: [0, 0.11, 0], bassin: [-32, 0, 0], tronc: [22, ty, 0], tete: [2, -ty * 0.4, 0], jambes: { cible: [0.1, 0.2, 0.62], genou: [0.1, 1, 0.1], pied: [-10, 0] }, bras: { cible: [-0.26, -0.45, 0.5], coude: [0.6, -0.6, -0.5], paume: [-1, 0, 0], doigts: [0, -0.2, 1], repere: 'thorax', prise: 0.5 } });
    return { poses: [c(-52), c(52)], decor: [['tapis', {}], ['ballon', {}]], vue: [30, 16], cadre: [0.4, 2.6] };
  },
  velo: (D) => {
    const c = (s) => ({ ...allonge(D, { h: 0.0, pieds: 'non' }), tronc: [34, s * 26, 0], tete: [14, 0, 0], jambes: { angles: s > 0 ? [28, 2, 12, 0] : [98, 2, 100, 0], pointe: 20, R: { angles: s > 0 ? [98, 2, 100, 0] : [28, 2, 12, 0], pointe: 20 } }, bras: { cible: [0.02, 0.22, -0.02], coude: [1, 0.2, 0.15], doigts: [-0.5, 0.6, -0.4], paume: [-0.6, 0, 1], prise: 0.15, repere: 'thorax' } });
    return { poses: [c(1), c(-1)], decor: [['tapis', {}]], vue: [60, 16], cadre: [0.35, 2.7], cible: [0, 0.3, 0.1] };
  },
  deadBug: (D) => {
    const c = allonge(D, { h: 0.0, pieds: 'non' }), haut = { angles: [90, 2, 4, 0], prono: 90, prise: 0.1, repere: 'thorax' }, table = { angles: [90, 2, 90, 0], pointe: 0 };
    return { poses: [aussi(c, { bras: { ...haut, R: haut }, jambes: { ...table, R: table } }), aussi(c, { bras: { ...haut, R: { ...haut, angles: [166, 2, 6, 0] } }, jambes: { angles: [12, 2, 8, 0], pointe: 10, R: table } })], decor: [['tapis', {}]], vue: [62, 14], cadre: [0.4, 2.9], cible: [0, 0.3, 0.05] };
  },
  grimpeur: (D) => {
    const p = planche(D, { haut: D.membre * 0.965 + 0.06, mains: 0.21, coude: [0.4, 0, -1] }), tendu = p.jambes, plie = { ...tendu, cible: [0.1, 0.19, p.lieu[2] + 0.05], genou: [0.1, -0.35, 1], pied: [50, 0] };
    return { poses: [{ ...p, jambes: { ...tendu, R: plie } }, { ...p, jambes: { ...plie, R: tendu } }], decor: [['tapis', {}]], vue: [62, 13], cadre: [0.35, 3.4], cible: [0, 0.32, -0.42] };
  },

  /* Cardio */
  jack: (D) => {
    const a = debout(D, { w: 0.09, pointe: 8 }), b = debout(D, { w: 0.4, pointe: 20, genou: 0.7 });
    return { poses: [aussi(a, { bras: { angles: [0, 10, 8, 0], prono: 90, prise: 0.1 } }), aussi(b, { bras: { angles: [0, 160, 12, 0], prono: 90, prise: 0.1 } })], decor: [], vue: [15, 6], cadre: [1.05, 3.9] };
  },
  burpee: (D) => {
    const deb = aussi(debout(D, { w: 0.15 }), { bras: { fixe: false, cible: [0.06, -0.96, 0.1], coude: [0.4, 0, -1], doigts: [0, -1, 0.1], paume: [-1, 0, 0], prise: 0.1, repere: 'monde' } });
    const acc = aussi(debout(D, { w: 0.17, tibia: 38, cuisse: 112, tronc: 66, talon: 20 }), { bras: { cible: [0.02, -0.93, 0.24], coude: [0.5, 0, -1], doigts: [0, -0.2, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' } });
    const pl = planche(D, { haut: D.membre * 0.965 + 0.06, mains: 0.21, coude: [0.4, 0, -1], z: 0.33 }), pl2 = { ...pl, bras: { cible: [0.03, -0.955, -0.06], coude: [0.5, 0, -1], doigts: [0, -0.2, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' } };
    const saut = aussi(debout(D, { w: 0.12, talon: 30 }), { bras: { cible: [0.05, 0.97, 0.05], coude: [1, 0, 0], doigts: [0, 1, 0], paume: [-1, 0, 0], prise: 0.1, repere: 'monde' } }); saut.lieu[1] += 0.14; saut.jambes = { ...saut.jambes, cible: [0.12, saut.jambes.cible[1] + 0.14, 0], pied: [48, 4], orteils: 0 };
    return { poses: [deb, acc, pl2, acc, saut], boucle: true, decor: [['tapis', {}]], vue: [64, 9], cadre: [0.95, 4.2] };
  },

  /* Échauffement et étirements */
  chatVache: (D) => {
    const h = D.cuisse + 0.06, p = (dos, b, t) => ({ ancre: 'hanches', lieu: [0, h, -0.25], bassin: [84 + b, 0, 0], tronc: [dos, 0, 0], tete: [t, 0, 0], bras: { fixe: true, cible: [0.17, 0.075, 0.2], coude: [0.5, 0, -1], doigts: [0, -0.1, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' }, jambes: { cible: [0.11, 0.09, -0.25 - D.tibia * 0.97], genou: [0, -1, 0.4], pointe: 55 } });
    return { poses: [p(-26, 14, -34), p(48, -30, 34)], decor: [['tapis', {}]], vue: [70, 10], cadre: [0.45, 3.0], cible: [0, 0.4, -0.15] };
  },
  cerclesBras: (D) => {
    const c = debout(D), b = (a, e) => aussi(c, { bras: { angles: [a, e, 4, 0], prono: 90, prise: 0.1, repere: 'monde' } });
    return { poses: [b(0, 12), b(85, 14), b(172, 10), b(230, 38)], boucle: true, continu: true, decor: [], vue: [50, 8], cadre: [1.1, 3.8] };
  },
  balancement: (D) => {
    const L = D.cheville + D.jambe * 0.992, p = (a, k) => ({ ancre: 'hanches', lieu: [0, L, 0], bassin: [a * -0.05, 0, 0], tronc: [0, 0, 0], tete: [0, 0, 0], jambes: { angles: [a, 2, k, 0], pointe: 10, R: { cible: [0.1, D.cheville, 0], genou: [0, 0, 1], pied: [0, 6] } }, bras: { angles: [0, 24, 10, 0], prono: 90, prise: 0.1, repere: 'monde' } });
    return { poses: [p(58, 8), p(-30, 24)], decor: [], vue: [64, 8], cadre: [0.95, 3.6] };
  },
  rotationThorax: (D) => {
    const h = D.cuisse + 0.06, main = { fixe: true, cible: [0.17, 0.075, 0.2], coude: [0.5, 0, -1], doigts: [0, -0.1, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' };
    const p = (tw, b) => ({ ancre: 'hanches', lieu: [0, h, -0.25], bassin: [84, 0, 0], tronc: [0, tw, 0], tete: [-4, tw * 0.5, 0], bras: { ...b, R: main }, jambes: { cible: [0.13, 0.09, -0.25 - D.tibia * 0.97], genou: [0, -1, 0.4], pointe: 55 } });
    const b = (c, k) => ({ cible: c, coude: k, doigts: [-0.7, 0.6, 0], paume: [0, 0, 1], prise: 0.1, repere: 'thorax' });
    return { poses: [p(-28, b([-0.1, 0.24, 0.05], [0.9, 0, 0.6])), p(52, b([-0.06, 0.26, -0.02], [1, 0.1, -0.2]))], decor: [['tapis', {}]], vue: [40, 14], cadre: [0.45, 3.0], cible: [0, 0.5, -0.1] };
  },
  etirePsoas: (D) => {
    const p = (z, t) => ({ ancre: 'hanches', lieu: [0, 0.56 - z * 0.1, z], bassin: [t, 0, 0], tronc: [0, 0, 0], tete: [0, 0, 0], jambes: { cible: [0.1, D.cheville, 0.42], genou: [0.05, 0.2, 1], pied: [0, 4], R: { cible: [0.1, 0.09, -0.62], genou: [0, -1, 0.5], pied: [82, 0] } }, bras: { cible: [-0.1, -0.62, 0.42], coude: [1, 0, -0.6], paume: [0, -1, 0], doigts: [-0.3, 0, 1], prise: 0.1, repere: 'monde', R: { cible: [0.05, -0.62, 0.02], coude: [1, 0, -0.6], paume: [-1, 0, 0], doigts: [0, -0.8, 0.6], prise: 0.2, repere: 'monde' } } });
    return { poses: [p(-0.12, 2), p(0.06, -8)], decor: [['tapis', { z: -0.15 }]], vue: [66, 9], cadre: [0.7, 3.2] };
  },
  etireIschios: (D) => {
    const p = (a, d, c) => ({ ancre: 'hanches', lieu: [0, 0.11, -0.25], bassin: [a, 0, 0], tronc: [d, 0, 0], tete: [4, 0, 0], jambes: { cible: [0.1, 0.09, -0.25 + D.jambe * 0.985], genou: [0, 1, 0], pied: [-78, 0] }, bras: { cible: c, coude: [0.6, 0.2, -0.6], paume: [0, -1, 0], doigts: [0, -0.15, 1], prise: 0.1, repere: 'monde' } });
    return { poses: [p(-6, 6, [-0.05, -0.4, 0.8]), p(30, 30, [-0.06, -0.22, 0.92])], decor: [['tapis', { z: 0.2 }]], vue: [66, 12], cadre: [0.45, 3.1], cible: [0, 0.4, 0.15] };
  },
  etireQuad: (D) => {
    const L = D.cheville + D.jambe * 0.992, p = (a, k) => ({ ancre: 'hanches', lieu: [0, L, 0], bassin: [4, 0, 0], tronc: [0, 0, 0], tete: [-2, 0, 0], jambes: { angles: [a, 1, k, 0], pointe: 35, R: { cible: [0.09, D.cheville, 0], genou: [0, 0, 1], pied: [0, 4] } }, bras: { cible: [0.02, -0.82, -0.36], coude: [0.5, 0.2, -1], paume: [0, 0.4, 1], doigts: [0, -1, 0.2], repere: 'monde', prise: 0.6, R: { angles: [0, 70, 12, 0], prono: 170, prise: 0.1, repere: 'monde' } } });
    return { poses: [p(-2, 116), p(-8, 128)], decor: [], vue: [68, 8], cadre: [0.95, 3.5] };
  },
  etireMollet: (D) => {
    const p = (z) => ({ ancre: 'hanches', lieu: [0, 0.82, z], bassin: [20, 0, 0], tronc: [0, 0, 0], tete: [-6, 0, 0], jambes: { cible: [0.1, D.cheville, 0.28], genou: [0, 0, 1], pied: [0, 2], R: { cible: [0.1, D.cheville, -0.42], genou: [0, 0, 1], pied: [0, 0] } }, bras: { fixe: true, cible: [0.2, 1.3, 0.67], coude: [0.4, -1, -0.2], doigts: [0, 1, 0], paume: [0, 0, 1], prise: 0, repere: 'monde' } });
    return { poses: [p(-0.06), p(0.03)], decor: [['mur', { z: 0.72 }]], vue: [66, 8], cadre: [0.95, 3.5] };
  },
  etirePecs: (D) => {
    const c = debout(D, { z: 0 }), p = (t) => ({ ...c, bassin: [0, t, 0], bras: { cible: [0.42, 0.28, -0.12], coude: [1, -0.6, 0], doigts: [0.1, 1, 0], paume: [0, 0, 1], prise: 0, repere: 'thorax', R: { angles: [0, 8, 8, 0], prono: 90 } } });
    return { poses: [p(0), p(-22)], decor: [['montant', { x: 0.5, z: 0.12 }]], vue: [14, 8], cadre: [1.05, 3.5] };
  },
  enfant: (D) => {
    const p = (z, a) => ({ ancre: 'hanches', lieu: [0, 0.3 - z * 0.15, z - 0.45], bassin: [84 + a, 0, 0], tronc: [16, 0, 0], tete: [-14, 0, 0], jambes: { cible: [0.14, 0.09, -0.62], genou: [0.5, 0.1, 1], pointe: 60 }, bras: { cible: [0.02, 0.0, 0.94], coude: [1, 0.2, 0], doigts: [0, -0.05, 1], paume: [0, -1, 0], prise: 0, repere: 'monde' } });
    return { poses: [p(0.14, -4), p(-0.02, 2)], decor: [['tapis', { z: 0 }]], vue: [66, 12], cadre: [0.3, 3.0], cible: [0, 0.25, 0] };
  },
  etireEpaule: (D) => {
    const c = debout(D), p = (x) => aussi(c, { bras: { cible: [x, -0.04, 0.42], coude: [-0.2, -0.3, 1], doigts: [-1, 0.05, 0.1], paume: [0, -0.2, -1], prise: 0.1, repere: 'thorax', R: { cible: [-0.42, 0.02, 0.52], coude: [0.8, -1, 0.4], doigts: [-0.3, 1, 0], paume: [0, 0, -1], prise: 0.5, repere: 'thorax' } } });
    return { poses: [p(-0.66), p(-0.78)], decor: [], vue: [18, 8], cadre: [1.15, 2.9] };
  },
  etireTriceps: (D) => {
    const c = debout(D), p = (k) => aussi(c, { bras: { angles: [170, k, 140, 42], prono: 60, prise: 0.1, repere: 'monde', R: { cible: [-0.3, 0.5, -0.02], coude: [1, 0.6, -0.1], doigts: [-1, 0.1, 0], paume: [0, -0.8, 0.3], prise: 0.5, repere: 'monde' } } });
    return { poses: [p(4), p(-10)], decor: [], vue: [22, 8], cadre: [1.2, 3.0] };
  },
  etireFessier: (D) => {
    const c = allonge(D, { h: 0, pieds: 'non' }), p = (a) => aussi(c, { jambes: { angles: [a, 2, 92, 0], pointe: 0, R: { relatif: true, cible: [-1.75 * D.hanche, D.cuisse * 0.86 * sin(a) + 0.06 * cos(a), D.cuisse * 0.86 * cos(a) - 0.085], genou: [1, 0.35, -0.1], pointe: 0 } }, bras: { cible: [-0.12, 0.42, 0.72], coude: [1, 0.2, 0], doigts: [-0.3, 0.2, 1], paume: [-1, 0, 0], prise: 0.5, repere: 'monde' } });
    return { poses: [p(86), p(108)], decor: [['tapis', {}]], vue: [40, 16], cadre: [0.35, 2.7], cible: [0, 0.3, 0.1] };
  },
  papillon: (D) => {
    const p = (e, t) => ({ ancre: 'hanches', lieu: [0, 0.11, -0.12], bassin: [t, 0, 0], tronc: [4, 0, 0], tete: [0, 0, 0], jambes: { cible: [0.05, 0.1, 0.24], genou: [1, e, 0.35], pied: [-10, 40] }, bras: { cible: [-0.24, -0.66, 0.42], coude: [1, -0.1, -0.2], paume: [0, -1, 0], doigts: [-0.2, -0.3, 1], prise: 0.6, repere: 'monde' } });
    return { poses: [p(0.75, 2), p(0.28, 12)], decor: [['tapis', { z: 0 }]], vue: [28, 14], cadre: [0.45, 2.7] };
  },
  mobiliteSquat: (D) => {
    const bas = debout(D, { w: 0.24, pointe: 24, genou: 0.7, tibia: 32, cuisse: 104, tronc: 22 }), haut = debout(D, { w: 0.24, pointe: 24, genou: 0.4, tibia: 4, cuisse: 10, tronc: 82, dos: 20 });
    const h = { cible: [0.0, -0.9, 0.3], coude: [0.5, 0, -1], doigts: [0, -0.6, 0.8], paume: [0, -1, 0], prise: 0.2, repere: 'monde' };
    return { poses: [aussi(haut, { bras: h }), aussi(bas, { bras: { ...h, cible: [-0.22, -0.1, 0.42], coude: [1, -0.6, 0], doigts: [-0.4, 0.9, 0.2], paume: [-1, 0, 0] } })], decor: [], vue: [44, 10], cadre: [0.75, 3.3] };
  },
};

/* Interpolation générique entre deux poses de même forme */
const lisse = (t) => t * t * (3 - 2 * t);
function entre(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => entre(v, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? entre(a[k], b[k], t) : k in a ? a[k] : b[k]; return o; }
  return t < 0.5 ? a : b;
}
// t de 0 à 1 : un cycle complet (aller puis retour, ou boucle).
export function poseA(mvt, t) {
  const P = mvt.poses, n = P.length;
  if (mvt.boucle) { const x = (t % 1) * n, i = Math.floor(x); return entre(P[i], P[(i + 1) % n], mvt.continu ? x - i : lisse(Math.min(1, (x - i) * 1.25))); }
  const x = t % 1, aller = x < 0.5 ? x * 2 : 2 - x * 2, k = mvt.depart ? 1 - aller : aller;
  return entre(P[0], P[1], lisse(Math.max(0, Math.min(1, (k - 0.06) / 0.88))));
}
