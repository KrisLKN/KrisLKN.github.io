// E-mails : un message propre, ouvert dans la messagerie du téléphone ou copié avec sa mise en forme.
import { h, nombre, signe, dateTexte, segments } from './dom.js';
import { D, sauver, champ } from './donnees.js';
import { PAR_ID } from './exercices.js';
import { bilanMois, dureeTexte, cleJour, JOUR } from './calculs.js';
import { BUTS, PHASES, aFaire, calendrier, seancePrevue } from './moteur.js';
import { totaux } from './aliments.js';
import { actif } from './coffre.js';
import { offrir, imageBilan } from './bilan.js';

const LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], Maj = (t) => t[0].toUpperCase() + t.slice(1), pl = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
let ctx, type = 'bilan', mois = null;

/* Contenu : titre, phrase d'introduction, chiffres clés, tableaux */
const CONTENUS = {
  bilan() {
    const [a, m] = mois || [new Date().getFullYear(), new Date().getMonth()], b = bilanMois(D.journal, D.mesures, a, m, PAR_ID), t = new Date(a, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), s = D.sorties.filter((x) => { const d = new Date(x.d); return d.getFullYear() === a && d.getMonth() === m; });
    return { vide: !b.seances && !s.length && !Object.keys(b.ecarts).length, titre: `Bilan d’entraînement, ${t}`, intro: `Voici mon bilan d’entraînement de ${t}.`,
      chiffres: [['Séances', String(b.seances)], ['Temps', b.duree ? dureeTexte(b.duree) : '0 min'], ['Séries', String(b.series)], ...(b.volume ? [['Charge totale', `${nombre(b.volume, 0)} kg`]] : [])],
      tables: [['Records', b.records.map((r) => [PAR_ID[r.ex].nom, r.apres.kg ? `${nombre(r.apres.kg)} kg × ${r.apres.reps}` : nombre(r.apres.v)])], ['Évolution des mesures', Object.entries(b.ecarts).map(([k, v]) => [champ(k).nom, `${signe(v)} ${champ(k).unite}`])], ['Course et cardio', s.length ? [[pl(s.length, 'sortie'), `${nombre(s.reduce((x, y) => x + y.km, 0))} km en ${dureeTexte(s.reduce((x, y) => x + y.temps, 0))}`]] : []]] };
  },
  programme() {
    const P = D.programme;
    if (!P) return { vide: true, titre: 'Programme d’entraînement' };
    const reste = aFaire(P, D.journal), S = reste[0]?.[0] || 8, cal = calendrier(P, D.journal);
    return { titre: `Programme d’entraînement, semaine ${S} sur 8`, intro: `Voici mon programme de la semaine ${S} sur 8 (${PHASES[S - 1].toLowerCase()}). Objectif : ${BUTS[P.but].nom.toLowerCase()}.`,
      chiffres: [['Séances par semaine', String(P.seances.length)], ['Jours', P.jours.map((j) => LONGS[j].slice(0, 3)).join(', ')]],
      tables: P.seances.map((s, k) => { const d = cal.find((x) => x.k === k && x.s === S); return [`${s.nom}${d ? `, ${dateTexte(d.d, true)}` : ', faite'}`, seancePrevue(P, S, k, PAR_ID).items.map((i) => [PAR_ID[i.ex].nom, `${i.series} × ${i.min} à ${i.max}${PAR_ID[i.ex].unite === 'temps' ? ' s' : ''}`])]; }) };
  },
  repas() {
    const lim = cleJour(new Date(Date.now() - 6 * JOUR)), l = D.repas.filter((r) => r.jour >= lim), jours = [...new Set(l.map((r) => r.jour))].sort(), t = totaux(l), n = jours.length || 1, sans = l.filter((r) => r.p === null || r.p === undefined).length;
    return { vide: !l.length, titre: 'Journal alimentaire, 7 derniers jours', intro: `Voici mon journal alimentaire des 7 derniers jours (${pl(jours.length, 'jour')} noté${jours.length > 1 ? 's' : ''}). Les valeurs sont estimées.${sans ? ` Pour ${pl(sans, 'aliment')}, seules les calories sont connues.` : ''}`,
      chiffres: [['Calories par jour noté', `${nombre(t.k / n, 0)} kcal`], ['Protéines', `${nombre(t.p / n, 0)} g`], ['Glucides', `${nombre(t.c / n, 0)} g`], ['Lipides', `${nombre(t.l / n, 0)} g`]],
      tables: jours.map((j) => { const x = l.filter((r) => r.jour === j); return [`${Maj(dateTexte(j, true))}, ${nombre(totaux(x).k, 0)} kcal`, x.map((r) => [r.nom, `${r.u === 'part' ? `${nombre(r.q, 2)} part${r.q >= 2 ? 's' : ''}` : `${nombre(r.q, 0)} ${r.u}`}, ${nombre(totaux([r]).k, 0)} kcal`])]; }) };
  },
};
const signature = () => { const n = actif()?.nom; return n && n !== 'Mon profil' ? n : ''; };
// Version texte, lisible dans toutes les messageries.
export function enTexte(c, nom) {
  const l = ['Bonjour,', '', c.intro, '', ...c.chiffres.map(([a, b]) => `${a} : ${b}`)];
  for (const [t, r] of c.tables) if (r.length) l.push('', t.toUpperCase(), ...r.map(([a, b]) => `- ${a} : ${b}`));
  return [...l, '', 'Cordialement,', ...(nom ? [nom] : [])].join('\n');
}
// Version mise en forme : tableaux et styles dans les balises, ce que gardent Gmail, Outlook et Mail.
function enPage(c, nom) {
  const f = 'font-family:Arial,Helvetica,sans-serif;color:#14151a;', td = (s, ...x) => h('td', { style: f + s }, x), p = (t, s = '') => h('p', { style: `${f}font-size:15px;line-height:1.5;margin:0 0 14px;${s}` }, t);
  const lignes = (r) => h('table', { role: 'presentation', width: '100%', cellpadding: 0, cellspacing: 0, style: 'border-collapse:collapse;margin:0 0 18px;width:100%' }, h('tbody', r.map(([a, b]) => h('tr', td('padding:8px 8px 8px 0;border-top:1px solid #d6d7da;font-size:14px', a), td('padding:8px 0;border-top:1px solid #d6d7da;font-size:14px;font-weight:bold;text-align:right', b)))));
  return h('table', { role: 'presentation', width: '100%', cellpadding: 0, cellspacing: 0, style: 'border-collapse:collapse;max-width:600px;width:100%;background:#ffffff' }, h('tbody',
    h('tr', td('background:#ffd21f;padding:18px 22px;font-size:21px;font-weight:bold;line-height:1.25', c.titre)),
    h('tr', td('padding:22px', p('Bonjour,'), p(c.intro), lignes(c.chiffres), c.tables.filter(([, r]) => r.length).map(([t, r]) => [h('p', { style: `${f}font-size:16px;font-weight:bold;margin:6px 0 8px` }, t), lignes(r)]), p('Cordialement,', 'margin:8px 0 0'), nom ? p(nom, 'margin:0') : null))));
}

export function vueCourriel(c, arg) {
  ctx = c;
  if (arg?.type) type = arg.type;
  mois = arg?.mois || null;
  ctx.app('plein'); ctx.fermer();
  ecran();
}
function ecran() {
  const c = CONTENUS[type](), tete = [h('button.lien.retour', { onclick: () => ctx.aller('suivi') }, 'Suivi'), h('h1', 'Envoyer par e-mail'), segments([['bilan', 'Bilan du mois'], ['programme', 'Programme'], ['repas', 'Repas']], type, (v) => { type = v; ecran(); }, 'Contenu')];
  if (c.vide) return ctx.afficher(tete, h('p.note', { bilan: 'Rien de noté ce mois-ci : il n’y a rien à envoyer.', programme: 'Crée d’abord un programme.', repas: 'Aucun repas noté ces 7 derniers jours.' }[type]));
  const nom = signature(), dest = h('input', { type: 'text', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', value: D.profil.mail || '', placeholder: 'coach@exemple.fr' }), sujet = h('input', { type: 'text', value: c.titre, maxlength: 150 }), texte = h('textarea', { rows: 12 }), err = h('p.alerte', { hidden: true, role: 'alert' }), etat = h('p.note', { role: 'status' });
  texte.value = enTexte(c, nom);
  const page = enPage(c, nom), adresse = () => { const v = dest.value.trim(); if (v && !/^[^\s@,;<>?&]+@[^\s@,;<>?&]+\.[^\s@,;<>?&]+$/.test(v)) { err.textContent = 'Cette adresse n’est pas valide.'; err.hidden = false; dest.focus(); return null; } err.hidden = true; if (v !== (D.profil.mail || '')) { if (v) D.profil.mail = v; else delete D.profil.mail; sauver('profil'); } return v; };
  const ouvrir = () => {
    const a = adresse();
    if (a === null) return;
    const lien = `mailto:${encodeURIComponent(a).replace('%40', '@')}?subject=${encodeURIComponent(sujet.value)}&body=${encodeURIComponent(texte.value.replace(/\r?\n/g, '\r\n'))}`;
    if (lien.length > 8000) etat.textContent = 'Message long : si ta messagerie le coupe, utilise « Copier la mise en forme ».'; else etat.textContent = 'Message ouvert dans ta messagerie. Rien ne s’ouvre ? Copie le texte, puis colle-le dans un nouvel e-mail.';
    h('a', { href: lien }).click();
  };
  const copier = async (riche) => { try { if (riche && window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([page.outerHTML], { type: 'text/html' }), 'text/plain': new Blob([texte.value], { type: 'text/plain' }) })]); else await navigator.clipboard.writeText(texte.value); etat.textContent = riche ? 'Copié avec la mise en forme. Colle-le dans un nouvel e-mail.' : 'Texte copié.'; } catch (e) { console.error(e); etat.textContent = 'Ce navigateur a refusé la copie.'; } };
  const joindre = async (e) => { const b = e.currentTarget, t = b.textContent, [a, m] = mois || [new Date().getFullYear(), new Date().getMonth()]; b.disabled = true; b.textContent = 'Création…'; try { ctx.corpsActuel(); await offrir(await imageBilan(ctx, bilanMois(D.journal, D.mesures, a, m, PAR_ID), Maj(new Date(a, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))), `bilan-${a}-${String(m + 1).padStart(2, '0')}.png`); } catch (x) { console.error(x); etat.textContent = 'L’image n’a pas pu être créée.'; } b.disabled = false; b.textContent = t; };
  ctx.afficher(tete, h('label', 'Destinataire', dest), h('label', 'Objet', sujet), h('label', 'Message', texte), err, h('button.btn.fort', { onclick: ouvrir }, 'Ouvrir dans ma messagerie'), etat,
    h('p.note.petit', 'Rien ne part sans toi : c’est ta messagerie qui envoie. Ce message contient des données personnelles, vérifie l’adresse.'),
    h('section.section', h('h2', 'Version mise en forme'), h('p.note', 'À copier, puis à coller dans Gmail, Outlook ou Mail. Elle ne reprend pas ce que tu changes dans le message ci-dessus.'), h('div.ligne', h('button.btn', { onclick: () => copier(true) }, 'Copier la mise en forme'), h('button.btn', { onclick: () => copier(false) }, 'Copier le texte')), type === 'bilan' ? h('button.btn', { onclick: joindre }, 'Partager l’image du bilan') : null, h('div.apercuMail', page)));
}
