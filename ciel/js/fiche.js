// Tout ce que l'on dit d'une chose du ciel : où elle est, quand la voir, ce qu'elle est.
import { h, ico, svg, nombre } from './dom.js';
import { DEG, borne, azAlt, raDec, fois, auVent, vent, hauteurMots, mod } from './maths.js';
import { E, ici, temps, garder, heure, jour, jourCourt, midi } from './etat.js';
import { CORPS, IDS, UA, AL_MIN, matrice, positions, ou, lever, coucher, passage, hauteur, eclat, phaseLune, constellationDe, observateur, A } from './astres.js';
import { duConst, leConst, TYPES_OBJET } from './catalogue.js';
import { temperature } from './voute.js';
import { cat, V, C, viseur, choisir, regarder, viser } from './ciel.js';
import { montrer, ouvrir, remplacer, rafraichir, fermer, rang, cote, dire } from './coquille.js';
import { miniature, tracer } from './vignettes.js';

const minus = (t) => t[0].toLowerCase() + t.slice(1), maju = (t) => t[0].toUpperCase() + t.slice(1);
// « la Lune », « l’étoile polaire », « le Lion », « la galaxie d’Andromède »
export function article(o, debut = false) {
  const n = cat.nom(o); let t = n; if (o.t === 'astre') t = CORPS[o.k].article; else if (o.t === 'const') t = leConst(cat.constellations[o.k].id, n); else if (o.t === 'etoile') t = /^Étoile/.test(n) ? `l’${minus(n)}` : n;
  else if (/^(Galaxie|Nébuleuse|Boîte|Petite|Grande|Croix|Ceinture|Théière|Faucille|Fausse)/.test(n)) t = `la ${minus(n)}`; else if (/^(Amas|Hexagone)/.test(n)) t = `l’${minus(n)}`; else if (/^Pléiades/.test(n)) t = `les ${n}`; else if (/^(Grand|Petit|Double|Nuage|Triangle|Cintre|W )/.test(n)) t = `le ${n[0] === 'W' ? n : minus(n)}`; return debut ? maju(t) : t;
}
export const feminin = (o) => /^(la |l’étoile)/.test(article(o)) || o.t === 'etoile' || o.k === 'Venus';
export const typeDe = (o) => (o.t === 'astre' ? CORPS[o.k].type : o.t === 'etoile' ? `Étoile ${duConst(cat.constEtoile(o.k), cat.constellations[cat.parId[cat.constEtoile(o.k)]]?.nom || '')}` : o.t === 'const' ? 'Constellation' : o.t === 'figure' ? 'Groupe d’étoiles' : o.t === 'objet' ? TYPES_OBJET[cat.objets[o.k].t] : 'Satellite');

/* ---- Où et quand ---- */
const memo = new Map(), cibleDe = (o) => (o.t === 'astre' ? { corps: o.k } : { v: cat.dir(o) });
// Prochain lever et prochain coucher, gardés cinq minutes.
export function horaires(o, date = temps.date) {
  const l = ici(), k = `${cat.cle(o)}|${l.lat}|${l.lon}|${Math.floor(date / 3e5)}`; let r = memo.get(k); if (r) return r; if (memo.size > 400) memo.clear(); const c = cibleDe(o);
  if (o.t !== 'astre') { const [, d] = raDec(c.v), haut = 90 - Math.abs(l.lat - d), bas = -90 + Math.abs(l.lat + d); if (haut < -0.4) r = { jamais: true, haut }; else if (bas > 0.4) r = { toujours: true, haut }; else r = { haut }; } else r = {};
  if (!r.jamais) { try { const t = new Date(date); if (!r.toujours) { r.lever = lever(c, l, t); r.coucher = coucher(c, l, t); } r.passage = passage(c, l, t); } catch {} } memo.set(k, r); return r;
}
export const position = (o) => azAlt(V.versHorizon(C.dir(o)));
export function phraseOu(o) { const [az, alt] = position(o), d = auVent(az); return alt < -0.3 ? 'Sous l’horizon' : alt > 72 ? 'Presque au-dessus de ta tête' : `${maju(d)}, ${hauteurMots(alt)}`; }
export function phraseCourte(o) { if (o.t === 'sat') return o.detail?.() || 'Satellite'; const [, alt] = position(o); if (alt >= -0.3) { const [az] = position(o); return `${typeDe(o)} · ${alt > 72 ? 'au-dessus de ta tête' : `${auVent(az)}, ${hauteurMots(alt)}`}`; } const q = horaires(o); return q.jamais ? `Ne se lève jamais ici` : q.lever ? `Sous l’horizon · se lève à ${heure(q.lever)}` : 'Sous l’horizon'; }
// Prochain moment où l'astre est bien visible : ciel assez sombre, 15° au-dessus de l'horizon (choix). Cherche jusqu'à un an.
export function prochaineFois(o, { haut = 15, depuis = temps.ms } = {}) {
  const l = ici(), pas = 12 * 6e4, m = magDe(o), sombre = o.k === 'Moon' ? 2 : m < -3 ? -3 : m < 1.6 ? -7 : -11, h0 = horaires(o); if (h0.jamais) return null; const seuil = Math.min(haut, (h0.haut ?? 90) - 3); if (o.k === 'Sun') return h0.lever || null;
  for (let j = 0; j < 366; j += j < 3 ? 1 : 3) for (let i = 0, p = null; i < 120; i++) { const t = new Date(depuis + j * 864e5 + i * pas), M = matrice(t, l); if (!(i % 20)) p = positions(t, l); if (hauteur(M, p.Sun.u) <= sombre && hauteur(M, o.t === 'astre' ? p[o.k].u : cat.dir(o)) >= seuil) return t; } return null;
}
export const magDe = (o) => cat.magnitude(o, V.mags) ?? (o.t === 'const' ? Math.min(...cat.constellations[o.k].lignes.flat().map((i) => cat.mag[i])) : o.t === 'figure' ? Math.min(...cat.figures[o.k].lignes.flat().map((i) => cat.mag[i])) : 3);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
// Mois où la direction passe au plus haut vers 22 h, heure du Soleil.
export function moisDuSoir(v) { const [ra] = raDec(v), j = mod(80 + ((ra / 15 - 10) / 24) * 365.25, 365.25); return MOIS[new Date(Date.UTC(2026, 0, 1) + j * 864e5).getUTCMonth()]; }

/* ---- Courbe de hauteur sur 24 heures, de midi à midi ---- */
export function courbe(o) {
  const l = ici(), d = temps.date, t0 = midi(+d), W = 340, H = 104, y = (a) => 88 - (borne(a, -12, 90) / 90) * 78, u = o.t === 'astre' ? null : cat.dir(o), pts = [], sol = []; let p = null;
  for (let i = 0; i <= 96; i++) { const t = new Date(t0 + i * 9e5), M = matrice(t, l); if (!(i % 8)) p = positions(t, l); pts.push([(i / 96) * W, hauteur(M, u || p[o.k].u)]); sol.push(hauteur(M, p.Sun.u)); }
  const bandes = [], seuils = [[-0.8, '#2c4c86'], [-6, '#223b70'], [-12, '#182b58'], [-18, '#101e42']], teinte = (a) => (seuils.find((s) => a > s[0]) || [0, '#0a1430'])[1]; let deb = 0; for (let i = 1; i <= 96; i++) if (i === 96 || teinte(sol[i]) !== teinte(sol[deb])) { bandes.push(svg('rect', { x: (deb / 96) * W, y: 0, width: ((i - deb) / 96) * W + 0.6, height: 88, fill: teinte(sol[deb]) })); deb = i; }
  const chemin = pts.map(([x, a], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y(a).toFixed(1)}`).join(''), x0 = ((+d - t0) / 864e5) * W, heures = [6, 12, 18];
  return h('div', svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', role: 'img', 'aria-label': `Hauteur ${duNom(o)} sur 24 heures`, style: 'display:block;border-radius:12px;background:#0b1329' }, svg('defs', {}, svg('clipPath', { id: 'ho' }, svg('rect', { x: 0, y: 0, width: W, height: 88 }))), ...bandes, ...[30, 60].map((a) => svg('path', { d: `M0 ${y(a)}H${W}`, stroke: 'rgb(200 215 255 / .16)', 'stroke-width': 1 })), svg('path', { d: chemin, fill: 'none', stroke: '#ffcf6b', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'clip-path': 'url(#ho)' }), svg('path', { d: `M0 88H${W}`, stroke: '#7f93c4', 'stroke-width': 1.2 }), svg('path', { d: `M${x0} 0V88`, stroke: '#fff', 'stroke-width': 1.4, 'stroke-dasharray': '3 3' }), ...heures.map((q, i) => { const t = svg('text', { x: ((6 + i * 6) / 24) * W, y: 101, fill: '#b1bbd6', 'font-size': 11, 'text-anchor': 'middle' }); t.textContent = ['18 h', 'minuit', '6 h'][i]; return t; }), (() => { const t = svg('text', { x: borne(x0, 24, W - 24), y: 11, fill: '#fff', 'font-size': 10.5, 'text-anchor': x0 > W / 2 ? 'end' : 'start', dx: x0 > W / 2 ? -5 : 5 }); t.textContent = temps.direct ? 'maintenant' : 'heure choisie'; return t; })()));
}
export const duNom = (o) => { const a = article(o); return /^le /.test(a) ? `du ${a.slice(3)}` : /^les /.test(a) ? `des ${a.slice(4)}` : /^(la |l’)/.test(a) ? `de ${a}` : /^[AEÉIOUHaeéiouh]/.test(a) ? `d’${a}` : `de ${a}`; };

/* ---- Chiffres ---- */
const FAITS = { // valeurs des fiches de la NASA, arrondies
  Mercury: ['59 jours', '88 jours', 'aucune', '−180 à 430 °C', 'La plus petite planète et la plus proche du Soleil. Elle ne s’en écarte jamais beaucoup : on ne la voit que juste après le coucher du Soleil, ou juste avant son lever.'],
  Venus: ['243 jours, à l’envers', '225 jours', 'aucune', 'environ 465 °C', 'La planète la plus brillante. On l’appelle l’étoile du Berger. C’est la plus chaude : son air épais retient la chaleur.'],
  Mars: ['24 h 37 min', '687 jours', '2', 'environ −65 °C en moyenne', 'La planète rouge, couverte de poussière de fer rouillé. Elle porte Olympus Mons, le plus grand volcan connu du système solaire.'],
  Jupiter: ['9 h 56 min', '12 ans', 'plus de 100', 'environ −110 °C en haut des nuages', 'La plus grosse planète. Dans des jumelles bien calées, quatre de ses lunes se voient, alignées de chaque côté.'],
  Saturn: ['10 h 42 min', '29 ans', 'plus de 280', 'environ −140 °C en haut des nuages', 'Ses anneaux sont faits de glace et de roche. Une petite lunette suffit pour les voir.'],
  Uranus: ['17 h 14 min, à l’envers', '84 ans', 'au moins 28', 'environ −195 °C en haut des nuages', 'Elle tourne couchée sur le côté. À la limite de l’œil nu : il faut des jumelles et savoir où viser.'],
  Neptune: ['16 h 7 min', '165 ans', 'au moins 16', 'environ −200 °C en haut des nuages', 'La plus lointaine des planètes. Invisible à l’œil nu. Trouvée en 1846 grâce au calcul.'] };
const eclatMots = (m) => (m < -4.6 ? 'éblouissant' : m < -1 ? 'très brillant' : m < 1.5 ? 'brillant' : m < 3.5 ? 'moyen' : m < 5 ? 'faible' : m < 6.2 ? 'à la limite de l’œil nu' : m < 9 ? 'jumelles nécessaires' : 'télescope nécessaire');
const eclatF = (m) => (m < -1 ? 'très brillante' : m < 1.5 ? 'brillante' : m < 3.5 ? 'moyenne' : m < 5 ? 'faible' : 'à peine visible');
export const outil = (m) => (m < 4.6 ? 'à l’œil nu' : m < 8 ? 'aux jumelles' : 'au télescope'); // seuils choisis
const al = (d) => (d < 20 ? nombre(d, 1) : nombre(Number(d.toPrecision(d < 1000 ? 3 : 2)))), distanceLoin = (d) => (d >= 1e6 ? `${nombre(d / 1e6, 1)} million${d >= 2e6 ? 's' : ''} d’années-lumière` : `${al(d)} années-lumière`);
const km = (v) => (v >= 1e9 ? `${nombre(v / 1e9, 2)} milliard${v >= 2e9 ? 's' : ''} de km` : v >= 1e6 ? `${nombre(v / 1e6, v < 1e8 ? 1 : 0)} millions de km` : `${nombre(Math.round(v / 100) * 100)} km`);
export function chiffres(o) {
  const l = [], p = V.pos, d = temps.date; const mag = (m) => l.push(['Éclat', `${nombre(m, 1)}`, eclatMots(m)]);
  if (o.t === 'astre') { const c = CORPS[o.k], q = p[o.k], dk = q.dist * UA, mn = q.dist * AL_MIN; if (o.k !== 'Sun' && o.k !== 'Moon') mag(V.mags[o.k]);
    if (o.k === 'Moon') { const f = phaseLune(d); l.push(['Phase', f.nom, `${nombre(f.part * 100)} % éclairée`]); for (const [t, a] of [['Pleine Lune', 180], ['Nouvelle Lune', 0]]) { const x = A.SearchMoonPhase(a, d, 32)?.date; if (x) l.push([t, jourCourt(x), heure(x)]); } }
    l.push(['Distance', km(dk), o.k === 'Moon' ? `sa lumière met ${nombre(dk / 299792.458, 1)} s` : `sa lumière met ${mn < 100 ? `${nombre(mn, 0)} min` : `${nombre(mn / 60, 1)} h`}`], ['Diamètre', `${nombre(Math.round((c.r * 2) / (c.r > 1e5 ? 1000 : 10)) * (c.r > 1e5 ? 1000 : 10))} km`, `${nombre(c.r / 6371, c.r < 1e4 ? 2 : 1)} fois la Terre`]);
    if (FAITS[o.k]) { const f = FAITS[o.k]; l.push(['Partie éclairée', `${nombre(eclat(o.k, d).phase_fraction * 100)} %`], ['Un tour sur elle-même', f[0]], ['Un tour du Soleil', f[1]], ['Lunes connues', f[2]], ['Température', f[3]]); } else if (o.k === 'Sun') l.push(['Surface', 'environ 5 500 °C'], ['Lever', heure(horaires(o).lever)], ['Coucher', heure(horaires(o).coucher)]); }
  if (o.t === 'etoile') { const i = o.k, q = cat.qual[i], D = cat.dist[i]; mag(cat.mag[i]); if (D > 0 && q < 3) { l.push(['Distance', distanceLoin(D), q === 1 ? 'environ' : q === 2 ? 'mesure peu précise' : '']); if (q < 2 && D < 2500) { const an = new Date(d).getUTCFullYear() - Math.round(D); l.push(['Lumière partie vers', an > 0 ? `l’an ${an}` : `${nombre(-an)} av. J.-C.`]); } } else l.push(['Distance', 'plus de 1 000 années-lumière', 'mal connue']); const T = temperature(cat.bv[i]); l.push(['Couleur', T > 9500 ? 'blanc-bleu' : T > 7200 ? 'blanche' : T > 5900 ? 'blanc-jaune' : T > 4900 ? 'jaune' : T > 3900 ? 'orange' : 'rouge-orangé', `environ ${nombre(Math.round(T / 100) * 100)} °C`]); }
  if (o.t === 'objet') { const q = cat.objets[o.k]; l.push(['Se voit', outil(q.mag), `éclat ${nombre(q.mag, 1)}`]); if (q.al) l.push(['Distance', distanceLoin(q.al)]); if (q.taille) l.push(['Taille dans le ciel', q.taille >= 30 ? `${nombre(q.taille / 31, 1)} fois la Lune` : `${nombre(q.taille, 1)} minutes d’arc`]); if (q.autre) l.push(['Autre nom', q.autre]); }
  if (o.t === 'const') { const c = cat.constellations[o.k], s = c.lignes.flat().reduce((a, b) => (cat.mag[b] < cat.mag[a] ? b : a)); l.push(['Étoile la plus brillante', cat.nomEtoile(s)], ['Nom latin', c.latin]); }
  if (o.t !== 'astre') { const q = horaires(o); l.push(q.jamais ? ['Depuis ici', 'jamais visible'] : ['Au plus haut vers 22 h', `en ${moisDuSoir(cat.dir(o))}`, q.toujours ? 'visible toute l’année' : `monte à ${Math.round(q.haut)}°`]); } return l;
}
const texteDe = (o) => (o.t === 'astre' ? FAITS[o.k]?.[4] || (o.k === 'Moon' ? 'Elle montre toujours la même face à la Terre. Les taches sombres sont d’anciennes plaines de lave, qu’on appelle des mers.' : 'Notre étoile. Ne la regarde jamais en face, ni à l’œil nu, ni dans un instrument.') : o.t === 'etoile' ? cat.noms.get(o.k)?.[4] || '' : o.t === 'const' ? cat.constellations[o.k].texte : o.t === 'figure' ? cat.figures[o.k].texte : o.t === 'objet' ? cat.objets[o.k].texte : '');
export const GLOBES = { Sun: 'Le Soleil', Moon: 'La Lune', Mercury: 1, Venus: 1, Mars: 1, Jupiter: 1, Saturn: 1, Uranus: 1, Neptune: 1 };
export function vu(o, oui = !E.vus[cat.cle(o)]) { const k = cat.cle(o); if (oui) E.vus[k] = { t: temps.ms, lieu: ici().nom }; else delete E.vus[k]; garder('vus'); return oui; }

/* ---- Écran ---- */
export function ecranFiche(o, garderPlace) {
  if (o.t === 'sat') { remplacer('station'); return; }
  if (C.choisi !== o && !(C.choisi && cat.cle(C.choisi) === cat.cle(o))) choisir(o); const q = horaires(o), [az, alt] = position(o), k = cat.cle(o), sous = alt < -0.3, deja = !!E.vus[k], soleil = o.k === 'Sun', T = texteDe(o), quand = [];
  if (!q.jamais && !soleil) { const n = sous || V.altSoleil > (magDe(o) < -3 ? -3 : -6) ? prochaineFois(o) : null; if (n) quand.push(h('button.btn.fort', { onclick: () => { temps.aller(n); regarder(o); rafraichir(); } }, ico('horloge'), `Voir ${+n - temps.ms > 20 * 36e5 ? `le ${jour(n, { day: 'numeric', month: 'short' })} ` : ''}à ${heure(n)}`)); }
  const montre = h(`button.btn${quand.length ? '' : '.fort'}`, { onclick: () => { C.choisi = o; if (viseur.actif) { fermer(); } else { regarder(o); if (!cote()) fermer(); } } }, ico(viseur.actif ? 'fleche' : 'viser'), viseur.actif ? 'Me guider' : sous ? 'Montrer où il se cache'.replace('il se', feminin(o) ? 'elle se' : 'il se') : 'Montrer dans le ciel');
  const boutonVu = h('button.btn', { 'aria-pressed': String(deja), onclick: () => { const oui = vu(o); rafraichir(); if (oui) dire(`${article(o, true)} : dans ton carnet.`); } }, ico(deja ? 'coche' : 'oeil'), deja ? 'Vu' : 'Je l’ai vu'), en3d = o.t === 'astre' || o.t === 'const' ? h('button.btn', { onclick: () => import('./espace.js').then((m) => (o.t === 'astre' ? m.planete(o.k) : m.relief(o.k))) }, ico('relief'), 'En 3D') : null;
  const grossir = o.t === 'astre' && !soleil ? h('button.btn', { onclick: () => { regarder(o, { champ: o.k === 'Moon' ? 0.9 : Math.max(0.09, V.pos[o.k].rayon * 2 * 5.5) }); if (!cote()) fermer(); } }, ico('loupe'), 'Grossir') : null;
  montrer({ titre: cat.nom(o), sous: o.t === 'const' ? `Constellation, ${cat.constellations[o.k].figure}` : typeDe(o), garder: garderPlace, pos: 'mi', corps: [
    h('div.carte', h('div.rang', { style: 'padding:0;min-height:0' }, miniature(cat, o), h('span.large', h('b', { style: 'font-size:19px' }, q.jamais ? `Jamais visible depuis ${ici().nom}` : phraseOu(o)), h('small', q.jamais ? `Il faut aller plus au ${raDec(cat.dir(o))[1] < ici().lat ? 'sud' : 'nord'}.` : sous ? (q.lever ? `Se lève à ${heure(q.lever)}${(() => { const p = ou(cibleDe(o), ici(), q.lever); return `, ${auVent(p.az)}`; })()}` : 'Ne se lève pas aujourd’hui') : q.toujours ? 'Ne se couche jamais ici' : q.coucher ? `Se couche à ${heure(q.coucher)}` : 'Ne se couche pas aujourd’hui'))), q.jamais ? null : courbe(o), q.passage && !q.jamais ? h('p.note', `Au plus haut à ${heure(q.passage.date)} : ${Math.round(q.passage.alt)}° au-dessus de l’horizon.`) : null),
    h('div.section', ...quand, q.jamais ? null : montre, h('div.actions', [grossir, en3d, soleil ? null : boutonVu].filter(Boolean))), T ? h('p', T) : null,
    h('div.chiffres', chiffres(o).map(([a, b, c]) => h('div', h('small', a), h('b', b), c ? h('small', c) : null))),
    o.t === 'const' ? contenuConst(o.k) : null, o.t === 'etoile' ? voisin(o) : null, o.t === 'objet' || o.t === 'etoile' ? photo(o) : null, soleil ? h('p.note', 'Pour une éclipse, il faut des lunettes spéciales (norme ISO 12312-2).') : null,
    h('a.lien', { href: `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(rechercheWiki(o))}`, target: '_blank', rel: 'noopener' }, 'En savoir plus sur Wikipédia'), o.t === 'const' ? null : h('p.source', o.t === 'astre' ? 'Position calculée sur ton téléphone. Chiffres : NASA.' : o.t === 'etoile' ? 'Mesures : catalogues Hipparcos et Gaia (ESA).' : 'Mesures : OpenNGC et catalogue Messier.')] });
}
const rechercheWiki = (o) => (o.t === 'astre' ? { Sun: 'Soleil', Moon: 'Lune', Mercury: 'Mercure (planète)', Venus: 'Vénus (planète)', Mars: 'Mars (planète)', Jupiter: 'Jupiter (planète)', Saturn: 'Saturne (planète)', Uranus: 'Uranus (planète)', Neptune: 'Neptune (planète)' }[o.k] : o.t === 'const' ? `${cat.nom(o)} (constellation)` : o.t === 'objet' ? (cat.objets[o.k].nom || (cat.objets[o.k].id[0] === 'M' ? `Messier ${cat.objets[o.k].id.slice(1)}` : cat.objets[o.k].id)) : cat.nom(o));
function voisin(o) { const c = cat.parId[cat.constEtoile(o.k)]; return c === undefined ? null : rang(miniature(cat, { t: 'const', k: c }), cat.constellations[c].nom, 'Sa constellation', { faire: () => ouvrir('fiche', { t: 'const', k: c }) }); }
// Les plus belles choses d'une constellation : étoiles nommées et objets.
function contenuConst(k) {
  const c = cat.constellations[k], id = c.id, et = [...cat.noms].filter(([, x]) => x[3] === id && x[0]).map(([i]) => ({ t: 'etoile', k: i })).sort((a, b) => cat.mag[a.k] - cat.mag[b.k]).slice(0, 5), ob = cat.objets.map((x, i) => ({ t: 'objet', k: i, x })).filter(({ x }) => (x.c ??= constellationDe(x.u)) === id).slice(0, 5).map(({ k: q }) => ({ t: 'objet', k: q })), l = [...et, ...ob]; if (!l.length) return null;
  return h('div.section', h('h2', 'Ce qu’on y trouve'), h('ul.liste', l.map((o) => h('li', rang(miniature(cat, o), cat.nom(o), o.t === 'etoile' ? `Étoile ${eclatF(cat.mag[o.k])}` : `${typeDe(o)}, ${outil(cat.objets[o.k].mag)}`, { faire: () => ouvrir('fiche', o) })))));
}
// Une vraie photo du même coin de ciel, demandée au Centre de données de Strasbourg quand on la réclame.
function photo(o) {
  if (!E.reglages.enLigne) return null; const [ra, dec] = raDec(cat.dir(o)), x = cat.objets[o.k], fov = o.t === 'objet' ? borne((x.taille || 6) / 60 * 1.7, 0.12, 6) : 0.5, z = h('div.section');
  z.append(h('button.btn', { onclick: () => { const i = h('img.affiche', { alt: `Photo du ciel autour ${duNom(o)}`, width: 640, height: 640, src: `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=640&height=640&fov=${fov.toFixed(3)}&projection=TAN&coordsys=icrs&rotation_angle=0&ra=${ra.toFixed(4)}&dec=${dec.toFixed(4)}&format=jpg`, style: 'aspect-ratio:1;background:#0b1329' }); i.onerror = () => z.replaceChildren(h('p.note', 'Photo impossible à charger. Il faut une connexion.')); z.replaceChildren(i, h('p.source', `Vraie photo, ${nombre(fov, 1)}° de large. Digitized Sky Survey (STScI/NASA), couleurs et service : CDS, Strasbourg.`)); } }, ico('photo'), 'Voir une vraie photo')); return z;
}
