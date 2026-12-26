// Profils de ce téléphone et stockage. Un profil avec code est chiffré : une clé au hasard protège les données,
// et cette clé est elle-même enfermée deux fois, par le code et par le code de secours. Rien ne quitte l'appareil.
import { xchacha20poly1305 } from '../vendor/chiffre.js';

export const REGLES_CODE = { min: 6, tours: 600000, essais: 5, attente: 30 }; // choix : longueur, tours PBKDF2, erreurs avant pause, première pause (s)
const LISTE = 'monvoyage:comptes', SESSION = 'monvoyage:session', MARQUE = 'x1:';
let id = null, cle = null; // profil ouvert et sa clé (null : sans code)

/* Outils */
const hasard = (n) => crypto.getRandomValues(new Uint8Array(n)), texte = (s) => new TextEncoder().encode(s);
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, debase = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enfermer = (k, donnees, nom) => { const n = hasard(24), x = xchacha20poly1305(k, n, texte(nom)).encrypt(donnees), r = new Uint8Array(24 + x.length); r.set(n); r.set(x, 24); return r; };
const sortir = (k, r, nom) => xchacha20poly1305(k, r.subarray(0, 24), texte(nom)).decrypt(r.subarray(24));
async function deriver(code, sel, tours) { const k = await crypto.subtle.importKey('raw', texte(code.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, k, 256)); }
const lireJSON = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
export const possible = () => !!globalThis.crypto?.subtle;

/* Stockage du profil ouvert */
const prefixe = (i) => `monvoyage@${i}-`, cles = (i) => { const p = prefixe(i), l = []; for (let n = 0; n < localStorage.length; n++) { const k = localStorage.key(n); if (k.startsWith(p)) l.push(k.slice(p.length)); } return l; };
const decoder = (k, brut) => JSON.parse(brut.startsWith(MARQUE) ? new TextDecoder().decode(sortir(cle, debase(brut.slice(3)), `${id}/${k}`)) : brut);
const coder = (k, v) => (cle ? MARQUE + b64(enfermer(cle, texte(JSON.stringify(v)), `${id}/${k}`)) : JSON.stringify(v));
export const garde = {
  lire(k, defaut) {
    let brut = null;
    try { brut = localStorage.getItem(prefixe(id) + k); if (brut === null) return defaut; return decoder(k, brut) ?? defaut; } catch (e) {
      // Valeur illisible : mise de côté avant d'être remplacée.
      if (brut !== null) { console.error(e); try { localStorage.setItem(`monvoyage:illisible/${id}/${k}`, brut); } catch {} }
      return defaut;
    }
  },
  ecrire(k, v) { try { localStorage.setItem(prefixe(id) + k, coder(k, v)); return true; } catch { return false; } },
  retirer(k) { try { localStorage.removeItem(prefixe(id) + k); } catch {} },
  tout() { const o = {}; try { for (const k of cles(id)) o[k] = decoder(k, localStorage.getItem(prefixe(id) + k)); } catch (e) { console.error(e); } return o; },
};
// Remet toutes les valeurs dans l'état voulu (chiffrées ou non), y compris après une interruption.
function uniformiser(veut = !!cle) { for (const k of cles(id)) { const b = localStorage.getItem(prefixe(id) + k); if (b.startsWith(MARQUE) !== veut) { const v = decoder(k, b), c = cle; if (!veut) cle = null; try { localStorage.setItem(prefixe(id) + k, coder(k, v)); } finally { cle = c; } } } }

/* Photos et pages consultées (IndexedDB). « photos » : date, lieu, miniature. « images » : la photo. « cache » : ce qui a été chargé en ligne. */
const base = (i = id) => new Promise((ok, ko) => { const r = indexedDB.open(`monvoyage@${i}`, 1); r.onupgradeneeded = () => { for (const m of ['photos', 'images', 'cache']) r.result.createObjectStore(m, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); r.onblocked = () => ko(new Error('bloqué')); });
const faire = async (magasin, mode, f) => { const b = await base(); try { return await new Promise((ok, ko) => { const t = b.transaction(magasin, mode), r = f(t.objectStore(magasin)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ko(t.error); }); } finally { b.close(); } };
// Un enregistrement chiffré : longueur des infos, infos en JSON, puis l'image.
const ouvrirBloc = (r, m) => { if (!r?.x) return r; const u = sortir(cle, r.x, `${id}/${m}/${r.id}`), n = new DataView(u.buffer, u.byteOffset).getUint32(0), o = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); return { id: r.id, ...o, ...(u.length > 4 + n ? { blob: new Blob([u.subarray(4 + n)], { type: 'image/jpeg' }) } : {}) }; };
async function fermerBloc({ blob, ...o }, m, clair) { if (!cle || clair) return blob ? { ...o, blob } : o; const { id: i, ...reste } = o, t = texte(JSON.stringify(reste)), b = blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array(0), u = new Uint8Array(4 + t.length + b.length); new DataView(u.buffer).setUint32(0, t.length); u.set(t, 4); u.set(b, 4 + t.length); return { id: i, x: enfermer(cle, u, `${id}/${m}/${i}`) }; }
export const photosBrutes = async () => (await faire('photos', 'readonly', (s) => s.getAll())).map((r) => ouvrirBloc(r, 'photos'));
export const mettrePhoto = async (p, image) => { if (image) { const i = await fermerBloc({ id: p.id, blob: image }, 'images'); await faire('images', 'readwrite', (s) => s.put(i)); } const r = await fermerBloc(p, 'photos'); return faire('photos', 'readwrite', (s) => s.put(r)); };
export const imagePhoto = async (i) => ouvrirBloc(await faire('images', 'readonly', (s) => s.get(i)), 'images')?.blob || null;
export const oterPhoto = async (i) => { await faire('images', 'readwrite', (s) => s.delete(i)); return faire('photos', 'readwrite', (s) => s.delete(i)); };
async function uniformiserPhotos(clair) { for (const m of ['photos', 'images']) for (const i of await faire(m, 'readonly', (s) => s.getAllKeys())) { const r = await faire(m, 'readonly', (s) => s.get(i)); if (!!r.x === !!clair) { const n = await fermerBloc(ouvrirBloc(r, m), m, clair); await faire(m, 'readwrite', (s) => s.put(n)); } } }
let conversion = null;
const convertir = (clair) => (conversion ??= uniformiserPhotos(clair).then(() => { modifier(id, (c) => { delete c.conv; }); }).finally(() => { conversion = null; }));
/* Pages déjà consultées, relues hors ligne. Avec un code, le nom de la page est lui aussi masqué. */
const nomCache = async (k) => (cle ? b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array([...cle, ...texte(k)])))) : k);
export async function lireCache(k) { try { const n = await nomCache(k), r = ouvrirBloc(await faire('cache', 'readonly', (s) => s.get(n)), 'cache'); return r ? { t: r.t, v: r.v } : null; } catch { return null; } }
export async function ecrireCache(k, v) { try { const r = await fermerBloc({ id: await nomCache(k), t: Date.now(), v }, 'cache'); await faire('cache', 'readwrite', (s) => s.put(r)); } catch {} }
export const viderCache = () => faire('cache', 'readwrite', (s) => s.clear()).catch(() => {});
export async function menageCache(max = 400) { try { const l = await faire('cache', 'readonly', (s) => s.getAllKeys()); if (l.length > max) await viderCache(); } catch {} }

/* Profils */
export const comptes = () => { const l = lireJSON(localStorage, LISTE); return Array.isArray(l) ? l.filter((c) => c && c.id !== undefined) : []; };
const garderListe = (l) => localStorage.setItem(LISTE, JSON.stringify(l)), modifier = (i, f) => { const l = comptes(), c = l.find((x) => x.id === i); if (c) { f(c); garderListe(l); } return c; };
export const actif = () => comptes().find((c) => c.id === id) || null;
export const nomLibre = (nom, sauf) => !comptes().some((c) => c.id !== sauf && c.nom.toLowerCase() === nom.trim().toLowerCase());
function ouvrirAvec(i, k, rester) {
  id = i; cle = k;
  const s = JSON.stringify({ id: i, cle: k ? b64(k) : null });
  sessionStorage.setItem(SESSION, s);
  if (rester) localStorage.setItem(SESSION, s); else localStorage.removeItem(SESSION);
  modifier(i, (c) => { c.vu = Date.now(); delete c.essais; delete c.attente; });
  try { uniformiser(); } catch (e) { console.error(e); }
  if (actif()?.conv) convertir(!k).catch((e) => console.error(e)); // reprend un chiffrement des photos interrompu
}
// Reprend le profil déjà ouvert dans cet onglet, ou celui où l'on a choisi de rester connecté.
export function reprendreSession() {
  for (const s of [sessionStorage, localStorage]) { const x = lireJSON(s, SESSION), c = x && comptes().find((y) => y.id === x.id); if (c && !!c.code === !!x.cle) { ouvrirAvec(c.id, x.cle ? debase(x.cle) : null, s === localStorage || !!localStorage.getItem(SESSION)); return true; } }
  return false;
}
export const reste = () => !!localStorage.getItem(SESSION);
export function rester(oui) { if (oui) localStorage.setItem(SESSION, sessionStorage.getItem(SESSION)); else localStorage.removeItem(SESSION); }
export function deconnecter() { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION); sessionStorage.setItem('monvoyage:choisir', '1'); location.replace(location.pathname); }
export function ouvrirSansCode(i) { const c = comptes().find((x) => x.id === i); if (!c || c.code) throw new Error('code'); ouvrirAvec(i, null, false); }
// Premier lancement : un profil sans code s'ouvre tout seul, sans rien demander.
export function premier() { garderListe([{ id: 'a', nom: 'Moi', cree: Date.now(), code: null }]); ouvrirAvec('a', null, false); }

const LETTRES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sans I, L, O ni U, faciles à confondre
const nouveauSecours = () => [...hasard(20)].map((x) => LETTRES[x & 31]).join('').replace(/(.{5})(?=.)/g, '$1-');
export const lireSecours = (t) => t.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
async function serrure(k, code) { const sel = hasard(16), t = REGLES_CODE.tours, secours = nouveauSecours(), s2 = hasard(16); return [{ sel: b64(sel), tours: t, cle: b64(enfermer(await deriver(code, sel, t), k, 'code')), secours: { sel: b64(s2), cle: b64(enfermer(await deriver(lireSecours(secours), s2, t), k, 'secours')) } }, secours]; }
export function defautCode(code, nom = '') {
  const c = code.toLowerCase(), suite = '01234567890', pareil = /^(.)\1*$/.test(c);
  if (code.length < REGLES_CODE.min) return `Au moins ${REGLES_CODE.min} caractères.`;
  if (pareil || suite.includes(c) || [...suite].reverse().join('').includes(c) || ['azerty', 'qwerty', 'motdepasse', 'password'].includes(c) || (nom && c.includes(nom.trim().toLowerCase()) && nom.trim().length > 3)) return 'Ce code se devine trop vite. Choisis-en un autre.';
  return '';
}
// Crée un profil vide et l'ouvre. Renvoie le code de secours s'il y a un code.
export async function creer(nom, code) {
  const i = b64(hasard(6)).replace(/[^a-zA-Z0-9]/g, '') + Date.now().toString(36), k = code ? hasard(32) : null, [s, secours] = code ? await serrure(k, code) : [null, null];
  garderListe([...comptes(), { id: i, nom: nom.trim(), cree: Date.now(), code: s }]);
  ouvrirAvec(i, k, false);
  return secours;
}
// Attente restante en secondes après trop d'erreurs.
export const attente = (i) => Math.max(0, Math.ceil(((comptes().find((c) => c.id === i)?.attente || 0) - Date.now()) / 1000));
const rate = (i) => modifier(i, (c) => { c.essais = (c.essais || 0) + 1; if (c.essais >= REGLES_CODE.essais) c.attente = Date.now() + 1000 * Math.min(900, REGLES_CODE.attente * 2 ** (c.essais - REGLES_CODE.essais)); });
async function tester(i, code, secours) {
  const c = comptes().find((x) => x.id === i), v = secours ? c?.code?.secours : c?.code;
  if (!v || attente(i)) return null;
  try { return sortir(await deriver(secours ? lireSecours(code) : code, debase(v.sel), c.code.tours), debase(v.cle), secours ? 'secours' : 'code'); } catch { rate(i); return null; }
}
export async function connecter(i, code, garder) { const k = await tester(i, code, false); if (!k) return false; ouvrirAvec(i, k, garder); return true; }
export const verifier = async (code) => !!(await tester(id, code, false));
// Code oublié : le code de secours ouvre le profil, puis on choisit un nouveau code. L'ancien code de secours ne marche plus.
export async function secourir(i, secours, code) { const k = await tester(i, secours, true); if (!k) return null; const [s, neuf] = await serrure(k, code); modifier(i, (c) => { c.code = s; }); ouvrirAvec(i, k, false); return neuf; }
// Ajoute ou change le code du profil ouvert.
export async function poserCode(code) {
  const avant = cle, k = avant || hasard(32), [s, secours] = await serrure(k, code);
  modifier(id, (c) => { c.code = s; if (!avant) c.conv = 1; });
  ouvrirAvec(id, k, reste());
  if (!avant) { await convertir(false); await viderCache(); if (cles(id).some((x) => !localStorage.getItem(prefixe(id) + x).startsWith(MARQUE))) { await enleverCode(); throw new Error('place'); } }
  return secours;
}
export async function enleverCode() { uniformiser(false); modifier(id, (c) => { c.conv = 1; }); await convertir(true); modifier(id, (c) => { c.code = null; }); ouvrirAvec(id, null, false); await viderCache(); }
export const renommer = (nom) => modifier(id, (c) => { c.nom = nom.trim(); });
export async function supprimerProfil(i) {
  for (const k of cles(i)) localStorage.removeItem(prefixe(i) + k);
  for (let n = localStorage.length - 1; n >= 0; n--) { const k = localStorage.key(n); if (k?.startsWith(`monvoyage:illisible/${i}/`)) localStorage.removeItem(k); }
  garderListe(comptes().filter((c) => c.id !== i));
  if (lireJSON(localStorage, SESSION)?.id === i) localStorage.removeItem(SESSION);
  if (lireJSON(sessionStorage, SESSION)?.id === i) sessionStorage.removeItem(SESSION);
  await new Promise((ok) => { const r = indexedDB.deleteDatabase(`monvoyage@${i}`); r.onsuccess = r.onerror = r.onblocked = ok; });
}
