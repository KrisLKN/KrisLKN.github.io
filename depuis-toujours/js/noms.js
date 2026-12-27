// Les noms écrits sur la Terre : États et points. Un nom n'en recouvre jamais un autre ; il apparaît et disparaît en douceur.
import * as M from './moteur.js';
import { $, borne } from './outils.js';

const toile = $('#noms'), c = toile.getContext('2d'); let D = 1, vus = new Map(), propre = true;
export function tailleNoms() { D = Math.min(2, devicePixelRatio || 1); toile.width = Math.round(M.W * D); toile.height = Math.round(M.H * D); }
export function effacer() { if (propre) return; propre = true; vus.clear(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, toile.width, toile.height); }

// Largeur d'un texte à 100 points, mesurée une seule fois
const largeurs = new Map(); let chargees = 0;
export function largeur(texte, police) { const k = police + '|' + texte; let w = largeurs.get(k); if (w == null) { c.font = `600 100px ${police}, Texte, sans-serif`; w = c.measureText(texte).width / 100; if (largeurs.size > 9000) largeurs.clear(); largeurs.set(k, w); } return w; }
document.fonts?.addEventListener?.('loadingdone', () => { largeurs.clear(); coupes.clear(); });
// Couper un nom en 1, 2 ou 3 lignes, pour l'écrire le plus grand possible dans un cercle
const coupes = new Map();
export function couper(texte, police) {
  const k = police + '|' + texte; if (coupes.has(k)) return coupes.get(k); const mots = texte.split(' '); let mieux = null;
  const essai = (lignes) => { const w = Math.max(...lignes.map((l) => largeur(l, police))), n = lignes.length, f = 1 / Math.hypot(w * .5, n * .52); if (!mieux || f > mieux.f * 1.06) mieux = { lignes, w, f }; };
  essai([texte]); for (let i = 1; i < mots.length; i++) { essai([mots.slice(0, i).join(' '), mots.slice(i).join(' ')]); for (let j = i + 1; j < mots.length && mots.length < 9; j++) essai([mots.slice(0, i).join(' '), mots.slice(i, j).join(' '), mots.slice(j).join(' ')]); }
  if (coupes.size > 6000) coupes.clear(); coupes.set(k, mieux); return mieux;
}

/* Un nom : { cle, x, y, f (taille), lignes, w (largeur à 1 point), police, poids, point (décalé à droite d'un point), couleur }.
   Les noms arrivent dans l'ordre d'importance. zone : place permise à l'écran. */
export function dessiner(noms, zone, dt, encre, voile, trait) {
  const pris = [], garde = new Map(); propre = false;
  const libre = (r) => { for (const q of pris) if (r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) return false; return true; };
  for (const n of noms) {
    const h = n.lignes.length * n.f * 1.06, w = n.w * n.f, avant = vus.get(n.cle); let r;
    if (n.point) { const g = avant ? avant.gauche : false, cote = (gauche) => [n.x + (gauche ? -(n.epingle ? 13 : 9) - w : n.epingle ? 13 : 9), n.y - h / 2, n.x + (gauche ? -9 : 13 + w), n.y + h / 2]; r = cote(g); n.gauche = g; if (r[2] > zone[2] || r[0] < zone[0] || !libre(r)) { r = cote(!g); n.gauche = !g; } } else r = [n.x - w / 2, n.y - h / 2, n.x + w / 2, n.y + h / 2];
    if (r[0] < zone[0] - (n.point ? 0 : w * .2) || r[2] > zone[2] + (n.point ? 0 : w * .2) || r[1] < zone[1] || r[3] > zone[3] || !libre(r)) { if (!n.epingle || n.x < 0 || n.x > zone[2] || n.y > zone[3] || n.y < zone[1]) continue; n.lignes = []; r = [n.x - 11, n.y - 11, n.x + 11, n.y + 11]; } // sans place pour son nom, le repère reste
    pris.push([r[0] - 3, r[1] - 1, r[2] + 3, r[3] + 1]); if (n.epingle) pris.push([n.x - 11, n.y - 11, n.x + 11, n.y + 11]); n.a = Math.min(1, (avant?.a || 0) + dt * 4.5); garde.set(n.cle, n); if (garde.size > 90) break;
  }
  // Ceux qui sortent s'effacent là où ils étaient
  for (const [k, n] of vus) if (!garde.has(k) && n.a > .05) { n.a -= dt * 6; n.part = true; if (n.a > 0) garde.set(k, n); }
  vus = garde; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, M.W, M.H); c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (trait) { const [a, b] = trait, n = 60; c.strokeStyle = '#ff8a30'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); let leve = true; for (let i = 0; i <= n; i++) { const [x, y, vu] = M.ecran(M.glisser(a, b, i / n)); if (vu) { if (leve) c.moveTo(x, y); else c.lineTo(x, y); } leve = !vu; } c.stroke(); c.setLineDash([]); }
  for (const n of vus.values()) if (n.epingle && !n.part) { c.beginPath(); c.arc(n.x, n.y, 7.5, 0, 7); c.fillStyle = n.epingle; c.fill(); c.lineWidth = 3; c.strokeStyle = `rgb(${voile})`; c.stroke(); }
  for (const n of vus.values()) {
    c.globalAlpha = borne(n.a, 0, 1) * (n.op ?? 1); c.font = `${n.point ? 600 : 400} ${n.f.toFixed(1)}px ${n.police}, Texte, sans-serif`; c.textAlign = n.point ? (n.gauche ? 'right' : 'left') : 'center'; const m = n.epingle ? 13 : 9, x = n.point ? n.x + (n.gauche ? -m : m) : n.x; c.strokeStyle = `rgba(${voile}, .82)`; c.lineWidth = Math.max(3, n.f * .24); c.fillStyle = n.couleur || encre;
    n.lignes.forEach((l, i) => { const y = n.y + (i - (n.lignes.length - 1) / 2) * n.f * 1.04; c.strokeText(l, x, y); c.fillText(l, x, y); });
  }
  c.globalAlpha = 1;
}
export const visibles = () => vus;
