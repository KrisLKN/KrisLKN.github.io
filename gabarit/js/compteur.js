// Lecture d'un mouvement filmé : angles, répétitions, amplitude, tempo et conseils.
// Points MediaPipe : 11/12 épaules, 13/14 coudes, 15/16 poignets, 23/24 hanches, 25/26 genoux, 27/28 chevilles.
export const MOUV = {
  squat: { nom: 'Squat', ex: 'squat', angle: [23, 25, 27], haut: 155, bas: 115, but: 95, cadre: 'De trois quarts, corps entier visible.', partie: 'genou' },
  pompes: { nom: 'Pompes', ex: 'pompes', angle: [11, 13, 15], haut: 145, bas: 110, but: 95, cadre: 'De profil, téléphone au sol ou presque.', partie: 'coude' },
  fente: { nom: 'Fentes', ex: 'fente', angle: [23, 25, 27], haut: 150, bas: 118, but: 100, cadre: 'De profil, corps entier visible.', partie: 'genou avant' },
  curl: { nom: 'Curl', ex: 'curl-marteau', angle: [11, 13, 15], haut: 140, bas: 80, but: 60, cadre: 'De trois quarts, buste et bras visibles.', partie: 'coude' },
  developpe: { nom: 'Développé épaules', ex: 'developpe-epaules', angle: [11, 13, 15], haut: 145, bas: 100, but: 85, cadre: 'De face ou de trois quarts, bras visibles en haut.', partie: 'coude' },
  laterale: { nom: 'Élévations latérales', ex: 'laterales', angle: [23, 11, 13], inverse: true, haut: 145, bas: 112, but: 100, cadre: 'De face, bras visibles.', partie: 'épaule' },
  roumain: { nom: 'Soulevé roumain', ex: 'souleve-roumain', angle: [11, 23, 25], haut: 158, bas: 120, but: 100, cadre: 'De profil, corps entier visible.', partie: 'hanche' },
  traction: { nom: 'Tractions', ex: 'tractions', angle: [11, 13, 15], haut: 145, bas: 95, but: 75, cadre: 'De dos ou de trois quarts, barre visible.', partie: 'coude' },
};
const v = (a, b) => [b.x - a.x, b.y - a.y, b.z - a.z], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lg = (a) => Math.hypot(...a);
export const angle = (a, b, c) => { const u = v(b, a), w = v(b, c); return (Math.acos(Math.max(-1, Math.min(1, pt(u, w) / (lg(u) * lg(w) || 1)))) * 180) / Math.PI; };
const paire = (i) => (i % 2 ? i + 1 : i - 1);

export class Compteur {
  constructor(cle) { this.m = MOUV[cle]; this.cle = cle; this.reps = []; this.etat = null; this.lisse = null; this.images = []; }
  // pts : 33 points en mètres, t en secondes. Renvoie { angle, rep, conseil }.
  ajouter(pts, t) {
    const { angle: tri, inverse, haut, bas } = this.m, vis = (l) => Math.min(...l.map((i) => pts[i].visibility ?? 1)), autre = tri.map(paire), a = vis(tri), b = vis(autre);
    if (Math.max(a, b) < 0.5) return { perdu: true };
    const mes = (l) => angle(pts[l[0]], pts[l[1]], pts[l[2]]);
    // Un seul côté bien visible : on le suit. Les deux : on prend le plus plié pour la fente, la moyenne sinon.
    let brut = b < 0.5 || a > b + 0.25 ? mes(tri) : a < 0.5 || b > a + 0.25 ? mes(autre) : this.cle === 'fente' ? Math.min(mes(tri), mes(autre)) : (mes(tri) + mes(autre)) / 2;
    if (inverse) brut = 180 - brut;
    this.lisse = this.lisse === null ? brut : this.lisse + (brut - this.lisse) * 0.55;
    const s = this.lisse, out = { angle: inverse ? 180 - s : s };
    this.images.push({ t, s, pts: pts.map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) });
    if (this.images.length > 900) this.images.shift();
    if (this.etat === null) { if (s > haut) { this.etat = 'haut'; this.debut = this.images.length - 1; } return out; }
    if (this.etat === 'haut') {
      if (s > haut) this.depart = t;
      if (s < bas) { this.etat = 'bas'; this.min = s; this.tMin = t; this.t0 = this.depart ?? t; } else if (s < haut - 12) this.creux = Math.min(this.creux ?? 180, s); else if (this.creux !== undefined) { if (this.creux < haut - 14) out.conseil = 'ampleur'; this.creux = undefined; }
    } else {
      if (s < this.min) { this.min = s; this.tMin = t; }
      if (s > haut) {
        this.creux = undefined;
        this.etat = 'haut'; this.depart = t;
        const im = this.images.filter((x) => x.t >= this.t0 - 0.1), mx = Math.max(...im.map((x) => x.s)), rep = { min: inverse ? 180 - this.min : this.min, max: inverse ? 180 - mx : mx, ampli: mx - this.min, aller: this.tMin - this.t0, retour: t - this.tMin, images: im, defauts: this.controler(im) };
        if (rep.aller + rep.retour > 0.35) { this.reps.push(rep); out.rep = rep; out.conseil = rep.defauts[0] || (this.min > this.m.but + 12 ? 'ampleur' : rep.aller < 0.6 && ['squat', 'pompes', 'fente', 'roumain'].includes(this.cle) ? 'vite' : null); }
      }
    }
    return out;
  }
  controler(im) {
    const l = [], P = (x, i) => ({ x: x.pts[i][0], y: x.pts[i][1], z: x.pts[i][2] }), vu = (x, ...i) => i.every((k) => x.pts[k][3] > 0.6), bas = im.reduce((a, x) => (x.s < a.s ? x : a));
    if (this.cle === 'squat') {
      // Genoux qui rentrent : en bas, l'écart des genoux devient nettement plus petit que celui des chevilles.
      if (vu(bas, 25, 26, 27, 28)) { const g = lg(v(P(bas, 25), P(bas, 26))), c = lg(v(P(bas, 27), P(bas, 28))); if (c > 0.15 && g < c * 0.8) l.push('genoux'); }
      if (vu(bas, 11, 12, 23, 24)) { const dy = (P(bas, 23).y + P(bas, 24).y - P(bas, 11).y - P(bas, 12).y) / 2, d = lg(v({ x: (P(bas, 11).x + P(bas, 12).x) / 2, y: (P(bas, 11).y + P(bas, 12).y) / 2, z: (P(bas, 11).z + P(bas, 12).z) / 2 }, { x: (P(bas, 23).x + P(bas, 24).x) / 2, y: (P(bas, 23).y + P(bas, 24).y) / 2, z: (P(bas, 23).z + P(bas, 24).z) / 2 })); if (dy / d < Math.cos((58 * Math.PI) / 180)) l.push('buste'); }
    }
    if (this.cle === 'pompes') { const c = im.filter((x) => vu(x, 11, 23, 27) || vu(x, 12, 24, 28)).map((x) => (vu(x, 11, 23, 27) ? angle(P(x, 11), P(x, 23), P(x, 27)) : angle(P(x, 12), P(x, 24), P(x, 28)))); if (c.length > 3 && c.sort((a, b) => a - b)[Math.floor(c.length / 2)] < 152) l.push('bassin'); }
    if (this.cle === 'curl') { const c = im.filter((x) => vu(x, 11, 13, 23)).map((x) => angle(P(x, 23), P(x, 11), P(x, 13))); if (c.length > 3 && Math.max(...c) - Math.min(...c) > 38) l.push('coudes'); }
    return l;
  }
}
export const CONSEILS = {
  ampleur: { squat: 'Descends plus bas', pompes: 'Descends plus bas', fente: 'Descends plus bas', curl: 'Monte plus haut', developpe: 'Descends plus bas', laterale: 'Monte jusqu’aux épaules', roumain: 'Penche-toi davantage', traction: 'Monte plus haut' },
  vite: 'Descends plus lentement', genoux: 'Écarte les genoux', buste: 'Redresse le buste', bassin: 'Garde le corps droit', coudes: 'Garde les coudes fixes',
};
export const texteConseil = (c, cle) => (typeof CONSEILS[c] === 'object' ? CONSEILS[c][cle] : CONSEILS[c]);
// Courbe d'une répétition ramenée à n points, pour la comparer à une autre.
export function reechantillonner(im, n = 50) { const t0 = im[0].t, d = im.at(-1).t - t0 || 1; let j = 0; return Array.from({ length: n }, (_, i) => { const t = t0 + (d * i) / (n - 1); while (j < im.length - 2 && im[j + 1].t < t) j++; const a = im[j], b = im[Math.min(j + 1, im.length - 1)], k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0; return { t: t - t0, s: a.s + (b.s - a.s) * k, pts: a.pts.map((p, q) => p.map((x, r) => +(x + (b.pts[q][r] - x) * k).toFixed(3))) }; }); }
