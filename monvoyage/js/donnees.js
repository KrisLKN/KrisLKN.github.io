// Ce que l'application retient, pour le profil ouvert.
import { garde } from './coffre.js';
import { calendrier, finVoyage, phase, trajets } from './modele.js';
import { jourDe } from './dom.js';

export const REGLAGES = { style: 'atlas', voir: { pays: 1, villes: 1, lieux: 1, photos: 1, trajets: 1, monuments: 1, nuages: 1 }, quad: 1, front: 1, jour: 0, temp: 0, theme: 'aucun', tourne: 0, maison: null, devise: 'EUR', enLigne: 1, voyage: null, sansApp: 0 };
const DEFAUT = { voyages: [], envies: [], visites: [], recentes: [], reglages: REGLAGES };
export const D = structuredClone(DEFAUT);
let alerte = () => {}; export const surEchec = (f) => { alerte = f; };
export function chargerDonnees() { for (const k in DEFAUT) { const v = garde.lire(k, null); D[k] = Array.isArray(DEFAUT[k]) ? (Array.isArray(v) ? v : []) : { ...structuredClone(DEFAUT[k]), ...(v || {}), voir: { ...REGLAGES.voir, ...(v?.voir || {}) } }; } }
export function sauver(...cles) { for (const k of cles) if (!garde.ecrire(k, D[k])) alerte(); }
export const voyage = () => D.voyages.find((v) => v.id === D.reglages.voyage) || D.voyages[0] || null;
export function choisirVoyage(id) { D.reglages.voyage = id; sauver('reglages'); }
export const garderVoyage = () => sauver('voyages');
// Le voyage en cours d'abord, puis le prochain, puis ceux sans date, puis les passés.
export const ranger = (l = D.voyages, auj = jourDe()) => { const r = { pendant: 0, avant: 1, libre: 2, apres: 3 }; return [...l].sort((a, b) => { const x = phase(a, auj), y = phase(b, auj); return r[x] - r[y] || (x === 'apres' ? (b.debut || '').localeCompare(a.debut || '') : (a.debut || '').localeCompare(b.debut || '')); }); };
export const estEnvie = (l) => D.envies.some((e) => meme(e, l));
export const meme = (a, b) => a.nom === b.nom && Math.abs(a.lat - b.lat) < 0.02 && Math.abs(a.lon - b.lon) < 0.02;
export const leger = (l) => ({ nom: l.nom, pays: l.pays || '', lat: +(+l.lat).toFixed(5), lon: +(+l.lon).toFixed(5), ...(l.tz ? { tz: l.tz } : {}), ...(l.region ? { region: l.region } : {}), ...(l.genre ? { genre: l.genre } : {}), ...(l.ville ? { ville: true } : {}), ...(l.estPays ? { estPays: true, k: l.k } : {}), ...(l.cat ? { cat: l.cat } : {}) });
export function basculerEnvie(l) { const i = D.envies.findIndex((e) => meme(e, l)); if (i >= 0) D.envies.splice(i, 1); else D.envies.unshift({ ...leger(l), vu: Date.now() }); sauver('envies'); return i < 0; }
export function retenir(l) { D.recentes = [leger(l), ...D.recentes.filter((x) => !meme(x, l))].slice(0, 12); sauver('recentes'); }
// D'où part l'utilisateur : le départ du voyage ouvert, sinon sa ville.
export const depuis = () => D.reglages.maison || voyage()?.depart || null;
export { calendrier, finVoyage, phase, trajets };
