// Le téléphone comme viseur : gyroscope et boussole donnent la direction du dos de l'appareil.
import { RAD, DEG, norme, croix, comb, pdt, azAlt, base, ecartAngle, angle, borne, horizon } from './maths.js';
import { E, garder } from './etat.js';
const VALIDE = 2 * 36e5; // un calage sert deux heures (choix) : après, l'écart de la boussole a pu changer
export const possible = () => 'DeviceOrientationEvent' in window && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
export const demande = () => typeof DeviceOrientationEvent?.requestPermission === 'function';
// Axes de l'appareil dans le repère (nord, ouest, haut), d'après les trois angles du navigateur.
export function axes(al, be, ga) { const a = al * RAD, b = be * RAD, g = ga * RAD, cA = Math.cos(a), sA = Math.sin(a), cB = Math.cos(b), sB = Math.sin(b), cG = Math.cos(g), sG = Math.sin(g), n = (e, no, u) => [no, -e, u]; return { x: n(cA * cG - sA * sB * sG, sA * cG + cA * sB * sG, -cB * sG), y: n(-sA * cB, cA * cB, sB), z: n(cA * sG + sA * sB * cG, sA * sG - cA * sB * cG, cB * cG) }; }
// Ce que montre l'écran, tourné ou non : devant (dos du téléphone) et haut.
export function regard(ax, ecran = 0) { const s = ecran * RAD, c = Math.cos(s), k = Math.sin(s); return { F: ax.z.map((v) => -v), U: comb(ax.y, c, ax.x, k) }; }
export class Viseur {
  constructor(voute) { Object.assign(this, { voute, actif: false, source: null, precision: null, nord: 0, ios: null, approx: false, F: null, U: null, calage: 0, cale: false, n: 0 }); this.lire = this.lire.bind(this); const c = E.calage; if (c && Date.now() - c.t < VALIDE) { this.calage = c.d; this.cale = true; } }
  // À appeler depuis un toucher : l'iPhone demande une autorisation.
  async demarrer() {
    if (!possible()) throw new Error('absent'); let refus = false; if (demande()) { let r; try { r = await DeviceOrientationEvent.requestPermission(true); } catch { r = 'refus'; } refus = r !== 'granted'; }
    this.n = 0; this.F = null; this.absolu = false; this.fige = false; this.ios = null; this.approx = false; this.debut = performance.now(); addEventListener('deviceorientationabsolute', this.lire); addEventListener('deviceorientation', this.lire); await new Promise((ok, ko) => { const t0 = performance.now(), v = () => (this.n > 0 && (this.source !== 'relatif' || performance.now() - t0 > 1100) ? ok() : performance.now() - t0 > (refus ? 1200 : 2600) ? ko(new Error(refus ? 'refus' : 'absent')) : setTimeout(v, 60)); v(); }).catch((e) => { this.arreter(); throw e; }); this.actif = true; this.voute.arreter(); this.voute.vise = true; return this;
  }
  arreter() { removeEventListener('deviceorientationabsolute', this.lire); removeEventListener('deviceorientation', this.lire); this.actif = false; this.voute.vise = false; this.F = null; }
  lire(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null || e.alpha === undefined) return; const abs = e.type === 'deviceorientationabsolute' || e.absolute === true, H = e.webkitCompassHeading; if (abs) this.absolu = true; else if (this.absolu) return;
    const ax = axes(e.alpha, e.beta, e.gamma), ecran = screen.orientation?.angle ?? window.orientation ?? 0, r = regard(ax, ecran); this.Ft = r.F; this.Ut = r.U; this.plat = Math.abs(ax.y[2]) < 0.88 && Math.abs(ax.x[2]) < 0.6 && ax.z[2] > 0.25; this.n++;
    if (abs) { this.source = 'absolu'; this.nord = 0; } else if (Number.isFinite(H) && H >= 0) {
      this.source = 'ios'; if (this.plat) this.precision = e.webkitCompassAccuracy >= 0 ? e.webkitCompassAccuracy : null; const hy = azAlt(ax.y)[0]; // Le cap du navigateur vise le haut du téléphone : il n'est sûr que tenu à plat ou un peu relevé.
      if (this.fige) { /* calé sur un astre : le gyroscope seul est plus sûr que la boussole */ } else if (this.plat && ax.y[2] < 0.82) { const d = ecartAngle(H, hy); if (this.ios === null || this.approx) { this.ios = d; this.approx = false; this.bons = 1; } else { this.bons++; this.ios += ecartAngle(d, this.ios) * (this.bons < 25 ? 1 / this.bons : 0.03); } } else if (this.ios === null && performance.now() - this.debut > 3500) { this.ios = ecartAngle(H, azAlt(r.F)[0]); this.approx = true; } this.nord = this.ios ?? 0;
    } else { this.source = 'relatif'; this.nord = 0; }
  }
  get pret() { return this.source === 'absolu' || (this.source === 'ios' && this.ios !== null) || (this.source === 'relatif' && this.cale); }
  // Correction totale autour de la verticale, en degrés.
  get tour() { return this.nord + (this.source === 'relatif' ? 0 : this.decl || 0) + this.calage; }
  // À chaque image : lissage doux quand on ne bouge pas, vif quand on tourne.
  pas(dt) { if (!this.actif || !this.Ft) return; if (!this.F) { this.F = this.Ft; this.U = this.Ut; } else { const g = angle(this.F, this.Ft) + angle(this.U, this.Ut) * 0.5, t = 0.24 - 0.205 * borne(g / 5, 0, 1), k = 1 - Math.exp(-dt / t); this.F = norme(comb(this.F, 1 - k, this.Ft, k)); const u = comb(this.U, 1 - k, this.Ut, k); this.U = norme(comb(u, 1, this.F, -pdt(u, this.F))); }
    const [az, alt] = azAlt(this.F), B = base(az, alt), roulis = Math.atan2(-pdt(this.U, B.slice(0, 3)), pdt(this.U, B.slice(3, 6))) * DEG; Object.assign(this.voute.vue, { az: (az + this.tour + 720) % 360, alt: borne(alt, -89.9, 89.9), roulis }); this.voute.sale = true; }
  // L'astre visé est au centre : l'écart entre sa vraie direction et celle de la boussole devient la correction.
  mesurer([az, alt]) { const [a, h] = azAlt(this.F); return { d: ecartAngle(az, a + this.nord + (this.source === 'relatif' ? 0 : this.decl || 0)), haut: h - alt }; }
  caler(d) { this.calage = d; this.cale = true; this.fige = this.ios !== null; E.calage = { d, t: Date.now() }; garder('calage'); }
  oublier() { this.calage = 0; this.cale = false; this.fige = false; E.calage = null; garder('calage'); }
}
