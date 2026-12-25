// Mon compte : nom, code, déconnexion, profils.
import { h } from './dom.js';
import * as C from './coffre.js';
import { pastille, champCode, erreur, nouveauCode, occupe, ecranSecours, confidentialite } from './identite.js';
import { supprimer } from './seances.js';

let ctx;
export function vueCompte(c, page) {
  ctx = c;
  ctx.app('plein'); ctx.fermer();
  if (page === 'prive') return ctx.afficher(retour(), h('h1', 'Confidentialité'), confidentialite());
  const moi = C.actif(), autres = C.comptes().length - 1, err = erreur(), nom = h('input', { type: 'text', value: moi.nom, maxlength: 30, autocomplete: 'given-name' });
  ctx.afficher(h('button.lien.retour', { onclick: () => ctx.aller('jour') }, 'Aujourd’hui'), h('div.qui', pastille(moi, '.grande'), h('div', h('h1', moi.nom), h('p.note', `Profil créé le ${new Date(moi.cree).toLocaleDateString('fr-FR')}`))),
    h('button.btn.fort', { onclick: C.deconnecter }, autres ? 'Changer de profil' : 'Se déconnecter'),
    h('section.section', h('h2', 'Code secret'), h('p.note', moi.code ? 'Tes données sont chiffrées sur ce téléphone.' : 'Sans code, toute personne qui ouvre ce téléphone peut voir tes données.'),
      moi.code ? [h('label.ligne', h('input', { type: 'checkbox', checked: C.reste(), onchange: (e) => C.rester(e.target.checked) }), 'Rester connecté sur ce téléphone'), h('div.ligne', h('button.btn', { onclick: () => changerCode(true) }, 'Changer'), h('button.btn', { onclick: retirerCode }, 'Retirer'))] : C.possible() ? h('button.btn', { onclick: () => changerCode(false) }, 'Ajouter un code') : h('p.note', 'Ce navigateur ne permet pas le chiffrement.')),
    h('section.section', h('h2', 'Prénom'), h('div.ligne', nom, h('button.btn', { onclick: () => { const v = nom.value.trim(); if (!v) return err.dit('Écris un prénom.'); if (!C.nomLibre(v, moi.id)) return err.dit('Ce nom est déjà pris sur ce téléphone.'); C.renommer(v); vueCompte(ctx); } }, 'Enregistrer')), err),
    h('section.section', h('h2', 'Données'), h('ul.liste', h('li', h('button.rang', { onclick: () => ctx.aller('suivi', 'donnees') }, h('span', h('b', 'Sauvegarder ou restaurer'), h('small', 'Pour changer de téléphone')))), h('li', h('button.rang', { onclick: () => vueCompte(ctx, 'prive') }, h('span', h('b', 'Confidentialité'), h('small', 'Ce qui est gardé, ce qui sort du téléphone')))))),
    h('section.section', h('h2', 'Supprimer le profil'), h('p.note', 'Mesures, séances, repas et photos seront effacés de ce téléphone, sans retour possible.'), h('button.btn', { onclick: effacer }, 'Supprimer mon profil')));
}
const retour = () => h('button.lien.retour', { onclick: () => vueCompte(ctx) }, 'Mon compte');
// Demande le code actuel avant une action sensible.
const ancien = () => (C.actif().code ? champCode('Code actuel', false, true) : null);
async function bon(a, err) { if (!a || await C.verifier(a.champ.value)) return true; const n = C.attente(C.actif().id); err.dit(n ? `Trop d’essais. Réessaie dans ${n} secondes.` : 'Ce n’est pas ton code actuel.'); return false; }
function changerCode(deja) {
  const err = erreur(), a = ancien(), n = nouveauCode(err, () => C.actif().nom, deja ? 'Nouveau code' : 'Code secret'), b = h('button.btn.fort', { type: 'submit' }, 'Enregistrer le code');
  ctx.afficher(retour(), h('h1', deja ? 'Changer de code' : 'Ajouter un code'), h('form', { onsubmit: (e) => { e.preventDefault(); const code = n.lire(); if (code === null) return; occupe(b, 'Chiffrement…', async () => { if (!await bon(a, err)) return; try { const s = await C.poserCode(code); ctx.afficher(ecranSecours(s, C.actif().nom, () => vueCompte(ctx))); } catch (x) { console.error(x); err.dit(x.message === 'place' ? 'Le navigateur n’a pas assez de place pour chiffrer tes données. Aucun code n’a été ajouté.' : 'Le code n’a pas pu être enregistré.'); } }); } }, a, n.champs, err, b));
}
function retirerCode() {
  const err = erreur(), a = ancien(), b = h('button.btn.fort', { type: 'submit' }, 'Retirer le code');
  ctx.afficher(retour(), h('h1', 'Retirer le code'), h('p', 'Tes données ne seront plus chiffrées, et le code de secours ne servira plus.'), h('form', { onsubmit: (e) => { e.preventDefault(); occupe(b, 'Un instant…', async () => { if (!await bon(a, err)) return; await C.enleverCode(); vueCompte(ctx); }); } }, a, err, b));
}
function effacer() {
  const err = erreur(), a = ancien();
  ctx.afficher(retour(), h('h1', 'Supprimer mon profil'), h('p', 'Pense à enregistrer un fichier de sauvegarde avant, si tu veux garder ton historique.'), h('button.btn', { onclick: () => ctx.aller('suivi', 'donnees') }, 'Enregistrer une sauvegarde'), a, err, supprimer(async () => { if (!await bon(a, err)) return; await C.supprimerProfil(C.actif().id); C.deconnecter(); }, 'Supprimer définitivement'));
}
