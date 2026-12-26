// Première ouverture : trois étapes courtes, au-dessus du vrai ciel.
import { $, h, ico } from './dom.js';
import { E, garder, ici } from './etat.js';
import { possible } from './capteurs.js';
import { V, viser, regarder } from './ciel.js';
import { blocLieu } from './lieu.js';
import { visibles } from './recherche.js';
import { dire, aller, cote } from './coquille.js';
const poser = (...c) => { $('entree').hidden = false; $('entree').replaceChildren(h('div', c)); };
const finir = (message) => { E.reglages.entree = 1; garder('reglages'); $('entree').hidden = true; $('entree').replaceChildren(); document.querySelector('.app').inert = false; if (cote()) aller('soir'); if (message) dire(message); };
export function bienvenue() {
  document.querySelector('.app').inert = true; const o = visibles(6).find((x) => x.t === 'const'); if (o) regarder(o, { champ: 64, ms: 0, suivre: false });
  poser(h('h1', 'Ciel en direct'), h('p', 'Lève ton téléphone : étoiles, planètes et constellations s’affichent à leur place, même sans réseau.'), h('button.btn.fort', { onclick: etapeLieu }, 'Commencer'), h('button.btn', { style: 'background:var(--verre)', onclick: () => finir(`Ciel de ${ici().nom}. Pour changer d’endroit, touche en haut à gauche.`) }, 'Explorer tout de suite'));
}
function etapeLieu() { poser(h('div.carte', { style: 'background:var(--panneau);max-height:78dvh;overflow:auto' }, h('h2', 'D’où regardes-tu ?'), h('p.note', { style: 'font-size:15.5px;text-align:left' }, 'Le ciel change selon l’endroit. Ta position reste sur ton téléphone.'), ...blocLieu(() => (possible() ? etapeViser() : finir(`Ciel de ${ici().nom}.`))))); }
function etapeViser() { poser(h('div.geste', { 'aria-hidden': 'true' }, h('div.tel')), h('h1', { style: 'font-size:38px;text-align:center' }, 'Lève ton téléphone'), h('p', { style: 'text-align:center' }, 'Il te demandera peut-être l’accès au mouvement : c’est ce qui lui dit où tu regardes.'), h('button.btn.fort', { onclick: async () => { const p = viser(); if (await p) finir(); else finir(); } }, ico('viser'), 'Viser le ciel'), h('button.btn', { style: 'background:var(--verre)', onclick: () => finir('Glisse le ciel avec ton doigt.') }, 'Explorer au doigt')); void V; }
