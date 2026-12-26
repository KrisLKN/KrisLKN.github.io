// La fiche d'un lieu : photos, heure, temps qu'il fait, climat, description, ce qu'il y a autour.
import { h, mettre, ico, nombre, kmTexte, dureeTexte, heureA, decalage, jourSemaine, jourNum, jourDe, MOIS, nomDevise, nomLangue, argent, de } from './dom.js';
import { declarer, montrer, ouvrir, rafraichir, ecran, enSortant, drapeau, dire, dialogue, peindre, viser, choix } from './app.js';
import { monde, nomPays, fichePays, villesAutour, villesPays, lieuxConnus, situer } from './villes.js';
import * as S from './services.js';
import { leverCoucher, pointCardinal, direction } from './geo.js';
import { D, sauver, voyage, depuis, estEnvie, basculerEnvie } from './donnees.js';
import { dureeTrajet, phase } from './modele.js';
import { rangLieu, loin, detail, attente, voir, mini, modeleDe } from './explorer.js';
import { ajouterAuVoyage } from './ajouter.js';

const heureZone = (d, tz) => (d ? new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'UTC' }).format(d) : '–');
export const lienExterne = (url, texte, classe = 'lien') => h(`a.${classe}`, { href: url, target: '_blank', rel: 'noopener noreferrer' }, texte);
// Une partie chargée en ligne : attente, résultat, ou message avec « Réessayer ».
export function partie(titre, charger, dessiner, { bas } = {}) {
  const zone = h('div.section'), s = h('section.section', titre ? h('h2', titre) : null, zone);
  const lancer = async () => { mettre(zone, attente(titre || 'Chargement')); try { const r = await charger(); const x = dessiner(r); if (x === null) s.remove(); else mettre(zone, ...[x].flat(3).filter(Boolean)); } catch (e) { if (!(e instanceof S.HorsLigne)) console.warn(titre, e); mettre(zone, h('p.note', S.direErreur(e)), e.message === 'coupe' ? '' : h('button.btn.petit', { style: 'justify-self:start', onclick: lancer }, 'Réessayer')); } bas?.(); };
  lancer(); return s;
}
/* ---- Photos ---- */
// Sans réseau : la copie gardée si elle existe, sinon la photo disparaît.
const secours = (img, u, bande) => { img.onerror = null; S.imageGardee(u).then((d) => { img.src = d; }).catch(() => { img.closest('.vue')?.remove(); if (!bande.children.length) bande.remove(); }); };
export function photosDe(l) {
  const bande = h('div.bande.vues', { 'aria-label': `Photos ${de(l.nom)}` }, h('div.vue.vide3d', modeleDe(l.nom) ? mini(modeleDe(l.nom), '.grande') : h('span')));
  S.images(l).then((p) => { if (!p.length) { if (!modeleDe(l.nom)) bande.remove(); return; } mettre(bande, ...p.map((x, i) => h('button.vue', { onclick: () => grandePhoto(p, i), 'aria-label': `Photo : ${x.titre}` }, h('img', { src: x.mini, alt: '', loading: i > 2 ? 'lazy' : 'eager', width: x.w, height: x.h, onerror: (e) => secours(e.target, x.mini, bande) })))); }).catch(() => { if (!modeleDe(l.nom)) bande.remove(); });
  return bande;
}
function grandePhoto(p, i) { const x = p[i]; dialogue('Photo', [h('img.photoGrande', { src: x.mini, alt: x.legende || x.titre }), x.legende ? h('p', x.legende) : null, h('p.source', `Photo : ${x.auteur}. `, S.lienSur(x.licenceUrl) ? lienExterne(S.lienSur(x.licenceUrl), x.licence) : x.licence, ', ', lienExterne(x.page, 'Wikimedia Commons'), '.'), p.length > 1 ? h('div.actions', h('button.btn', { onclick: () => grandePhoto(p, (i + p.length - 1) % p.length) }, 'Précédente'), h('button.btn', { onclick: () => grandePhoto(p, (i + 1) % p.length) }, 'Suivante')) : null]); }

/* ---- Temps et climat ---- */
export const jourMeteo = (j) => h('div.jm', { title: S.temps(j.code).nom }, h('small', j.j === jourDe() ? 'Auj.' : `${jourSemaine(j.j).replace('.', '')} ${jourNum(j.j)}`), ico(S.temps(j.code).icone), h('b', `${nombre(j.max)}°`), h('span', `${nombre(j.min)}°`), h('i', j.pluie >= 0.5 ? `${nombre(j.pluie, j.pluie < 10 ? 1 : 0)} mm` : ''));
const blocMeteo = (l) => partie('Le temps', () => S.meteo(l.lat, l.lon), ({ v, frais, t }) => [h('div.bande.meteo', { role: 'list' }, v.jours.filter((j) => j.j >= jourDe() && j.max !== null).slice(0, 14).map(jourMeteo)), h('p.source', frais ? '' : `Relevé gardé du ${new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}. `, 'Prévisions ', lienExterne(S.LIENS.meteo, 'Open-Meteo'), '.')]);
export function graphiqueClimat(c, choisi) {
  const mn = Math.floor(Math.min(...c.mois.map((m) => m.min))) - 1, mx = Math.ceil(Math.max(...c.mois.map((m) => m.max))) + 1, y = (v) => ((v - mn) / (mx - mn)) * 100, dit = h('p.note'), pluie = Math.max(8, ...c.mois.map((m) => m.pluie || 0));
  const dire1 = (i) => { const m = c.mois[i]; dit.textContent = `En ${MOIS[i]} : ${nombre(m.max)}° le jour, ${nombre(m.min)}° la nuit, ${nombre(m.pluie)} jour${m.pluie >= 1.5 ? 's' : ''} de pluie.`; for (const [k, b] of [...g.children].entries()) b.setAttribute('aria-pressed', String(k === i)); };
  const g = h('div.climat', c.mois.map((m, i) => h('button', { 'aria-label': `${MOIS[i]} : ${nombre(m.max)} degrés le jour, ${nombre(m.min)} la nuit, ${nombre(m.pluie)} jours de pluie`, onclick: () => dire1(i) }, h('span.barre', h('i', { style: `bottom:${y(m.min)}%;top:${100 - y(m.max)}%` }, h('b', nombre(m.max)), h('em', nombre(m.min)))), h('span.eau', h('i', { style: `height:${((m.pluie || 0) / pluie) * 100}%` })), h('small', MOIS[i][0].toUpperCase())))); dire1(choisi); return h('div.section', dit, g, h('p.legende', h('span', { style: '--c:#ff9a7d' }, 'Températures, nuit et jour'), h('span', { style: '--c:#2a8fb8' }, 'Jours de pluie')));
}
const moisUtile = () => { const v = voyage(); return v?.debut && phase(v) === 'avant' ? +v.debut.slice(5, 7) - 1 : new Date().getMonth(); };
const blocClimat = (l) => partie('Quand y aller', () => S.climat(l.lat, l.lon), (c) => (c.mois.some((m) => m.max === null) ? null : [graphiqueClimat(c, moisUtile()), h('p.source', `Moyennes des relevés de ${c.de} à ${c.a}, `, lienExterne(S.LIENS.meteo, 'Open-Meteo'), '. Un jour de pluie compte au moins 1 mm.')]));

/* ---- Autour ---- */
const CATS = [['visite', 'À voir', 'temple'], ['hotel', 'Dormir', 'lit'], ['resto', 'Manger', 'couverts'], ['utile', 'Utile', 'info']];
let catAutour = 'visite';
export const rangOsm = (x, faire) => h('li', h('button.rang', { onclick: () => faire(x) }, h(`span.badge.c-${x.cat}`, ico({ visite: 'temple', hotel: 'lit', resto: 'couverts', transport: 'bus', autre: 'info' }[x.cat])), h('span.large', h('b', x.nom), h('small', [x.genre, x.etoiles ? `${x.etoiles} étoile${x.etoiles > 1 ? 's' : ''}` : '', x.cuisine ? x.cuisine.replace(/[;_]/g, ' ') : ''].filter(Boolean).join(', '))), h('span.bout.note', kmTexte(x.km))));
function blocAutour(l) {
  const zone = h('div.section'), region = monde.pays[l.pays]?.r; let tout = false, jeton = 0, zoomer = false;
  const lancer = async () => { const moi = ++jeton; mettre(zone, attente()); try { const r = await S.autour(l.lat, l.lon, catAutour, region, l.genre === 'ile' || l.genre === 'nature' ? [6000, 20000, 45000] : [1500, 5000, 16000]); if (moi !== jeton || !zone.isConnected && zone.parentNode === null) return; afficher(r); if (zoomer && r.l.length) { zoomer = false; await viser([l, ...r.l.slice(0, 12)], { min: 0.0035 }); peindre(); } } catch (e) { if (moi !== jeton) return; mettre(zone, h('p.note', S.direErreur(e)), e.message === 'coupe' ? '' : h('button.btn.petit', { style: 'justify-self:start', onclick: lancer }, 'Réessayer')); } };
  const afficher = (r) => { choix.autour = r.l.slice(0, 50).map((x) => ({ ...x, loinCache: true })); peindre(); mettre(zone, r.l.length ? h('ul.liste', r.l.slice(0, tout ? 60 : 7).map((x) => rangOsm(x, (y) => ouvrir('poi', { ...y, pays: l.pays, region: l.region, tz: l.tz })))) : h('p.note', 'Rien de noté ici dans OpenStreetMap.'), r.l.length > 7 && !tout ? h('button.btn', { onclick: () => { tout = true; afficher(r); } }, `Voir les ${Math.min(60, r.l.length)}`) : '', h('p.source', catAutour === 'visite' ? 'Les lieux qui ont une page Wikipédia viennent d’abord, puis les plus proches. ' : 'Du plus proche au plus loin. ', 'Données ', lienExterne(S.LIENS.osm, '© OpenStreetMap'), '.')); };
  const s = h('section.section', h('h2', 'Autour'), h('div.bande.puces', CATS.map(([k, t, i]) => h('button.puce', { 'aria-pressed': String(k === catAutour), onclick: (e) => { catAutour = k; tout = false; zoomer = true; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); lancer(); } }, ico(i), t))), zone); lancer(); return s;
}
/* ---- Se rendre, partager ---- */
export const yAller = (l) => dialogue('Ouvrir dans une carte', [h('p.note', `${l.nom}, ${nombre(l.lat, 5)}, ${nombre(l.lon, 5)}`), lienExterne(`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}`, 'Google Maps', 'btn'), lienExterne(`https://maps.apple.com/?ll=${l.lat},${l.lon}&q=${encodeURIComponent(l.nom)}`, 'Plans', 'btn'), lienExterne(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${l.lat},${l.lon}`, 'Voir la rue (Google Street View)', 'btn'), lienExterne(`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=16/${l.lat}/${l.lon}`, 'OpenStreetMap', 'btn')]);
export async function partagerLieu(l) { const t = `${l.nom}${l.pays && !l.estPays ? `, ${nomPays(l.pays)}` : ''}`, u = `https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=${l.estPays ? 5 : 13}/${l.lat}/${l.lon}`; if (navigator.share) { try { await navigator.share({ title: t, text: t, url: u }); } catch {} return; } try { await navigator.clipboard.writeText(`${t}\n${u}`); dire('Lien copié.'); } catch { dire('Copie impossible.'); } }
const coeur = (l) => { const b = h('button.carre', { 'aria-pressed': String(estEnvie(l)), 'aria-label': 'Garder dans mes envies', onclick: () => { const on = basculerEnvie(l); b.setAttribute('aria-pressed', String(on)); peindre(); dire(on ? 'Ajouté à tes envies.' : 'Retiré de tes envies.'); } }, ico('coeur')); return b; };
// Heure sur place, distance, soleil : sans réseau.
function reperes(l) {
  const d = depuis(), km = loin(l), tz = l.tz || monde.pays[l.pays]?.z?.[0], jour = tz ? new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date()) : jourDe(), s = l.estPays ? null : leverCoucher(l.lon, l.lat, jour), hr = h('b', tz ? heureA(tz) : '–'), temps = h('div', { hidden: true }), dec = d?.tz && tz ? decalage(tz) - decalage(d.tz) : null;
  const t = setInterval(() => { hr.textContent = tz ? heureA(tz) : '–'; }, 10000); enSortant(() => clearInterval(t));
  if (!l.estPays) S.meteo(l.lat, l.lon).then(({ v }) => { temps.hidden = false; mettre(temps, h('b', `${nombre(v.la.t)}°`), h('small', S.temps(v.la.code, v.la.nuit).nom)); }).catch(() => {});
  return h('div.chiffres', temps, tz ? h('div', hr, h('small', dec === null ? 'Heure sur place' : dec ? `${dec > 0 ? '+' : '−'}${nombre(Math.abs(dec), 2)} h avec ${d.nom}` : `Même heure qu’à ${d.nom}`)) : null, km > 1 ? h('div', h('b', kmTexte(km)), h('small', km > 300 ? `${dureeTexte(dureeTrajet('avion', km))} de vol estimé` : `vers le ${pointCardinal(direction([d.lon, d.lat], [l.lon, l.lat]))}`)) : null, s ? (s.polaire ? h('div', h('b', s.polaire === 'jour' ? '24 h' : '0 h'), h('small', s.polaire === 'jour' ? 'Le soleil ne se couche pas' : 'Le soleil ne se lève pas')) : h('div', h('b', heureZone(s.coucher, tz)), h('small', `Coucher du soleil, lever ${heureZone(s.lever, tz)}`))) : null);
}
const blocTexte = (l) => partie(null, () => S.resume(l), (r) => (r ? [h('p', r.texte), h('p.source', r.lang === 'en' ? 'En anglais. ' : '', lienExterne(r.url, `Lire la suite sur Wikipédia`), ', CC BY-SA.')] : null));
const autresNoms = (l) => (l.autre && l.autre !== l.nom ? `Aussi appelé ${l.autre}. ` : '');

function lieu(l, garder) {
  if (!l) return; if (l.estPays) return pays(l, garder);
  peindre({ lieu: l, resultats: [], autour: garder ? choix.autour : [], jour: null }); if (!garder) viser(l);
  if (!l.tz && !l.pays) situer(l.lon, l.lat).then((s) => { if (s && ecran()?.arg === l) { l.pays = s.pays; l.tz = s.tz; l.region ||= s.region; rafraichir(); } });
  else if (!l.tz) situer(l.lon, l.lat).then((s) => { if (s) l.tz = s.tz; });
  const villes = h('div'); villesAutour(l.lon, l.lat, 45, 9).then((v) => { const o = v.filter((x) => x.nom !== l.nom && x.km > 0.6).slice(0, 6); if (o.length) mettre(villes, h('section.section', h('h2', 'Villes et villages voisins'), h('div.puces', o.map((x) => h('button.puce', { onclick: () => voir(x) }, `${x.nom}`, h('small', kmTexte(x.km))))))); });
  const p = monde.pays[l.pays];
  montrer({ garder, titre: l.nom.replace(/ \(.*\)/, ''), sous: detail(l) || (l.proche ? `${kmTexte(l.proche.km)} ${de(l.proche.nom)}` : ''), boutons: coeur(l), pos: 'mi', corps: [
    h('div.pile.serree', h('button.btn.fort', { onclick: () => ajouterAuVoyage(l) }, ico('plus'), 'Ajouter au voyage'), h('div.actions', h('button.btn', { onclick: () => import('./survol.js').then((q) => q.survoler(l)) }, ico('avion'), 'Survoler'), h('button.btn', { onclick: () => import('./quartier.js').then((q) => q.maquette(l)) }, ico('immeuble'), 'Maquette 3D'))),
    photosDe(l), reperes(l), blocTexte(l), blocMeteo(l), blocAutour(l), blocClimat(l), villes, l.pop ? h('p.note', `${autresNoms(l)}Environ ${nombre(+l.pop.toPrecision(2))} habitants (GeoNames).`) : null,
    p ? h('button.rang.cadre', { onclick: () => ouvrir('lieu', fichePays(l.pays)) }, drapeau(l.pays), h('span.large', h('b', p.n), h('small', 'Monnaie, langue, villes, formalités')), ico('suite')) : null,
    h('div.actions', h('button.btn', { onclick: () => yAller(l) }, ico('lien'), 'Ouvrir la carte'), h('button.btn', { onclick: () => partagerLieu(l) }, ico('partage'), 'Partager'))] });
}
/* ---- Un hôtel, un restaurant, un musée trouvé autour ---- */
function poi(l, garder) {
  peindre({ lieu: l }); if (!garder) viser([[l.lon, l.lat]], { d: 0.008 });
  const site = l.site && S.lienSur(l.site), tel = l.tel.split(/[;,]/)[0].trim(), infos = [l.adresse && ['Adresse', l.adresse], l.horaires && ['Horaires notés', l.horaires.replace(/Mo/g, 'lun').replace(/Tu/g, 'mar').replace(/We/g, 'mer').replace(/Th/g, 'jeu').replace(/Fr/g, 'ven').replace(/Sa/g, 'sam').replace(/Su/g, 'dim').replace(/PH/g, 'fériés').replace(/\boff\b/g, 'fermé').replace(/;/g, ' ; ')], l.cuisine && ['Cuisine', l.cuisine.replace(/[;_]/g, ' ')], l.iata && ['Code aéroport', l.iata]].filter(Boolean);
  montrer({ garder, titre: l.nom, sous: [l.genre, l.local, l.km !== undefined ? `à ${kmTexte(l.km)}` : ''].filter(Boolean).join(', '), boutons: coeur(l), pos: 'mi', corps: [h('div.actions', h('button.btn.fort', { onclick: () => ajouterAuVoyage(l, { genre: 'lieu' }) }, ico('plus'), 'Ajouter'), h('button.btn', { onclick: () => import('./quartier.js').then((q) => q.maquette(l)) }, ico('immeuble'), 'Maquette 3D')), l.connu ? [photosDe(l), blocTexte(l)] : null,
    infos.length ? h('ul.liste', infos.map(([a, b]) => h('li', h('div.rang', h('span.large', h('small', a), h('b', b)))))) : null, h('div.puces', site ? lienExterne(site, 'Site internet', 'btn') : null, tel ? h('a.btn', { href: `tel:${tel.replace(/[^+\d]/g, '')}` }, tel) : null, h('button.btn', { onclick: () => yAller(l) }, 'Ouvrir la carte')), h('p.source', 'Informations notées par des contributeurs, ', lienExterne(S.LIENS.osm, '© OpenStreetMap'), '. Vérifie les horaires avant d’y aller.')] });
}
/* ---- Un pays ---- */
function pays(l, garder) {
  const c = l.pays, p = monde.pays[c]; if (!p) return; const dev = D.reglages.devise, connus = lieuxConnus().filter((x) => x.pays === c), deja = D.visites.includes(c), voyages = D.voyages.filter((v) => phase(v) === 'apres' && v.etapes.some((e) => e.pays === c));
  peindre({ lieu: l, resultats: [], autour: connus.map((x, i) => ({ ...x, id: `p${i}`, cat: 'visite' })), jour: null }); if (!garder) viser(l);
  const villes = h('div', attente()); villesPays(c, 14).then((v) => { const cap = v.findIndex((x) => x.nom === p.c); if (cap > 0) v.unshift(...v.splice(cap, 1)); mettre(villes, v.length ? h('ul.liste', v.slice(0, 10).map((x) => rangLieu(x, voir, { bout: x.nom === p.c ? 'Capitale' : h('small', `${nombre(+x.pop.toPrecision(2))} hab.`) }))) : h('p.note', 'Pas de ville dans la liste.')); });
  const taux = h('div'), dv = p.m?.[0]; if (dv && dv !== dev) S.taux().then(({ r, t }) => { const v = S.convertir(1, dev, dv, r); if (v) mettre(taux, h('p.note', `1 ${dev} = ${argent(v, dv, v < 10 ? 2 : 0)}. `, S.FIXES[dv] && dev === 'EUR' ? 'Taux fixe.' : `Taux du ${new Date(t).toLocaleDateString('fr-FR')}, `, S.FIXES[dv] && dev === 'EUR' ? '' : lienExterne(S.LIENS.taux, 'Rates By Exchange Rate API'))); });
  const info = (a, b) => (b ? h('div', h('small', a), h('span', b)) : null);
  montrer({ garder, titre: p.n, sous: detail(l), boutons: [drapeau(c, '.gros'), coeur(l)], pos: 'mi', corps: [h('div.actions', h('button.btn.fort', { onclick: () => ajouterAuVoyage(l) }, ico('plus'), 'Y aller'), h('button.btn', { onclick: () => import('./survol.js').then((q) => q.survoler(l)) }, ico('avion'), 'Survoler')), photosDe(l), reperes(l), blocTexte(l),
    voyages.length ? h('p.note', `Tu y es allé : ${voyages.map((v) => v.debut.slice(0, 4)).join(', ')}.`) : h('label.coche', h('input', { type: 'checkbox', checked: deja, onchange: (e) => { D.visites = e.target.checked ? [...D.visites, c] : D.visites.filter((x) => x !== c); sauver('visites'); dire(e.target.checked ? 'Ajouté à tes pays visités.' : 'Retiré de tes pays visités.'); } }), h('span', 'J’y suis déjà allé')),
    h('section.section', h('h2', 'En pratique'), h('div.fiches', info('Capitale', p.c), info('Monnaie', (p.m || []).map(nomDevise).join(', ')), info('Langues officielles', (p.l || []).map(nomLangue).filter(Boolean).join(', ')), info('Indicatif', p.i), info('On roule', p.g ? 'À gauche' : 'À droite'), info('Superficie', p.s ? `${nombre(p.s)} km²` : '')), taux, c !== 'FR' ? h('p', 'Visa, passeport, vaccins et sécurité changent souvent. ', lienExterne('https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/', 'Conseils officiels de France Diplomatie')) : null),
    h('section.section', h('h2', 'Villes'), villes), connus.length ? h('section.section', h('h2', 'À voir'), h('ul.liste', connus.map((x) => rangLieu(x, voir)))) : null] });
}
declarer({ lieu, poi });
