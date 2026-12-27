// La règle du temps : on la tire du doigt, l'année sous le repère change.
// Le temps n'avance pas partout au même pas : ces largeurs sont des choix.
import { $, borne, etat, dit, nombre, dateCourte } from './outils.js';
import { DECOR } from './moteur.js';
import { EPOQUES } from './monde.js';

// De, à, largeur en points, et façon de compter
export const PAS = [[-4540e6, -7e6, 900, 'log'], [-7e6, -1e4, 700, 'log'], [-1e4, -3300, 330, 'lin'], [-3300, 500, 1300, 'lin'], [500, 1500, 900, 'lin'], [1500, 1800, 640, 'lin'], [1800, 2026, 980, 'lin']];
const debuts = []; let long = 0; for (const p of PAS) { debuts.push(long); long += p[2]; } export const LONGUEUR = long;
export function versX(an) { an = borne(an, PAS[0][0], 2026); const k = Math.max(0, PAS.findIndex((p) => an <= p[1])), [a, b, l, t] = PAS[k]; return debuts[k] + l * (t === 'log' ? Math.log(a / an) / Math.log(a / b) : (an - a) / (b - a)); }
export function versAn(x) { x = borne(x, 0, LONGUEUR); let k = PAS.length - 1; while (debuts[k] > x) k--; const [a, b, l, t] = PAS[k], u = (x - debuts[k]) / l; return t === 'log' ? a * Math.pow(b / a, u) : a + (b - a) * u; }
// Une année entière, sans année zéro ; dans le temps profond, trois chiffres suffisent
export function arrondir(an) { if (an > -12000) { const a = Math.round(an); return a === 0 ? 1 : a; } const p = 10 ** (Math.floor(Math.log10(-an)) - 2); return Math.round(an / p) * p; }

const REPERES = [-4540e6, -4000e6, -3000e6, -2000e6, -1000e6, -540e6, -400e6, -300e6, -200e6, -100e6, -66e6, -50e6, -20e6, -10e6, -7e6, -4e6, -2e6, -1e6, -500000, -300000, -100000, -50000, -30000, -20000, -10000, -9000, -8000, -7000, -6000, -5000, -4000, -3000, -2500, -2000, -1500, -1000, -500, 1, 250, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1550, 1600, 1650, 1700, 1750, 1800, 1820, 1840, 1860, 1880, 1900, 1920, 1940, 1960, 1980, 2000, 2020];
const petite = (a) => { const n = Math.abs(a); return a <= -1e6 ? (n >= 1e9 ? nombre(n / 1e9, 2) + (etat.langue === 'fr' ? ' Md' : ' bn') : nombre(n / 1e6) + ' M') : a < -12000 ? nombre(n) : a < 0 ? `−${nombre(n)}` : String(a); };

/* ---------- Le dessin ---------- */
export function regle(toile, quandChange) {
  const c = toile.getContext('2d'); let an = 2026, x = versX(an), v = 0, tire = null, sale = true, W = 0, H = 0, D = 1, marques = [];
  const mesurer = () => { const r = toile.getBoundingClientRect(); D = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; toile.width = Math.round(W * D); toile.height = Math.round(H * D); sale = true; };
  new ResizeObserver(mesurer).observe(toile);
  function dessiner() {
    if (!W) return; c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); const g = x - W / 2, y0 = 20, h = H - 20;
    EPOQUES.forEach((ch, k) => { const a = versX(ch.periode[0]) - g, b = versX(ch.periode[1]) - g; if (b < 0 || a > W) return; const d = DECOR[ch.matiere]; const f = c.createLinearGradient(0, y0, 0, H); f.addColorStop(0, d.fond[1]); f.addColorStop(1, d.fond[0]); c.fillStyle = f; c.fillRect(a, y0, b - a + .5, h);
      // Le nom de l'époque reste visible tant qu'on est dedans
      c.save(); c.beginPath(); c.rect(a, y0, b - a, h); c.clip(); c.fillStyle = d.clair ? '#fff6e6' : '#1d140e'; c.font = `400 ${k === 0 ? 12 : 15}px ${ch.matiere}, serif`; c.textBaseline = 'alphabetic'; let t = ch.titre[etat.langue]; const place = b - a - 20; if (c.measureText(t).width > place) { t = t.split(/[,:]/)[0]; while (t && c.measureText(t + '…').width > place) t = t.includes(' ') ? t.slice(0, t.lastIndexOf(' ')) : ''; if (t && t !== ch.titre[etat.langue].split(/[,:]/)[0]) t += '…'; } const w = c.measureText(t).width; c.fillText(t, borne(10, a + 10, Math.max(a + 10, b - w - 10)), H - 9); c.restore(); });
    c.textAlign = 'center'; c.font = '600 13px Texte, sans-serif'; let dernier = -1e9; const encre = getComputedStyle(document.body).getPropertyValue('--encre').trim();
    for (const r of REPERES) { const p = versX(r) - g; if (p < -60 || p > W + 60) continue; c.fillStyle = encre; c.globalAlpha = .55; c.fillRect(p - .5, y0, 1, 9); c.globalAlpha = 1; const t = petite(r), w = c.measureText(t).width; if (p - w / 2 > dernier + 10) { c.fillText(t, p, 13); dernier = p + w / 2; } }
    c.textAlign = 'left'; for (const m of marques) { const p = versX(m) - g; if (p < -5 || p > W + 5) continue; const k = EPOQUES.findIndex((ch) => m <= ch.periode[1]), d = DECOR[EPOQUES[Math.max(0, k)].matiere]; c.fillStyle = d.clair ? '#ffcf8f' : '#8a2f12'; c.beginPath(); c.arc(p, y0 + 17, 2.6, 0, 7); c.fill(); }
    c.fillStyle = '#ff8a30'; c.fillRect(W / 2 - 1.5, 15, 3, H - 15); c.beginPath(); c.moveTo(W / 2 - 7, 12); c.lineTo(W / 2 + 7, 12); c.lineTo(W / 2, 21); c.fill();
  }
  const poser = (nx, dire = true) => { x = borne(nx, 0, LONGUEUR); const n = arrondir(versAn(x)); sale = true; if (n !== an) { an = n; if (dire) quandChange(an); } };
  toile.addEventListener('pointerdown', (e) => { toile.setPointerCapture(e.pointerId); tire = { x: e.clientX, t: performance.now(), d: 0, x0: e.clientX }; v = 0; });
  toile.addEventListener('pointermove', (e) => { if (!tire) return; const dx = e.clientX - tire.x, t = performance.now(); if (!dx) return; v = borne(-dx / Math.max(8, t - tire.t) * 1000, -3200, 3200); tire.d += Math.abs(dx); tire.x = e.clientX; tire.t = t; poser(x - dx); });
  const fin = (e) => { if (!tire) return; if (tire.d < 6 && e.type === 'pointerup') { const r = toile.getBoundingClientRect(); cible = borne(x + e.clientX - r.left - W / 2, 0, LONGUEUR); v = 0; } else if (performance.now() - tire.t > 90) v = 0; tire = null; };
  toile.addEventListener('pointerup', fin); toile.addEventListener('pointercancel', fin); toile.addEventListener('wheel', (e) => { e.preventDefault(); poser(x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .6); }, { passive: false });
  let cible = null;
  return {
    get an() { return an; }, get x() { return x; }, get tenue() { return !!tire; },
    aller(a, doucement) { v = 0; if (doucement) cible = versX(a); else { cible = null; x = versX(a); an = arrondir(a); sale = true; } },
    avancer(dt, defile) { if (cible != null) { const d = cible - x; if (Math.abs(d) < .3) { poser(cible); cible = null; } else poser(x + d * Math.min(1, dt * 5)); } else if (!tire && Math.abs(v) > 6) { poser(x + v * dt); v *= Math.exp(-dt * 3.2); } else if (defile && !tire) poser(x + defile * dt); if (sale) { sale = false; dessiner(); } },
    marquer(l) { marques = l; sale = true; }, refaire() { sale = true; }, occupe: () => !!tire || cible != null || Math.abs(v) > 6,
  };
}
