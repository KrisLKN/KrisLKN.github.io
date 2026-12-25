// Les muscles suivis, et la zone que chacun occupe sur le corps au repos (peinte sur le maillage).
export const MUSCLES = {
  pectoraux: { nom: 'Pectoraux', vue: 'face', role: 'Ramènent les bras vers l’avant et vers l’intérieur : pousser, serrer.' },
  epaulesAv: { nom: 'Avant des épaules', vue: 'face', role: 'Lèvent les bras devant et aident à pousser.' },
  epaulesLat: { nom: 'Côté des épaules', vue: 'face', role: 'Écartent les bras sur les côtés. Elles donnent la largeur des épaules.' },
  epaulesArr: { nom: 'Arrière des épaules', vue: 'dos', role: 'Ramènent les bras vers l’arrière et stabilisent l’épaule.' },
  biceps: { nom: 'Biceps', vue: 'face', role: 'Plient le coude et tournent la paume vers le haut.' },
  triceps: { nom: 'Triceps', vue: 'dos', role: 'Tendent le coude. Ils forment la plus grande partie du bras.' },
  avantbras: { nom: 'Avant-bras', vue: 'face', role: 'Serrent la main et contrôlent le poignet.' },
  abdos: { nom: 'Abdominaux', vue: 'face', role: 'Rapprochent les côtes du bassin et gardent le tronc solide.' },
  obliques: { nom: 'Obliques', vue: 'face', role: 'Tournent et inclinent le buste, et l’empêchent de tourner.' },
  trapezes: { nom: 'Trapèzes', vue: 'dos', role: 'Montent et serrent les omoplates, tiennent la nuque.' },
  dorsaux: { nom: 'Grands dorsaux', vue: 'dos', role: 'Tirent les bras vers le bas et vers l’arrière. Ils donnent la largeur du dos.' },
  hautdos: { nom: 'Milieu du dos', vue: 'dos', role: 'Rapproche les omoplates et tient la posture.' },
  lombaires: { nom: 'Bas du dos', vue: 'dos', role: 'Redresse le tronc et protège la colonne sous la charge.' },
  fessiers: { nom: 'Fessiers', vue: 'dos', role: 'Tendent la hanche : se relever, sauter, courir.' },
  quadriceps: { nom: 'Quadriceps', vue: 'face', role: 'Tendent le genou.' },
  adducteurs: { nom: 'Adducteurs', vue: 'face', role: 'Rapprochent les cuisses et stabilisent le bassin.' },
  ischios: { nom: 'Ischio-jambiers', vue: 'dos', role: 'Plient le genou et tendent la hanche.' },
  mollets: { nom: 'Mollets', vue: 'dos', role: 'Tendent la cheville : se mettre sur la pointe des pieds.' },
};
export const NOMS = Object.keys(MUSCLES);

const doux = (x) => Math.max(0, Math.min(1, x));
const borne = (x, a, b, f) => doux((x - a) / f + 0.5) * doux((b - x) / f + 0.5);
// Pour chaque sommet : le muscle dominant (indice + 1, 0 = aucun) et sa force (0 à 1).
// p : position au repos, n : normale, os : position des articulations au repos.
export function peindre(positions, normales, dominant, noms, reperes, triangles) {
  const NB = NOMS.length, tout = new Float32Array((positions.length / 3) * NB);
  const id = new Uint8Array(positions.length / 3), force = new Float32Array(positions.length / 3), J = (n) => reperes[noms.indexOf(n)];
  const S = J('bras.L'), E = J('avantbras.L'), P = J('main.L'), H = J('cuisse.L'), K = J('jambe.L'), A = J('pied.L'), T = J('thorax'), N = J('cou');
  const v = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
  const repere = (a, b, avant) => {
    // Repère d'un membre : l'axe, la direction « avant » et le côté.
    const ax = v(a, b), L = len(ax), u = ax.map((c) => c / L), k = d(avant, u), f0 = avant.map((c, i) => c - u[i] * k), l = len(f0), f = f0.map((c) => c / l);
    const s = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
    return (p) => { const q = v(a, p); return { t: d(q, u) / L, av: d(q, f), co: d(q, s) }; };
  };
  // Bras : « avant » est la direction de pliure du coude, donc le côté biceps.
  const pli = v(E, P), bras = repere(S, E, pli), dehors = [0.75, 0.66, 0], avantbras = repere(E, P, dehors), cuisse = repere(H, K, [0, 0, 1]), jambe = repere(K, A, [0, 0, 1]);
  const partie = (i) => noms[dominant[i]].split('.')[0];
  for (let i = 0; i < id.length; i++) {
    const x = Math.abs(positions[3 * i]), y = positions[3 * i + 1], z = positions[3 * i + 2], p = [x, y, z], nz = normales[3 * i + 2], ny = normales[3 * i + 1], nx = normales[3 * i] * Math.sign(positions[3 * i] || 1), ou = partie(i), w = {};
    const haut = y - T[1]; // hauteur par rapport au bas du thorax
    if (['thorax', 'clavicule', 'dos', 'lombes', 'bassin', 'cou', 'bras'].includes(ou)) {
      const b = bras(p), surBras = ou === 'bras' ? 1 : 0;
      const ly = S[1] - y;
      if (!surBras || b.t < 0.42) {
        // Deltoïde : coiffe l'épaule, coupé en trois selon l'orientation.
        const coiffe = doux((x - S[0] * 0.86) / 0.03) * doux((0.4 - b.t) / 0.1) * doux((y - (S[1] - 0.13)) / 0.03);
        const ang = Math.atan2(nz, Math.max(0.001, Math.hypot(nx, ny)));
        w.epaulesAv = coiffe * doux((ang - 0.42) / 0.2);
        w.epaulesArr = coiffe * doux((-ang - 0.35) / 0.2);
        w.epaulesLat = coiffe * borne(ang, -0.4, 0.47, 0.2);
      }
      if (surBras) {
        const c = Math.atan2(b.co, b.av), a = Math.abs(c);
        w.biceps = doux((1.2 - a) / 0.25) * borne(b.t, 0.3, 0.97, 0.12);
        w.triceps = doux((a - 1.45) / 0.25) * borne(b.t, 0.18, 0.95, 0.12);
      }
      if (nz > -0.15 && !(surBras && b.t > 0.2)) {
        // Pectoraux : sous la clavicule, jusqu'au bas du thorax, du sternum vers l'épaule.
        const basPec = S[1] - 0.185 + 0.05 * doux((x - 0.1) / 0.09), hautPec = S[1] + 0.018 - 0.03 * doux(x / 0.16);
        w.pectoraux = borne(y, basPec, hautPec, 0.022) * doux((x - 0.006) / 0.01) * doux((S[0] * 0.98 - x) / 0.03) * doux((nz + 0.1) / 0.25);
        const bassinAv = H[1] + 0.02, colonne = 0.078 - 0.018 * doux((T[1] - y) / 0.25);
        w.abdos = borne(y, bassinAv - 0.005, S[1] - 0.2, 0.03) * doux((colonne - x) / 0.014) * doux((nz - 0.25) / 0.2) * 0.98;
        w.obliques = borne(y, H[1] + 0.075, S[1] - 0.255, 0.035) * doux((x - colonne - 0.008) / 0.016) * doux((nz + 0.35) / 0.25) * doux((0.97 - nz) / 0.1);
      }
      if (nz < 0.35) {
        const dosY = S[1] - y; // 0 à l'épaule, positif vers le bas
        const nuque = doux((y - (S[1] + 0.0)) / 0.03) * doux((0.155 - x) / 0.03) * doux((N[1] + 0.085 - y) / 0.03) * doux((0.55 - nz) / 0.3);
        // Trapèze : losange de la nuque au milieu du dos.
        const losange = doux(((0.125 - dosY * 0.52) - x) / 0.02) * borne(dosY, -0.02, 0.25, 0.03) * doux((-nz - 0.1) / 0.3);
        w.trapezes = Math.max(nuque, losange * doux((0.075 - x + doux(-dosY / 0.05 + 0.6) * 0.09) / 0.02));
        w.hautdos = borne(dosY, 0.005, 0.165, 0.03) * borne(x, 0.06, 0.165, 0.025) * doux((-nz - 0.15) / 0.25) * 0.97;
        w.dorsaux = borne(dosY, 0.13, 0.37, 0.035) * doux((x - 0.035 - doux((dosY - 0.25) / 0.12) * 0.03) / 0.02) * doux((0.25 - nz) / 0.3) * 0.99;
        w.lombaires = borne(dosY, 0.285, 0.44, 0.03) * doux((0.072 - x) / 0.018) * doux((-nz - 0.2) / 0.25);
      }
    }
    if (['bassin', 'cuisse', 'lombes'].includes(ou)) {
      const c = cuisse(p), bas = H[1] - y;
      if (nz < 0.45) w.fessiers = borne(bas, -0.075, 0.125, 0.04) * doux((0.12 - nz) / 0.35) * doux((x - 0.008) / 0.012);
      if (ou === 'cuisse' || bas > 0.02) {
        const a = Math.atan2(c.co, c.av), dedans = x < H[0] + (K[0] - H[0]) * doux(c.t) ? 1 : 0, r = Math.abs(a);
        w.quadriceps = borne(c.t, 0.09, 0.93, 0.07) * doux((1.5 - r + (dedans ? -0.55 * doux((0.62 - c.t) / 0.2) : 0.25)) / 0.22);
        w.adducteurs = dedans * borne(c.t, 0.08, 0.6, 0.08) * borne(r, 0.98, 2.2, 0.25) * 0.97;
        w.ischios = borne(c.t, 0.27, 0.95, 0.07) * doux((r - (dedans ? 2.1 : 1.95)) / 0.22);
      }
    }
    if (ou === 'jambe') {
      const c = jambe(p), a = Math.abs(Math.atan2(c.co, c.av));
      w.mollets = borne(c.t, 0.05, 0.68, 0.1) * doux((a - 1.3) / 0.25);
    }
    if (ou === 'avantbras' || ou === 'poignet') w.avantbras = borne(avantbras(p).t, 0.05, 0.82, 0.1);
    NOMS.forEach((nom, k) => { tout[i * NB + k] = w[nom] || 0; });
  }
  // Lisse les contours en moyennant avec les sommets voisins.
  const somme = new Float32Array(tout.length), voisins = new Uint8Array(id.length);
  for (let tour = 0; tour < 2; tour++) {
    somme.fill(0); voisins.fill(0);
    for (let t = 0; t < triangles.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = triangles[t + k], b = triangles[t + ((k + 1) % 3)];
      for (let m = 0; m < NB; m++) somme[a * NB + m] += tout[b * NB + m];
      voisins[a]++;
    }
    for (let i = 0; i < id.length; i++) if (voisins[i]) for (let m = 0; m < NB; m++) tout[i * NB + m] = tout[i * NB + m] * 0.4 + (somme[i * NB + m] / voisins[i]) * 0.6;
  }
  for (let i = 0; i < id.length; i++) {
    let best = 0, qui = 0;
    for (let m = 0; m < NB; m++) if (tout[i * NB + m] > best) { best = tout[i * NB + m]; qui = m + 1; }
    if (best > 0.12) { id[i] = qui; force[i] = Math.min(1, best * 1.15); }
  }
  return { id, force };
}
