// Ce que l'application retient : lieu, heure affichée, réglages, carnet. Tout reste dans ce navigateur.
const CLE = 'ciel:';
const lire = (k, d) => { try { const v = localStorage.getItem(CLE + k); return v ? JSON.parse(v) : d; } catch { return d; } };
let plein = null; export const surPlein = (f) => { plein = f; };
export const garder = (...ks) => { for (const k of ks) try { localStorage.setItem(CLE + k, JSON.stringify(E[k])); } catch { plein?.(); } };
export const REGLAGES = { qualite: 'campagne', jourEtoile: 1, traits: 1, dessins: 1, nomsEtoiles: 1, nomsConst: 1, objets: 1, voie: 1, grille: 0, equateur: 0, ecliptique: 0, frontieres: 0, sol: 1, station: 1, rouge: 0, enLigne: 1, son: 0, champCamera: 63 };
export const PARIS = { nom: 'Paris', pays: 'FR', lat: 48.853, lon: 2.349, tz: 'Europe/Paris' };
export const E = { lieu: lire('lieu', null), reglages: { ...REGLAGES, ...lire('reglages', {}) }, vus: lire('vus', {}), scores: lire('scores', {}), villes: lire('villes', []), calage: lire('calage', null) };
export const ici = () => E.lieu || PARIS;
/* Heure affichée : en direct, ou une autre date que l'on peut faire avancer plus vite */
let base = 0, depuis = 0, vitesse = 1, direct = true; const suivis = new Set();
export const surTemps = (f) => { suivis.add(f); return () => suivis.delete(f); };
const dire = () => { for (const f of suivis) f(); };
export const temps = { get direct() { return direct; }, get vitesse() { return direct ? 1 : vitesse; }, get ms() { if (direct) return Date.now(); const e = (performance.now() - depuis) * vitesse; return base + (Math.abs(vitesse) > 5e4 ? Math.round(e / 864e5) * 864e5 : e); /* très vite : jour après jour, à la même heure, pour que le ciel ne tourne pas en rond */ }, get date() { return new Date(this.ms); },
  aller(ms, v = 0) { base = +ms; depuis = performance.now(); vitesse = v; direct = false; dire(); }, accelerer(v) { base = this.ms; depuis = performance.now(); vitesse = v; direct = false; dire(); }, maintenant() { direct = true; vitesse = 1; dire(); } };
// Fuseau du lieu choisi. Sans fuseau connu, celui de l'appareil.
export const tz = () => ici().tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
const fmts = new Map(), fmt = (o) => { const z = tz(), k = z + JSON.stringify(o); if (!fmts.has(k)) { let f; try { f = new Intl.DateTimeFormat('fr-FR', { timeZone: z, ...o }); } catch { f = new Intl.DateTimeFormat('fr-FR', o); } fmts.set(k, f); } return fmts.get(k); };
const heure0 = (d) => { const p = Object.fromEntries(fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value])); return [+p.hour % 24, p.minute]; };
export const heure = (d) => { if (!d) return '–'; const [a, b] = heure0(new Date(d)); return b === '00' ? `${a}\u00a0h` : `${a}\u00a0h\u00a0${b}`; };
export const heureNum = (d) => { const [a, b] = heure0(new Date(d)); return a + b / 60; };
export const jour = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => fmt(o).format(new Date(d)).replace(/(^|\s)1 (?=\p{L}{3})/u, '$11er ');
export const jourCourt = (d) => jour(d, { weekday: 'short', day: 'numeric', month: 'short' }), jourAn = (d) => jour(d, { day: 'numeric', month: 'long', year: 'numeric' });
// AAAA-MM-JJ et HH:MM dans le fuseau du lieu, pour les champs de saisie.
export const champs = (d) => { const p = Object.fromEntries(fmt({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(d)).map((x) => [x.type, x.value])); return [`${p.year}-${p.month}-${p.day}`, `${String(+p.hour % 24).padStart(2, '0')}:${p.minute}`]; };
// L'inverse : une date et une heure du lieu vers un instant.
export function instant(j, h = '12:00') { const vise = Date.parse(`${j}T${h}:00Z`); let t = vise; for (let i = 0; i < 3; i++) { const [a, b] = champs(t), ecart = Date.parse(`${a}T${b}:00Z`) - vise; if (!ecart) break; t -= ecart; } return new Date(t); }
// Le midi qui précède un instant, à l'heure du lieu : une nuit entière tient entre deux midis.
export const midi = (ms) => { const [j, hh] = champs(ms), t = +instant(j, '12:00'); return +hh.slice(0, 2) < 12 ? +instant(champs(t - 864e5)[0], '12:00') : t; };
