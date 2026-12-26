// Choisir un lieu dans une boîte de dialogue, et l'ajouter à un voyage.
import { h, mettre, ico, segments, compteur, lireNombre, sansAccent, dateCourte, plusJours, jourSemaine, de } from './dom.js';
import { dialogue, fermerDialogue, dire, aller, rafraichir, ecran, peindre, voirVoyage } from './app.js';
import { chercher, nomPays } from './villes.js';
import { chercherEnLigne, direErreur } from './services.js';
import { rangLieu, attente } from './explorer.js';
import { D, voyage, garderVoyage, choisirVoyage, leger, depuis } from './donnees.js';
import { nouveauVoyage, nouvelleEtape, nomVoyage, calendrier, TYPES, phase, memeLieu } from './modele.js';
import { distance } from './geo.js';
import { cle } from './dom.js';

// Renvoie le lieu choisi, ou null si la boîte est fermée.
const DEPARTS = ['Paris', 'Lisbonne', 'Marrakech', 'Zanzibar', 'New York', 'Kyoto', 'Cotonou', 'Bali'];
export function choisirLieu(titre, { aide = 'Ville, village, île…', pays = false, idees, texte = '' } = {}) {
  return new Promise((ok) => {
    let rendu = null, n = 0; const liste = h('div.choixLieu'), champ = h('input.c', { type: 'search', placeholder: aide, 'aria-label': titre, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', value: texte });
    const prendre = (l) => { rendu = l; fermerDialogue(); }, maj = async () => { const moi = ++n, q = champ.value.trim(); if (!q) { const vus = D.recentes.filter((x) => pays || !x.estPays).slice(0, 5); mettre(liste, idees || !vus.length ? h('div.puces', (idees || DEPARTS).map((x) => h('button.puce', { onclick: async () => { if (!idees) { champ.value = x; return maj(); } const r = (await chercher(x, 1))[0]; if (r) prendre(r); } }, x))) : null, vus.length ? h('ul.liste', vus.map((l) => rangLieu(l, prendre))) : null); return; } const l = (await chercher(q, 9)).filter((x) => pays || !x.estPays); if (moi !== n) return; const bas = h('div'); mettre(liste, l.length ? h('ul.liste', l.map((x) => rangLieu(x, prendre))) : h('p.note', 'Rien à ce nom dans la liste hors connexion.'), bas);
      const enLigne = async () => { mettre(bas, attente()); try { const o = (await chercherEnLigne(q)).filter((x) => !l.some((y) => sansAccent(y.nom) === sansAccent(x.nom) && distance([y.lon, y.lat], [x.lon, x.lat]) < 8)); if (moi === n) mettre(bas, o.length ? h('ul.liste', o.map((x) => rangLieu(x, prendre))) : h('p.note', 'Rien de plus en ligne.'), h('p.source', 'Données © OpenStreetMap')); } catch (e) { if (moi === n) mettre(bas, h('p.note', direErreur(e))); } };
      mettre(bas, h('button.btn.plein', { onclick: enLigne }, ico('globe'), 'Chercher en ligne')); if (texte && moi === 1) enLigne(); champ.onsearch = null; champ.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); champ.blur(); enLigne(); } }; };
    let t = 0; champ.oninput = () => { clearTimeout(t); t = setTimeout(maj, 110); };
    dialogue(titre, [champ, liste], { fin: () => ok(rendu) }); if (!texte) setTimeout(() => champ.focus(), 60); maj();
  });
}
// Étape la plus proche d'un lieu, à moins de 150 km (choix), sinon la dernière.
const etapeProche = (v, l) => { const x = v.etapes.map((e) => [distance([e.lon, e.lat], [l.lon, l.lat]), e]).sort((a, b) => a[0] - b[0])[0]; return x ? { e: x[1], km: x[0] } : null; };
export const joursEtape = (v, e) => { const c = calendrier(v).e[v.etapes.indexOf(e)]; return Array.from({ length: e.nuits + 1 }, (_, j) => ({ j, i: c.a + j, nom: v.debut ? `${jourSemaine(plusJours(v.debut, c.a + j))} ${dateCourte(plusJours(v.debut, c.a + j))}` : `Jour ${c.a + j + 1}` })); };
export async function ajouterAuVoyage(l, { v = voyage(), genre } = {}) {
  if (l.estPays) { const x = await choisirLieu(`Une ville : ${l.nom}`); if (!x) return; l = x; }
  const ouverts = D.voyages.filter((x) => phase(x) !== 'apres'); if (v && phase(v) === 'apres') v = ouverts[0] || null;
  let sorte = genre || (l.cat || ['site', 'nature'].includes(l.genre) ? 'lieu' : 'etape'), nuits = 3; if (!v || !v.etapes.length) sorte = 'etape';
  const zone = h('div.pile'), choixV = ouverts.length > 1 ? h('label.champ', 'Voyage', h('select', { value: v?.id || '', onchange: (e) => { v = ouverts.find((x) => x.id === e.target.value) || null; dessiner(); } }, ouverts.map((x) => h('option', { value: x.id }, nomVoyage(x, nomPays))), h('option', { value: '' }, 'Nouveau voyage'))) : null;
  const fini = (texte) => { fermerDialogue(); garderVoyage(); if (v) choisirVoyage(v.id); peindre(); if (ecran()?.onglet === 'voyage') rafraichir(); dire(texte, ecran()?.onglet === 'voyage' ? null : 'Voir', () => { aller('voyage'); voirVoyage(); }); };
  const dessiner = () => {
    if (!v || !v.etapes.length) sorte = 'etape';
    if (sorte === 'etape') {
      const debut = !v ? h('input', { type: 'date' }) : null, place = v?.etapes.length > 1 ? h('select', { value: String(v.etapes.length) }, v.etapes.map((e, i) => h('option', { value: String(i) }, `Avant ${e.nom}`)), h('option', { value: String(v.etapes.length), selected: true }, `Après ${v.etapes.at(-1).nom}`)) : null;
      mettre(zone, h('div.entre', h('span', h('b', l.nom), h('span.note', { style: 'display:block' }, nomPays(l.pays))), compteur(nuits, (n) => { nuits = n; }, { min: 0, max: 90, nom: 'Nuits sur place', unite: (n) => `${n} nuit${n > 1 ? 's' : ''}` })), debut ? h('label.champ', 'Date de départ (facultatif)', debut) : null, place ? h('label.champ', 'Place dans le voyage', place) : null,
        h('button.btn.fort', { onclick: () => { if (!v) { v = nouveauVoyage({ debut: debut.value || null, depart: depuis() ? leger(depuis()) : null, devise: D.reglages.devise }); D.voyages.push(v); } const e = nouvelleEtape(l, nuits); v.etapes.splice(place ? +place.value : v.etapes.length, 0, e); fini(`${l.nom} est dans ton voyage.`); } }, v ? 'Ajouter l’étape' : 'Créer le voyage'));
    } else {
      const p = etapeProche(v, l); let type = TYPES[l.cat] ? l.cat : 'visite', e = p.e; const jour = h('select'), jours = () => mettre(jour, h('option', { value: '' }, 'À placer plus tard'), ...joursEtape(v, e).map((x) => h('option', { value: String(x.j) }, x.nom))), prix = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Facultatif' }), caseJour = h('label.champ', 'Jour', jour), dodo = () => { caseJour.hidden = type === 'hotel'; }; jours();
      mettre(zone, h('p', h('b', l.nom), p.km > 150 ? h('span.note', { style: 'display:block' }, `À ${Math.round(p.km)} km ${de(p.e.nom)}. Tu peux aussi en faire une étape.`) : null), h('label.champ', 'Genre', h('select', { value: type, onchange: (x) => { type = x.target.value; dodo(); } }, Object.entries(TYPES).map(([k, t]) => h('option', { value: k }, t.nom)))), v.etapes.length > 1 ? h('label.champ', 'Étape', h('select', { value: e.id, onchange: (x) => { e = v.etapes.find((y) => y.id === x.target.value); jours(); } }, v.etapes.map((x) => h('option', { value: x.id }, x.nom)))) : null, caseJour, h('label.champ', `Prix en ${v.devise}`, prix),
        h('button.btn.fort', { onclick: () => { if (v.lieux.some((x) => x.lat !== null && x.type === type && memeLieu(x, l, 0.2))) return dire('Ce lieu est déjà dans ton voyage.'); v.lieux.push({ id: cle(), etape: e.id, j: type === 'hotel' || jour.value === '' ? null : +jour.value, heure: null, type, nom: l.nom, lat: l.lat, lon: l.lon, prix: lireNombre(prix.value), devise: null, par: type === 'hotel' ? 'nuit' : type === 'visite' ? 'pers' : 'total', option: false, fait: false, note: '', lien: /^https?:/.test(l.site || '') ? l.site : '' }); fini(`${l.nom} est dans ton étape ${e.nom}.`); } }, 'Ajouter')); dodo();
    }
  };
  dialogue('Ajouter au voyage', [choixV, v?.etapes.length && !genre ? segments([['etape', 'Étape où dormir'], ['lieu', 'Lieu à voir']], sorte, (x) => { sorte = x; dessiner(); }, 'Genre d’ajout') : null, zone]); dessiner();
}
