// Explorer : chercher, découvrir, trouver où partir, comparer.
import { h, mettre, ico, nombre, kmTexte, dureeTexte, compteur, MOIS, decalage, nomDevise, nomLangue, lireNombre, argent, sansAccent, de } from './dom.js';
import { declarer, montrer, ouvrir, remplacer, rafraichir, reculer, ecran, enSortant, drapeau, dire, peindre, viser, globe, choix, aller, completer } from './app.js';
import { chercher, monde, nomPays, lieuxConnus, fichePays, villesAutour, GENRES } from './villes.js';
import { chercherEnLigne, direErreur, climatMois, etat as reseau } from './services.js';
import { MONUMENTS, PLACES, VILLES3D } from './modeles.js';
import { D, sauver, depuis, leger, retenir, meme, ranger } from './donnees.js';
import { distance } from './geo.js';
import { dureeTrajet, phase } from './modele.js';
import { choisirLieu, ajouterAuVoyage } from './ajouter.js';
import { carteVoyage } from './voyage.js';
import { installer } from './compte.js';

/* ---- Morceaux communs ---- */
const RANG3D = Object.keys(MONUMENTS), TROIS_D = new Map([...PLACES, ...VILLES3D.map((v) => [v[0], v[0]])].map(([n, m]) => [n, m]));
export const mini = (modele, classe = '') => { const i = RANG3D.indexOf(modele); return h(`span.mini${classe}`, { 'aria-hidden': 'true', style: `background-position:${((i % 8) / 7) * 100}% ${(Math.floor(i / 8) / 4) * 100}%` }); };
export const modeleDe = (nom) => TROIS_D.get(nom);
export const loin = (l) => { const d = depuis(); return d && l.lon !== undefined ? distance([d.lon, d.lat], [l.lon, l.lat]) : null; };
export const detail = (l) => (l.estPays ? CONTINENTS[monde.pays[l.pays]?.r] || 'Pays' : [l.genre ? GENRES[l.genre] : l.genreNom || '', l.detail || (l.region && l.region !== l.nom ? l.region : ''), nomPays(l.pays)].filter(Boolean).slice(0, 3).join(', '));
export const CONTINENTS = { Africa: 'Afrique', Americas: 'Amérique', Asia: 'Asie', Europe: 'Europe', Oceania: 'Océanie', Antarctic: 'Antarctique' };
export function rangLieu(l, faire, { bout } = {}) {
  const m = modeleDe(l.nom), km = bout === undefined ? loin(l) : null, vignette = m ? mini(m, '.rond') : l.pays ? h('span.badge.drapeaux', drapeau(l.pays)) : h('span.badge', ico(l.point ? 'cible' : 'globe'));
  return h('li', h('button.rang', { onclick: () => faire(l) }, vignette, h('span.large', h('b', l.nom), h('small', detail(l))), bout !== undefined ? h('span.bout', bout) : km > 1 ? h('span.bout.note', kmTexte(km)) : null));
}
export const voir = (l) => { retenir(l); if (ecran()?.nom === 'recherche') remplacer('lieu', l); else ouvrir('lieu', l); };
const titreSection = (t, lien, faire) => h('div.entre', h('h2', t), lien ? h('button.lien', { onclick: faire }, lien) : null);
export const attente = (texte = 'Chargement') => h('div.attente', { role: 'status', 'aria-label': texte }, h('i'), h('i'), h('i'));

/* ---- Accueil ---- */
const VUES3D = ['Machu Picchu', 'Pyramides de Gizeh', 'Stone Town', 'Mont Fuji', 'Taj Mahal', 'Cappadoce', 'Uluru', 'Allée des baobabs', 'Chichén Itzá', 'Moaïs de l’île de Pâques', 'Mosquée de Djenné', 'Angkor Vat', 'Serengeti', 'Ganvié', 'Bora-Bora', 'Groenland (Ilulissat)', 'Golden Gate', 'Sanctuaire de Miyajima', 'Grande Muraille (Mutianyu)', 'Piton de la Fournaise', 'Marrakech', 'Colisée', 'Statue de la Liberté', 'Banff'];
const lieu3D = (nom) => { const v = VILLES3D.find((x) => x[0] === nom); return v ? { nom, pays: v[1], lon: v[2], lat: v[3], ville: true, tz: monde.pays[v[1]]?.z?.[0] } : completer({ nom }); };
let tirage = null;
function explorer(_, garder) {
  peindre({ lieu: null, resultats: [], autour: [], jour: null, photos: null, etape: null });
  tirage ??= (() => { const k = Math.floor(Date.now() / 864e5) % VUES3D.length; return [...VUES3D.slice(k), ...VUES3D.slice(0, k)]; })();
  const v = ranger().find((x) => ['avant', 'pendant'].includes(phase(x))) || null, puce = (i, t, f) => h('button.puce', { onclick: f }, ico(i), t);
  montrer({ garder, titre: 'Où veux-tu aller ?', pos: 'mi', corps: [
    h('div.bande.puces', puce('de', 'Au hasard', auHasard), puce('cible', 'Autour de moi', () => ouvrir('ici')), puce('coeur', D.envies.length ? `Mes envies (${D.envies.length})` : 'Mes envies', () => ouvrir('envies')), puce('balance', 'Comparer', () => ouvrir('comparer')), puce('drapeau', 'Tous les pays', () => ouvrir('listePays'))),
    v ? carteVoyage(v, () => { D.reglages.voyage = v.id; sauver('reglages'); aller('voyage'); }) : null,
    h('section.section', titreSection('Merveilles en miniature', 'Tout voir', () => ouvrir('genre', 'merveilles')), h('div.bande', tirage.slice(0, 12).map((n) => { const l = lieu3D(n); return h('button.carte3d', { onclick: () => voir(l) }, mini(modeleDe(n)), h('b', n.replace(/ \(.*\)/, '')), h('small', nomPays(l.pays))); }))),
    h('button.appel.vole', { onclick: () => import('./survol.js').then((s) => s.decoller()) }, h('span.large', h('b', 'Survoler la Terre'), h('small', 'Pilote un avion où tu veux, au-dessus du vrai relief et des images satellite.')), ico('avion')),
    h('button.appel', { onclick: () => ouvrir('trouver') }, h('span.large', h('b', 'Trouver où partir'), h('small', 'Dis-moi le mois, la chaleur, la distance et ce qui te plaît.')), ico('suite')),
    h('section.section', h('h2', 'Par envie'), h('div.bande', [['ile', 'Îles', 'Bora-Bora'], ['plage', 'Plages', 'Stone Town'], ['nature', 'Nature', 'Banff'], ['site', 'Monuments', 'Colisée'], ['ville', 'Villes', 'Big Ben']].map(([k, t, m]) => h('button.genre', { onclick: () => ouvrir('genre', k) }, mini(modeleDe(m)), h('b', t))))),
    D.recentes.length ? h('section.section', titreSection('Vus récemment', 'Effacer', () => { D.recentes = []; sauver('recentes'); rafraichir(); }), h('ul.liste', D.recentes.slice(0, 5).map((l) => rangLieu(l, voir)))) : null, installer()] });
}
function auHasard() {
  const l = [...lieuxConnus(), ...monde.villes.filter((v) => v[4] > 5.7 || v[5]).map((v) => ({ nom: v[0], lon: v[1], lat: v[2], pays: v[3], ville: true, tz: monde.pays[v[3]]?.z?.[0] }))].filter((x) => !D.recentes.some((r) => meme(r, x)));
  voir(l[Math.floor(Math.random() * l.length)]);
}

/* ---- Recherche ---- */
let jeton = 0; const enLigne = new Map();
async function recherche({ q = '', valide } = {}, garder) {
  const moi = ++jeton, t = q.trim();
  if (!t) return montrer({ garder, titre: 'Recherche', pos: 'haut', corps: [h('p.note', 'Écris un nom : ville, village, pays, île, monument. Avec du réseau, tu peux aussi trouver un hôtel, une rue ou un restaurant.'), D.recentes.length ? h('section.section', h('h2', 'Vus récemment'), h('ul.liste', D.recentes.slice(0, 8).map((l) => rangLieu(l, voir)))) : null, h('section.section', h('h2', 'Idées'), h('div.puces', ['Zanzibar', 'Cotonou', 'Lisbonne', 'Kyoto', 'Islande', 'Santorin', 'New York', 'Marrakech'].map((x) => h('button.puce', { onclick: () => { document.querySelector('.recherche input').value = x; remplacer('recherche', { q: x }); } }, x))))] });
  const l = await chercher(t, 14); if (moi !== jeton || ecran()?.nom !== 'recherche') return;
  const k = sansAccent(t), dessiner = () => {
    const o = enLigne.get(k), plus = Array.isArray(o) ? o.filter((x) => !l.some((y) => sansAccent(y.nom) === sansAccent(x.nom) && distance([y.lon, y.lat], [x.lon, x.lat]) < 8)) : [];
    choix.resultats = [...l, ...plus].filter((x) => !x.estPays).slice(0, 10).map(leger); peindre();
    montrer({ garder: garder || moi > 1, titre: 'Recherche', pos: 'haut', corps: [l.length ? null : h('p.note', l.incomplet ? 'Les villes ne sont pas encore chargées. Réessaie dans un instant.' : 'Aucune ville, aucun pays et aucun lieu connu à ce nom.'), l[0]?.faute ? h('p.note', 'Rien d’exact. Voici ce qui s’en approche.') : null, h('ul.liste', l.map((x) => rangLieu(x, voir))),
      o === 'attente' ? h('section.section', h('h2', 'En ligne'), attente()) : typeof o === 'string' ? h('section.section', h('h2', 'En ligne'), h('p.note', o), h('button.btn', { onclick: () => { enLigne.delete(k); demander(); } }, 'Réessayer')) : Array.isArray(o) ? h('section.section', h('h2', 'En ligne'), plus.length ? h('ul.liste', plus.map((x) => rangLieu(x, voir))) : h('p.note', 'Rien de plus en ligne.'), h('p.source', 'Recherche Nominatim, données ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap'), '.')) : h('button.btn.plein', { onclick: demander }, ico('globe'), `Chercher « ${t.length > 26 ? `${t.slice(0, 25)}…` : t} » en ligne`)] });
  };
  const demander = async () => { enLigne.set(k, 'attente'); dessiner(); try { enLigne.set(k, await chercherEnLigne(t)); } catch (e) { enLigne.set(k, direErreur(e)); } if (moi === jeton && ecran()?.nom === 'recherche') dessiner(); };
  dessiner(); if (valide && !enLigne.has(k) && reseau.actif && navigator.onLine !== false) demander();
}

/* ---- Listes ---- */
function genre(g, garder) {
  const T = { ile: 'Îles', plage: 'Plages', nature: 'Nature', site: 'Monuments', ville: 'Villes', merveilles: 'Merveilles en miniature' }, l = g === 'ville' ? monde.villes.filter((v) => v[4] >= 6.2 || (v[5] && v[4] > 5.3)).map((v) => ({ nom: v[0], lon: v[1], lat: v[2], pays: v[3], ville: true, tz: monde.pays[v[3]]?.z?.[0] })) : g === 'merveilles' ? VUES3D.concat([...TROIS_D.keys()].filter((n) => !VUES3D.includes(n))).map(lieu3D) : lieuxConnus(g);
  if (depuis()) l.sort((a, b) => loin(a) - loin(b)); else l.sort((a, b) => nomPays(a.pays).localeCompare(nomPays(b.pays), 'fr') || a.nom.localeCompare(b.nom, 'fr'));
  peindre({ lieu: null, resultats: [], autour: l.slice(0, 160).map((x, i) => ({ ...x, id: `g${i}`, cat: 'visite' })) }); if (!garder) globe.aller({ ...globe.vue, d: Math.max(globe.vue.d, 2.4), inc: 0, cap: 0 });
  montrer({ garder, titre: T[g], sous: depuis() ? `${l.length} lieux, du plus proche au plus loin ${de(depuis().nom)}` : `${l.length} lieux`, corps: [g === 'merveilles' ? h('div.grille3d', l.map((x) => h('button.carte3d', { onclick: () => voir(x) }, mini(modeleDe(x.nom)), h('b', x.nom.replace(/ \(.*\)/, '')), h('small', nomPays(x.pays))))) : h('ul.liste', l.map((x) => rangLieu(x, voir)))] });
}
let continent = 'tout';
function listePays(_, garder) {
  const l = Object.entries(monde.pays).filter(([, p]) => p.cp || p.k > 0).filter(([, p]) => continent === 'tout' || p.r === continent).sort((a, b) => a[1].n.localeCompare(b[1].n, 'fr'));
  peindre({ lieu: null, resultats: [], autour: [] });
  montrer({ garder, titre: 'Tous les pays', sous: `${l.length} pays et territoires`, tete: h('div.bande.puces', [['tout', 'Tous'], ...Object.entries(CONTINENTS)].map(([k, t]) => h('button.puce', { 'aria-pressed': String(k === continent), onclick: () => { continent = k; rafraichir(); } }, t))), corps: h('ul.liste', l.map(([c, p]) => h('li', h('button.rang', { onclick: () => ouvrir('lieu', fichePays(c)) }, h('span.badge.drapeaux', drapeau(c)), h('span.large', h('b', p.n), h('small', p.c || CONTINENTS[p.r])), D.visites.includes(c) ? h('span.bout.note', 'Visité') : null)))) });
}
function envies(_, garder) {
  peindre({ lieu: null, resultats: [], autour: [] }); if (!garder && D.envies.length) viser(D.envies);
  montrer({ garder, titre: 'Mes envies', corps: D.envies.length ? [h('ul.liste', D.envies.map((l) => rangLieu(l, voir))), D.envies.length > 1 ? h('button.btn', { onclick: () => { D.reglages.compare = { ...(D.reglages.compare || {}), lieux: D.envies.slice(0, 3).map(leger) }; sauver('reglages'); ouvrir('comparer'); } }, ico('balance'), 'Comparer mes envies') : null] : h('div.vide', h('p', 'Garde ici les lieux qui te font rêver. Ouvre un lieu, puis touche le cœur.'), h('button.btn.fort', { onclick: auHasard }, 'Voir un lieu au hasard')) });
}

/* ---- Autour de moi ---- */
function ici(_, garder) {
  const c = choix.moi, demander = () => { if (!navigator.geolocation) return dessiner('Ce navigateur ne donne pas la position.'); dessiner('Recherche de ta position…', true); let vivant = true; enSortant(() => { vivant = false; }); navigator.geolocation.getCurrentPosition(async ({ coords: { longitude: lon, latitude: lat } }) => { if (!vivant) return; const p = { lon: +lon.toFixed(5), lat: +lat.toFixed(5) }, [v] = await villesAutour(p.lon, p.lat, 60, 1); peindre({ moi: { ...p, proche: v } }); viser([[p.lon, p.lat]], { d: 0.05 }); if (vivant && ecran()?.nom === 'ici') rafraichir(); }, (e) => { if (vivant) dessiner(e.code === 1 ? 'Tu as refusé l’accès à ta position. Tu peux l’autoriser dans les réglages du navigateur.' : 'Ta position n’est pas disponible pour l’instant.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }); };
  const dessiner = (texte, att) => montrer({ garder: true, titre: 'Autour de moi', corps: [att ? attente(texte) : null, h('p', { class: att ? 'note' : '' }, texte), att ? null : h('button.btn.fort', { onclick: demander }, 'Réessayer')] });
  if (!c) { montrer({ garder, titre: 'Autour de moi', corps: attente() }); return demander(); }
  const v = c.proche, moi = { nom: v && v.km < 4 ? v.nom : 'Ma position', lon: +c.lon.toFixed(3), lat: +c.lat.toFixed(3), pays: v?.pays || '', region: v?.region, tz: v?.tz, point: true, ville: !!v && v.km < 4 };
  montrer({ garder, titre: 'Autour de moi', sous: v ? `${v.km < 1 ? 'À' : 'Près de'} ${v.nom}, ${nomPays(v.pays)}` : `${nombre(c.lat, 3)}, ${nombre(c.lon, 3)}`, corps: [h('button.btn.fort', { onclick: () => ouvrir('lieu', moi) }, 'Voir ce qu’il y a autour'), h('div.actions', h('button.btn', { onclick: demander }, 'Actualiser'), v ? h('button.btn', { onclick: () => { D.reglages.maison = leger({ ...v, ville: true }); sauver('reglages'); dire(`${v.nom} est ta ville de départ.`); } }, 'C’est ma ville') : null), h('p.note', 'Ta position reste sur ton téléphone. « Voir ce qu’il y a autour » l’envoie, arrondie à une centaine de mètres, au service OpenStreetMap.')] });
}

/* ---- Trouver où partir ---- */
const criteres = { genres: [], mois: (new Date().getMonth() + 2) % 12, temp: 'tout', heures: 24, francais: false, decal: false, neuf: false, monnaie: false };
const TEMP = { tout: ['Peu importe', -99, 99], frais: ['Moins de 18°', -99, 18], doux: ['18 à 25°', 18, 25], chaud: ['25 à 32°', 25, 32], brulant: ['Plus de 32°', 32, 99] };
function trouver(resultats, garder) {
  const c = criteres, d = depuis(), puce = (t, on, f) => h('button.puce', { 'aria-pressed': String(on), onclick: (e) => { const p = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(p)); f(p); } }, t);
  peindre({ lieu: null, resultats: [], autour: [] });
  montrer({ garder, titre: 'Trouver où partir', pos: 'haut', corps: [
    h('section.section', h('h3', 'Ce qui te plaît'), h('div.puces', [['ile', 'Îles'], ['plage', 'Plages'], ['nature', 'Nature'], ['site', 'Monuments'], ['ville', 'Grandes villes']].map(([k, t]) => puce(t, c.genres.includes(k), (on) => { c.genres = on ? [...c.genres, k] : c.genres.filter((x) => x !== k); })))),
    h('section.section', h('h3', 'Quand et par quel temps'), h('div.deux', h('label.champ', 'Mois', h('select', { value: String(c.mois), onchange: (e) => { c.mois = +e.target.value; } }, MOIS.map((m, i) => h('option', { value: String(i) }, m[0].toUpperCase() + m.slice(1))))), h('label.champ', 'Chaleur le jour', h('select', { value: c.temp, onchange: (e) => { c.temp = e.target.value; } }, Object.entries(TEMP).map(([k, [t]]) => h('option', { value: k }, t)))))),
    h('section.section', h('h3', 'D’où et jusqu’où'), h('button.rang.cadre', { onclick: async () => { const l = await choisirLieu('Ta ville de départ'); if (l) { D.reglages.maison = leger(l); sauver('reglages'); rafraichir(); } } }, ico('avion'), h('span.large', h('b', d ? d.nom : 'Choisir ma ville'), h('small', d ? 'Ville de départ' : 'Pour calculer les distances')), ico('crayon')),
      d ? h('div.entre', h('span', 'Durée de vol'), compteur(c.heures, (n) => { c.heures = n; }, { min: 1, max: 24, nom: 'Durée de vol la plus longue', unite: (n) => (n >= 24 ? 'sans limite' : `${n} h au plus`) })) : null),
    h('section.section', h('h3', 'Et aussi'), h('div.puces', puce('On y parle français', c.francais, (v) => { c.francais = v; }), puce('Peu de décalage (3 h au plus)', c.decal, (v) => { c.decal = v; }), puce('Même monnaie que moi', c.monnaie, (v) => { c.monnaie = v; }), puce('Pays jamais visité', c.neuf, (v) => { c.neuf = v; }))),
    h('p.note', 'Les réponses viennent de faits : distance, langue, monnaie, relevés météo. Une durée de vol est estimée : une demi-heure plus la distance à 800 km/h, sans escale.')], pied: h('button.btn.fort', { onclick: () => ouvrir('trouves') }, 'Voir les destinations') });
}
async function trouves(_, garder) {
  const c = criteres, d = depuis(), visites = new Set([...D.visites, ...D.voyages.filter((v) => phase(v) === 'apres').flatMap((v) => v.etapes.map((e) => e.pays))]), dev = D.reglages.devise;
  let l = [...lieuxConnus().filter((x) => !c.genres.length || c.genres.includes(x.genre) || (x.genre === 'quartier' && c.genres.includes('plage'))), ...(!c.genres.length || c.genres.includes('ville') ? monde.villes.filter((v) => v[4] >= 6.35 || (v[5] && v[4] > 5.8)).map((v) => ({ nom: v[0], lon: v[1], lat: v[2], pays: v[3], ville: true, tz: monde.pays[v[3]]?.z?.[0] })) : [])];
  l = l.map((x) => { const p = monde.pays[x.pays] || {}, km = loin(x); return { ...x, p, km, vol: km === null ? null : dureeTrajet('avion', km), dec: d?.tz && x.tz ? decalage(x.tz) - decalage(d.tz) : null }; }).filter((x) => (c.heures >= 24 || x.vol === null || x.vol <= c.heures) && (x.km === null || x.km > 60) && (!c.francais || x.p.l?.includes('fra')) && (!c.decal || (x.dec !== null && Math.abs(x.dec) <= 3)) && (!c.monnaie || x.p.m?.includes(dev)) && (!c.neuf || !visites.has(x.pays)));
  // Variété (choix) : deux lieux par pays au plus, et 48 candidats répartis du plus proche au plus loin.
  const parPays = {}; l = l.sort(() => Math.random() - 0.5).filter((x) => (parPays[x.pays] = (parPays[x.pays] || 0) + 1) <= 2).sort((a, b) => (a.km || 0) - (b.km || 0)); if (l.length > 48) l = Array.from({ length: 48 }, (_, i) => l[Math.floor((i * l.length) / 48)]);
  const moi = ++jeton, sous = [c.genres.length ? c.genres.map((g) => ({ ile: 'îles', plage: 'plages', nature: 'nature', site: 'monuments', ville: 'villes' }[g])).join(', ') : 'tous les genres', `en ${MOIS[c.mois]}`].join(', ');
  const dessiner = (l2, note) => { peindre({ lieu: null, resultats: [], autour: l2.map((x, i) => ({ ...x, id: `t${i}`, cat: 'visite' })) }); if (l2.length && !garder) viser(l2); montrer({ garder: true, titre: l2.length ? `${l2.length} idée${l2.length > 1 ? 's' : ''}` : 'Rien ne correspond', sous: sous[0].toUpperCase() + sous.slice(1), corps: [note ? h('p.note', note) : null, l2.length ? h('ul.liste', l2.map((x) => rangLieu(x, voir, { bout: h('span', x.clim ? h('b', `${nombre(x.clim.max)}°`) : null, h('small', [x.vol !== null ? `${dureeTexte(x.vol)} de vol` : null, x.clim ? `pluie ${nombre(x.clim.pluie)} j` : null].filter(Boolean).join(', '))) }))) : h('div.vide', h('p', 'Élargis un critère : la durée de vol, la chaleur ou le genre.'), h('button.btn.fort', { onclick: reculer }, 'Changer mes critères')), l2.some((x) => x.clim) ? h('p.source', `Température moyenne le jour et jours de pluie en ${MOIS[c.mois]}, relevés de ${new Date().getFullYear() - 3} à ${new Date().getFullYear() - 1}, Open-Meteo.`) : null] }); };
  if (c.temp === 'tout' && (!reseau.actif || navigator.onLine === false)) return dessiner(l.slice(0, 24));
  montrer({ garder, titre: 'Je cherche…', sous: 'Lecture des relevés météo', corps: attente() });
  try { const clim = await climatMois(l, c.mois); if (moi !== jeton || ecran()?.nom !== 'trouves') return; l = l.map((x, i) => ({ ...x, clim: clim[i] })); const [, a, b] = TEMP[c.temp]; l = l.filter((x) => x.clim.max !== null && x.clim.max >= a && x.clim.max < b).sort((x, y) => x.clim.pluie - y.clim.pluie); dessiner(l.slice(0, 24), l.length ? 'Du moins pluvieux au plus pluvieux.' : null); } catch (e) { if (moi === jeton && ecran()?.nom === 'trouves') dessiner(l.slice(0, 24), `Le temps qu’il fait n’a pas pu être vérifié. ${direErreur(e)}`); }
}

/* ---- Comparer ---- */
const COMPARE = { lieux: [], mois: (new Date().getMonth() + 2) % 12, nuits: 7, personnes: 2, prix: {} };
function comparer(_, garder) {
  const c = (D.reglages.compare = { ...COMPARE, ...(D.reglages.compare || {}) }), d = depuis(), garde = () => sauver('reglages'), l = c.lieux, cleL = (x) => `${x.nom}|${x.pays}`, moi = ++jeton, dev = D.reglages.devise;
  peindre({ lieu: null, resultats: l, autour: [] }); if (!garder && l.length) viser(d ? [d, ...l] : l);
  const ajout = l.length < 3 ? h('button.btn.plein', { onclick: async () => { const x = await choisirLieu('Destination à comparer'); if (!x) return; if (l.some((y) => meme(x, y))) return dire('Cette destination est déjà là.'); l.push(leger(x)); garde(); rafraichir(); } }, ico('plus'), l.length ? 'Ajouter une destination' : 'Choisir une destination') : null;
  if (!l.length) return montrer({ garder, titre: 'Comparer', corps: h('div.vide', h('p', 'Mets deux ou trois destinations côte à côte : distance, décalage, climat, langue, monnaie, et ton budget.'), ajout, D.envies.length > 1 ? h('button.btn', { onclick: () => { c.lieux = D.envies.slice(0, 3).map(leger); garde(); rafraichir(); } }, 'Prendre mes envies') : null) });
  const ligne = (t, f, classe = '') => h(`div.comp${classe}`, h('small', t), h('div', { style: `--n:${l.length}` }, l.map((x) => h('span', f(x, monde.pays[x.pays] || {}))))), P = (x) => (c.prix[cleL(x)] ??= {}), climat = h('div'), sortie = h('div'), min = (f) => { const v = l.map(f).filter((x) => x !== null && Number.isFinite(x)); return v.length > 1 ? Math.min(...v) : null; };
  const total = (x) => { const p = P(x); return [p.t, p.n, p.j].every((v) => v === undefined || v === null) ? null : (p.t || 0) * c.personnes + (p.n || 0) * c.nuits + (p.j || 0) * (c.nuits + 1) * c.personnes; };
  const totaux = () => { const m = min(total); mettre(sortie, ligne('Total du voyage', (x) => { const t = total(x); return h('b', { class: t !== null && t === m ? 'mieux' : '' }, t === null ? '–' : argent(t, dev, 0)); }, '.gros'), ligne('Par personne', (x) => (total(x) === null ? '–' : argent(total(x) / c.personnes, dev, 0))), ligne('Par jour', (x) => (total(x) === null ? '–' : argent(total(x) / (c.nuits + 1), dev, 0)))); };
  const prix = (k, t) => ligne(t, (x) => h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `${t}, ${x.nom}`, value: P(x)[k] ?? '', placeholder: '0', onchange: (e) => { P(x)[k] = lireNombre(e.target.value); garde(); totaux(); } }));
  climat.append(ligne(`Climat en ${MOIS[c.mois]}`, () => '…')); totaux();
  if (reseau.actif) climatMois(l, c.mois).then((r) => { if (moi === jeton) mettre(climat, ligne(`Chaleur le jour en ${MOIS[c.mois]}`, (x) => h('b', `${nombre(r[l.indexOf(x)].max)}°`)), ligne('Jours de pluie dans le mois', (x) => nombre(r[l.indexOf(x)].pluie))); }).catch((e) => { if (moi === jeton) mettre(climat, h('p.note', `Climat : ${direErreur(e)}`)); }); else mettre(climat, );
  montrer({ garder, titre: 'Comparer', pos: 'haut', corps: [h('div.comp.entete', h('div', { style: `--n:${l.length}` }, l.map((x) => h('span', h('button.oter', { 'aria-label': `Retirer ${x.nom}`, onclick: () => { c.lieux = l.filter((y) => y !== x); garde(); rafraichir(); } }, ico('croix')), modeleDe(x.nom) ? mini(modeleDe(x.nom)) : drapeau(x.pays, '.gros'), h('button.lien', { onclick: () => ouvrir('lieu', x) }, x.nom))))),
    h('div.deux', h('label.champ', 'Mois', h('select', { value: String(c.mois), onchange: (e) => { c.mois = +e.target.value; garde(); rafraichir(); } }, MOIS.map((m, i) => h('option', { value: String(i) }, m[0].toUpperCase() + m.slice(1))))), d ? null : h('button.btn', { style: 'align-self:end', onclick: async () => { const x = await choisirLieu('Ta ville de départ'); if (x) { D.reglages.maison = leger(x); garde(); rafraichir(); } } }, 'Ma ville de départ')),
    h('div.tableau', climat, d ? [ligne(`Distance depuis ${d.nom}`, (x) => kmTexte(loin(x))), ligne('Vol sans escale (estimé)', (x) => dureeTexte(dureeTrajet('avion', loin(x))))] : null, d?.tz ? ligne('Décalage horaire', (x) => { if (!x.tz) return '–'; const n = decalage(x.tz) - decalage(d.tz); return n ? `${n > 0 ? '+' : '−'}${nombre(Math.abs(n), 2)} h` : 'Aucun'; }) : null, ligne('Langues', (x, p) => (p.l || []).map(nomLangue).filter(Boolean).slice(0, 2).join(', ') || '–'), ligne('Monnaie', (x, p) => (p.m || []).map(nomDevise).slice(0, 1).join() || '–'), ligne('On roule', (x, p) => (p.g ? 'à gauche' : 'à droite'))),
    h('section.section', h('h2', 'Ton budget'), h('p.note', `Écris les prix que tu as trouvés, en ${nomDevise(dev)}. L’application n’en invente aucun.`), h('div.entre', h('span', 'Nuits'), compteur(c.nuits, (n) => { c.nuits = n; garde(); totaux(); }, { min: 1, max: 60, nom: 'Nuits' })), h('div.entre', h('span', 'Voyageurs'), compteur(c.personnes, (n) => { c.personnes = n; garde(); totaux(); }, { min: 1, max: 20, nom: 'Voyageurs' })), h('div.tableau', prix('t', 'Transport, par personne'), prix('n', 'Hébergement, par nuit'), prix('j', 'Sur place, par jour et par personne'), sortie)),
    h('div.comp.entete', h('div', { style: `--n:${l.length}` }, l.map((x) => h('span', h('button.btn.petit.fort', { onclick: () => ajouterAuVoyage(x) }, 'Choisir'))))), ajout] });
}
declarer({ explorer, recherche, genre, listePays, envies, ici, trouver, trouves, comparer });
