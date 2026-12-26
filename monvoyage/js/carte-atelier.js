// Dessine la carte hors du fil principal, pour que le globe reste fluide.
import { Carte } from './carte.js';
const carte = new Carte(), base = new URL('../', import.meta.url).href;
let toile = null;
onmessage = async ({ data: q }) => {
  try {
    if (q.fin) { try { await carte.charger('10', base); } catch {} }
    await carte.charger('50', base);
    if (q.pays) return postMessage({ id: q.id, code: carte.pays(...q.pays) });
    if (!toile || toile.width !== q.w || toile.height !== q.h) toile = new OffscreenCanvas(q.w, q.h);
    carte.dessiner(toile.getContext('2d', { alpha: false }), q.w, q.h, q.bornes, q.options);
    const image = toile.transferToImageBitmap();
    postMessage({ id: q.id, image }, [image]);
  } catch (e) { postMessage({ id: q.id, erreur: String(e) }); }
};
