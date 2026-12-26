// Point de départ : ouvre le catalogue, monte le ciel, pose les boutons et branche les écrans.
import { $, h, ico } from './dom.js';
import { E, ici, temps, surTemps, garder, heure, jour, jourCourt } from './etat.js';
import { Catalogue } from './catalogue.js';
import { monter, V, C, viseur, peindreBas, rouge, choisir, regarder, extras } from './ciel.js';
import { declarer, monterOnglets, glisser, poser, ouvrir, ouvrirSeul, ecran, reculer, suivreEcran, cote, aller, dire } from './coquille.js';
import { ecranFiche } from './fiche.js';
import { ecranMoment, ecranLieu } from './lieu.js';
import { ecranAffichages, ecranApropos } from './affichages.js';
import { ecranRecherche, visibles } from './recherche.js';
import { bienvenue } from './entree.js';
// Écrans chargés quand on y va. Si l'on est déjà ailleurs quand le fichier arrive, on ne fait rien.
const plusTard = (f, nom) => (arg, g) => { const e = ecran(); import(`./${f}.js`).then((m) => { if (ecran() === e) m[nom](arg, g); }).catch(() => dire('Cet écran n’a pas pu se charger.')); };
const basculer = (nom) => () => (ecran().nom === nom ? reculer() : ouvrirSeul(nom));
let quand, titre, sous;
function barre() {
  titre = h('b'); sous = h('small'); quand = h('button.pastille.quand', { 'aria-label': 'Lieu et moment', onclick: basculer('moment') }, ico('lieu'), h('span', { style: 'overflow:hidden;text-align:left' }, titre, sous));
  $('haut').replaceChildren(quand, h('button.rond', { 'aria-label': 'Chercher', onclick: basculer('recherche') }, ico('loupe')), h('button.rond', { 'aria-label': 'Affichages', onclick: basculer('affichages') }, ico('couches')));
  const r = h('button.rond', { 'aria-label': 'Mode rouge pour la nuit', 'aria-pressed': String(!!E.reglages.rouge), onclick: () => { E.reglages.rouge = E.reglages.rouge ? 0 : 1; garder('reglages'); rouge(); r.setAttribute('aria-pressed', String(!!E.reglages.rouge)); } }, ico('nuit')); $('cote').replaceChildren(r); heureHaut();
}
function heureHaut() { titre.textContent = ici().nom; const t = temps.ms; sous.textContent = temps.direct ? `En direct, ${heure(t)}` : `${jourCourt(t)}, ${heure(t)}`; quand.classList.toggle('ailleurs', !temps.direct); $('cote').firstChild?.setAttribute('aria-pressed', String(!!E.reglages.rouge)); }
export async function demarrer() {
  const cat = await Catalogue.ouvrir(); await document.fonts?.load('600 15px Jost').catch(() => {}); monterOnglets(); monter(cat); barre(); glisser();
  declarer({ fiche: ecranFiche, moment: ecranMoment, lieu: ecranLieu, affichages: ecranAffichages, apropos: ecranApropos, recherche: ecranRecherche, soir: plusTard('cesoir', 'ecranSoir'), calendrier: plusTard('cesoir', 'ecranCalendrier'), station: plusTard('cesoir', 'ecranStation'), espace: plusTard('espace', 'ecranEspace'), jouer: plusTard('jeu', 'ecranJeu'), bilan: plusTard('jeu', 'ecranBilan'), carnet: plusTard('carnet', 'ecranCarnet'), affiche: plusTard('affiche', 'ecranAffiche') });
  suivreEcran(() => { const b = $('bas'); b.hidden = ecran().nom !== 'ciel' && !cote(); peindreBas(C.choisi, true); }); poser('ferme'); surTemps(() => { V.situer(temps.date, ici(), true); heureHaut(); peindreBas(C.choisi, true); }); setInterval(heureHaut, 500);
  addEventListener('resize', () => poser()); const o = visibles(1)[0]; if (o) regarder(o, { champ: 74, ms: 0, suivre: false }); $('charge').remove(); if (!E.reglages.entree) bienvenue(); else { const k = location.hash.slice(1); if (['soir', 'espace', 'jouer', 'carnet'].includes(k)) aller(k); else if (cote()) aller('soir'); }
  if (E.reglages.enLigne) import('./station.js').then((m) => m.suivre()).catch(() => {}); if (location.hostname === 'localhost') Object.assign(window, { V, C, cat, E, temps, viseur, choisir, regarder, ouvrir, aller, extras });
}
