// Ce que tous les écrans partagent : petites fonctions, langue, nombres, dates, mémoire de l'appareil.
export const RAYON = 6371, $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
export const borne = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
export const doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const COURBES = { douce: (t) => t * t * (3 - 2 * t), 'lente-fin': (t) => 1 - (1 - t) ** 3, 'lente-debut': (t) => t * t * t, lineaire: (t) => t };

/* ---------- Mémoire de l'appareil : langue, reprise du film, son, jeu ---------- */
const CLE = 'depuis-toujours';
export const memoire = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })();
export function retenir(quoi) { Object.assign(memoire, quoi); try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch { /* rien à garder */ } }

// L'état du site. mode : accueil, film, explorer, pays, frise ou jeu
export const etat = { mode: 'accueil', langue: memoire.langue || ((navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en'), t: 0, joue: false, vitesse: 1, libre: null, retour: null, fige: false };
export const dit = ([fr, en]) => (etat.langue === 'fr' ? fr : en);
export const nf = (o) => new Intl.NumberFormat(etat.langue === 'fr' ? 'fr-FR' : 'en-GB', o);
export const nombre = (x, chiffres = 0) => nf({ maximumFractionDigits: chiffres }).format(x);

/* ---------- Les dates ---------- */
export function dateEcrite(a, l = etat.langue) {
  const fr = l === 'fr', n = Math.abs(a); if (a <= -1e6) { const v = n / 1e6; const s = v >= 1000 ? [v / 1000, fr ? 'milliard' : 'billion', 2] : [v, fr ? 'million' : 'million', v < 10 ? 1 : 0]; const x = s[0].toLocaleString(fr ? 'fr-FR' : 'en-GB', { maximumFractionDigits: s[2], minimumFractionDigits: s[2] === 2 ? 2 : 0 }); return fr ? `il y a ${x} ${s[1]}${s[0] >= 2 ? 's' : ''} d'années` : `${x} ${s[1]} years ago`; }
  if (a < -12000) { const v = Math.round(n / 1000) * 1000; return fr ? `il y a ${nf().format(v)} ans` : `${nf().format(v)} years ago`; }
  if (a < -1000) { const p = n > 3500 ? 50 : 10, v = Math.round(n / p) * p; return fr ? `vers ${nf().format(v)} av. J.-C.` : `around ${nf().format(v)} BC`; } if (a < 0) return fr ? `${Math.round(n)} av. J.-C.` : `${Math.round(n)} BC`; return fr && a < 1000 ? `an ${Math.round(a)}` : a < 1000 ? `AD ${Math.round(a)}` : `${Math.round(a)}`;
}
// La même date, sans « vers » ni « il y a » : pour les intervalles et les étiquettes
export const dateCourte = (a, l = etat.langue) => dateEcrite(a, l).replace(/^(il y a|vers|around|an|AD) /, '');
// « 334 – 326 av. J.-C. », « 1804 – 1815 »
export function entreDeux(a, b) { if (a == null && b == null) return ''; if (b == null || a === b) return dateEcrite(a); const x = dateCourte(a), y = dateCourte(b), fin = / (av\. J\.-C\.|BC|d'années|years ago|ans)$/, m = y.match(fin); return `${m && x.endsWith(m[1]) ? x.replace(fin, '') : x} – ${y}`; }

/* ---------- Un élément HTML en une ligne ---------- */
export function el(nom, props = {}, ...enfants) { const e = document.createElement(nom); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else if (k === 'style') Object.assign(e.style, v); else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); e.append(...enfants.flat().filter((x) => x != null && x !== false)); return e; }
// À changer quand un fichier de données change : l'appareil ne garde pas l'ancien
export const VERSION = 3, adresseDonnee = (nom) => `./donnees/${nom}?v=${VERSION}`;
export const lireJson = async (nom) => { const r = await fetch(adresseDonnee(nom)); if (!r.ok) throw new Error(`${nom} : ${r.status}`); return r.json(); };
// Un fichier demandé une seule fois ; un échec n'est pas gardé
const recus = new Map(); export function donnees(nom) { if (!recus.has(nom)) recus.set(nom, lireJson(nom).catch((x) => { recus.delete(nom); throw x; })); return recus.get(nom); }
// Un tableau de nombres rangé en base 64 dans un fichier JSON
export const octets = async (nom) => { const t = atob((await donnees(nom + '.json')).b), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
