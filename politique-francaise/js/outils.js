// Les petits outils : lire les données, fabriquer la page, expliquer les mots.
export const $ = (s, d = document) => d.querySelector(s);
const garde = new Map(); export const lit = (f) => garde.get(f) || garde.set(f, fetch(`./donnees/${f}.json`).then((r) => { if (!r.ok) throw Error(f); return r.json(); }).catch((e) => { garde.delete(f); throw e; })).get(f);
const typo = (x) => x.replace(/ ([?!:;»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const bon = (x) => x !== null && x !== undefined && x !== false && x !== '';
export const el = (n, a = {}, ...c) => { const e = document.createElement(n); for (const [k, v] of Object.entries(a || {})) if (k.startsWith('on')) e[k] = v; else if (k.startsWith('aria-') && typeof v === 'boolean') e.setAttribute(k, v); else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); for (const x of c.flat(9)) if (bon(x)) e.append(typeof x === 'string' ? typo(x) : x); return e; };
export const poser = (z, ...c) => z.replaceChildren(...c.flat(9).filter(bon).map((x) => (typeof x === 'string' ? typo(x) : x)));
export const dessin = (d, c = 'ico') => { const s = el('span', { class: c, 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`; return s; };
export const nf = (n) => new Intl.NumberFormat('fr-FR').format(n), nu = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ř/g, 'r').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), haut = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const date = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er '), jourMois = (d) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }).replace(/^1 /, '1er ');
export const sauve = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('politique-' + k)); localStorage.setItem('politique-' + k, JSON.stringify(v)); } catch { return null; } };
export const euros = (n) => (Math.abs(n) >= 1e6 ? `${nf(Math.round(n / 1e5) / 10)} millions €` : `${nf(Math.round(n))} €`);
export const hote = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };
export const source = (u, t = 'Voir la source') => (u ? el('a', { class: 'source', href: u, target: '_blank', rel: 'noopener' }, t) : null);
// encre ou blanc selon la couleur du fond
const canal = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; export const encre = (c) => { const n = parseInt(c.slice(1), 16), l = .2126 * canal(n >> 16) + .7152 * canal(n >> 8 & 255) + .0722 * canal(n & 255); return 1.05 / (l + .05) >= 4 ? '#fff' : '#14171c'; };
export const plier = (titre, petit, f, ouvert) => { const d = el('details', { open: ouvert }, el('summary', {}, el('span', {}, titre, petit ? el('small', {}, petit) : null))), z = el('div', { class: 'plis' }); d.append(z); const remplir = () => { if (d.open && !z.firstChild) poser(z, f()); }; d.ontoggle = remplir; if (ouvert) remplir(); return d; };
export const plusDe = (l, n = 25) => { if (l.length <= n) return l; const b = el('button', { type: 'button', class: 'lien', onclick: () => b.replaceWith(...plusDe(l.slice(n), 60)) }, `Voir la suite (${l.length - n})`); return [...l.slice(0, n), b]; };
