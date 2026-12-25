// Porte d'entrée : ouvre le bon profil, puis charge l'application.
import { $, h } from './dom.js';
import * as C from './coffre.js';
import { pastille, champCode, erreur, nouveauCode, occupe, ecranSecours, confidentialite } from './identite.js';

const zone = $('entree');
const montrer = (...x) => { zone.hidden = false; document.querySelector('.app').hidden = true; zone.replaceChildren(h('div.marque', { 'aria-hidden': 'true' }, h('span', 'Gabarit')), h('div.boite', x.flat(3).filter(Boolean))); zone.scrollTo(0, 0); };
const lancer = () => { zone.hidden = true; zone.replaceChildren(); document.querySelector('.app').hidden = false; import('./app.js').catch((e) => { console.error(e); $('charge').textContent = 'L’application ne s’est pas chargée. Vérifie ta connexion, puis recharge la page.'; }); };
const formulaire = (f, ...x) => h('form', { onsubmit: (e) => { e.preventDefault(); f(e); } }, x);
const envoyer = (t) => h('button.btn.fort', { type: 'submit' }, t);
const prive = (retour) => montrer(h('div.entre', [h('h1', 'Confidentialité'), h('button.lien', { onclick: retour }, 'Retour')]), confidentialite());

/* Nouveau profil */
function creation(avecRetour) {
  const err = erreur(), nom = h('input', { type: 'text', autocomplete: 'given-name', maxlength: 30, 'aria-label': 'Prénom' }), b = envoyer('Créer mon profil'), n = nouveauCode(err, () => nom.value), bloc = h('div.pile', { hidden: true }, n.champs), oui = h('input', { type: 'checkbox', onchange: () => { bloc.hidden = !oui.checked; } });
  let fichier = null;
  const etat = h('p.note', { role: 'status', hidden: true }), f = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const x = f.files[0]; f.value = ''; if (!x) return; fichier = C.lireSauvegarde(await x.text()); err.dit(fichier ? '' : 'Ce fichier n’est pas une sauvegarde de Gabarit.'); etat.hidden = !fichier; if (fichier) { etat.textContent = 'Sauvegarde prête : elle sera ajoutée à ce profil.'; if (!nom.value && fichier.nom) nom.value = fichier.nom; } } });
  montrer(avecRetour ? h('button.lien.retour', { onclick: connexion }, 'Profils') : null, h('h1', avecRetour ? 'Nouveau profil' : 'Crée ton profil'), h('p', 'Pas d’adresse e-mail, pas de serveur : ton profil et tes données restent sur ce téléphone.'),
    formulaire(() => {
      const v = nom.value.trim();
      if (!v) { err.dit('Écris ton prénom.'); nom.focus(); return; }
      if (!C.nomLibre(v)) { err.dit('Ce nom est déjà pris sur ce téléphone.'); return; }
      const code = oui.checked ? n.lire() : '';
      if (code === null) return;
      occupe(b, 'Création…', async () => { try { const s = await C.creer(v, code); const rendu = !fichier || C.restaurer(fichier), fin = () => (rendu ? lancer() : montrer(h('h1', 'Sauvegarde incomplète'), h('p', 'Le navigateur n’a plus assez de place pour tout remettre. Libère de la place, puis restaure le fichier depuis Suivi, Mes données.'), h('button.btn.fort', { onclick: lancer }, 'Continuer'))); if (s) montrer(ecranSecours(s, v, fin)); else fin(); } catch (e) { console.error(e); err.dit('Le profil n’a pas pu être créé. Le navigateur bloque peut-être le stockage (navigation privée).'); } });
    }, h('label', 'Prénom', nom), C.possible() ? [h('label.ligne', oui, 'Protéger avec un code'), bloc] : null, etat, err, b),
    f, h('div.liens', h('button.lien', { onclick: () => f.click() }, 'J’ai une sauvegarde'), h('button.lien', { onclick: () => prive(() => creation(avecRetour)) }, 'Confidentialité')));
}

/* Connexion */
function connexion() {
  const l = [...C.comptes()].sort((a, b) => (b.vu || 0) - (a.vu || 0));
  if (!l.length) return creation();
  montrer(h('h1', 'Qui s’entraîne ?'), h('ul.liste', l.map((c) => h('li', h('button.rang', { onclick: () => { if (c.code) demanderCode(c); else { C.ouvrirSansCode(c.id); lancer(); } } }, pastille(c), h('span.large', h('b', c.nom), h('small', c.code ? 'Protégé par un code' : 'Sans code')))))),
    h('div.liens', h('button.lien', { onclick: () => creation(true) }, 'Ajouter un profil'), h('button.lien', { onclick: () => prive(connexion) }, 'Confidentialité')));
}
function patienter(c, err, b) { const t = setInterval(() => { const n = C.attente(c.id); if (!b.isConnected) return clearInterval(t); b.disabled = n > 0; if (n) err.dit(`Trop d’essais. Réessaie dans ${n > 90 ? `${Math.ceil(n / 60)} minutes` : `${n} secondes`}.`); else { clearInterval(t); err.dit(''); } }, 500); }
function demanderCode(c) {
  const err = erreur(), code = champCode('Code secret', false, true), garder = h('input', { type: 'checkbox' }), b = envoyer('Se connecter');
  montrer(h('button.lien.retour', { onclick: connexion }, 'Profils'), h('div.qui', pastille(c, '.grande'), h('h1', `Bonjour ${c.nom}`)),
    formulaire(() => occupe(b, 'Vérification…', async () => { if (!code.champ.value) return err.dit('Écris ton code.'); if (await C.connecter(c.id, code.champ.value, garder.checked)) return lancer(); code.champ.value = ''; code.champ.focus(); err.dit('Ce n’est pas le bon code.'); }).then(() => { if (C.attente(c.id)) patienter(c, err, b); }),
      h('input', { type: 'text', autocomplete: 'username', value: c.nom, hidden: true, readonly: true }), code, h('label.ligne', garder, 'Rester connecté sur ce téléphone'), h('p.note.petit', 'Si tu coches, le code ne sera plus demandé ici jusqu’à ta déconnexion.'), err, b),
    h('div.liens', h('button.lien', { onclick: () => oubli(c) }, 'Code oublié ?')));
  if (C.attente(c.id)) patienter(c, err, b);
}
function oubli(c) {
  const err = erreur(), s = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 30, placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX' }), n = nouveauCode(err, () => c.nom, 'Nouveau code'), b = envoyer('Retrouver mon profil');
  let sur = false;
  const effacer = h('button.btn', { onclick: async () => { if (!sur) { sur = true; effacer.textContent = 'Toucher encore : tout sera perdu'; return; } await C.supprimerProfil(c.id); connexion(); } }, 'Supprimer ce profil');
  montrer(h('button.lien.retour', { onclick: () => demanderCode(c) }, 'Connexion'), h('h1', 'Code oublié'), h('p', `Écris le code de secours donné à la création du profil « ${c.nom} », puis choisis un nouveau code.`),
    formulaire(() => { const x = C.lireSecours(s.value); if (x.length !== 20) return err.dit('Le code de secours fait 20 caractères.'); const code = n.lire(); if (code === null) return; occupe(b, 'Vérification…', async () => { const neuf = await C.secourir(c.id, x, code); if (neuf) montrer(ecranSecours(neuf, c.nom, lancer)); else err.dit('Ce n’est pas le bon code de secours.'); }).then(() => { if (b.isConnected && C.attente(c.id)) patienter(c, err, b); }); }, h('label', 'Code de secours', s), n.champs, err, b),
    h('section.section', h('h2', 'Sans code de secours'), h('p.note', 'Les données chiffrées sont perdues. Tu peux seulement supprimer le profil et repartir de zéro.'), effacer));
  if (C.attente(c.id)) patienter(c, err, b);
}

/* Au chargement */
const choisir = sessionStorage.getItem('gabarit:choisir');
sessionStorage.removeItem('gabarit:choisir');
if (!C.comptes().length && C.anciennes()) C.inscrireAnciennes();
if (!choisir && C.reprendreSession()) lancer();
else { const l = C.comptes(); if (!choisir && l.length === 1 && !l[0].code) { C.ouvrirSansCode(l[0].id); lancer(); } else if (!choisir && l.length === 1) demanderCode(l[0]); else connexion(); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
