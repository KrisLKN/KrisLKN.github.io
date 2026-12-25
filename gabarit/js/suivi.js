// Suivi : mesures au ruban, objectifs, comparaison 3D, équilibre, photos, bilan du mois, données.
import { $, h, garde, nombre, signe, dateTexte, segments, courbe, telecharger } from './dom.js';
import { D, sauver, CHAMPS, champ, actuel, pourCorps, noter, anneauDe } from './donnees.js';
import { PAR_ID } from './exercices.js';
import { MUSCLES, NOMS } from './muscles.js';
import { etatA, serie, avancement, cleJour, seriesParMuscle, total, desequilibre, record, max1, bilanMois, dureeTexte, JOUR } from './calculs.js';
import { supprimer } from './seances.js';
import { photos, ajouterPhoto, retirerPhoto } from './photos.js';
import { imageBilan, videoBilan, offrir } from './bilan.js';
import { vueCardio } from './cardio.js';
import { comparerForme, DISQUES } from './moteur.js';
import { MATERIEL, NIVEAUX } from './exercices.js';
import { actif, sauvegarde, lireSauvegarde, restaurer, oterPhotos } from './coffre.js';

let ctx, ecran = 'accueil';
export function vueSuivi(c, quoi) { ctx = c; ecran = quoi || 'accueil'; montrer(); }
function montrer() {
  ctx.app(['mesures', 'objectifs', 'comparer', 'equilibre', 'photos'].includes(ecran) ? '' : 'jour');
  ctx.legende(); ctx.outils(); ctx.fermer(); ctx.scene.surMuscle = null;
  ctx.scene.corps.colorer({});
  ({ accueil, mesures, objectifs, comparer, equilibre, photos: vuePhotos, bilan, donnees, forme, reglages, cardio: () => { ctx.corpsActuel(); ctx.scene.repos({ az: 18 }); vueCardio(ctx, entete); } })[ecran]();
}
const vers = (k) => { ecran = k; montrer(); };
const page = (...c) => ctx.afficher(ecran === 'accueil' ? null : h('button.lien.retour', { onclick: () => vers('accueil') }, 'Suivi'), ...c);
const entete = (t) => h('div', h('button.lien.retour', { onclick: () => vers('accueil') }, 'Suivi'), h('h1', t));

/* Sommaire : chaque ligne montre déjà l'essentiel */
function accueil() {
  ctx.corpsActuel();
  ctx.scene.repos({ az: 18 });
  const e = actuel(), der = D.mesures.at(-1), obj = Object.keys(D.objectifs), sem = D.journal.filter((j) => j.d >= Date.now() - 28 * JOUR).length, sort = D.sorties.filter((s) => s.d >= Date.now() - 28 * JOUR), nuits = Object.values(D.formes).filter((f) => f.sommeil).length;
  const rang = (k, t, n) => h('li', h('button.rang', { onclick: () => vers(k) }, h('span.large', h('b', t), h('small', n))));
  page(h('h1', 'Suivi'), h('button.btn.fort', { onclick: () => { ecran = 'mesures'; saisir(CHAMPS[0][0]); } }, 'Nouveau relevé de mesures'),
    h('section.section', h('h2', 'Mon corps'), h('ul.liste', rang('mesures', 'Mesures', der ? `${[e.poids && `${nombre(e.poids)} kg`, e.taille && `taille ${nombre(e.taille)} cm`, e.bras && `bras ${nombre(e.bras)} cm`].filter(Boolean).join(', ') || 'Relevé'}, le ${dateTexte(der.d)}` : 'Pas encore de relevé'), rang('objectifs', 'Objectifs', obj.length ? `${obj.length} en cours` : 'Fixe une mesure ou une charge à atteindre'), rang('comparer', 'Comparer deux dates', D.mesures.length > 1 ? 'Ton corps avant et après, côte à côte' : 'Disponible après deux relevés'), rang('photos', 'Photos', 'Gardées sur cet appareil'))),
    h('section.section', h('h2', 'Mon entraînement'), h('ul.liste', rang('bilan', 'Bilan du mois', 'En image ou en vidéo 3D'), h('li', h('button.rang', { onclick: () => ctx.aller('courriel', { type: 'bilan' }) }, h('span.large', h('b', 'Envoyer par e-mail'), h('small', 'Bilan, programme ou repas, avec ta messagerie')))), rang('equilibre', 'Équilibre', `${sem} séance${sem > 1 ? 's' : ''} sur 28 jours`), h('li', h('button.rang', { onclick: () => ctx.aller('repas') }, h('span.large', h('b', 'Repas'), h('small', D.repas.length ? `${new Set(D.repas.map((r) => r.jour)).size} jour${new Set(D.repas.map((r) => r.jour)).size > 1 ? 's' : ''} noté${new Set(D.repas.map((r) => r.jour)).size > 1 ? 's' : ''}` : 'Scanner un produit, noter ses calories')))), rang('cardio', 'Course et cardio', sort.length ? `${nombre(sort.reduce((a, s) => a + s.km, 0))} km sur 28 jours` : 'Course, vélo, marche, rameur, natation'), rang('forme', 'Sommeil et performance', nuits ? `${nuits} nuit${nuits > 1 ? 's' : ''} notée${nuits > 1 ? 's' : ''}` : 'Note ton sommeil dans Aujourd’hui'))),
    h('section.section', h('h2', 'Réglages'), h('ul.liste', h('li', h('button.rang', { onclick: () => ctx.aller('compte') }, h('span.large', h('b', 'Mon compte'), h('small', `${actif()?.nom || ''}, ${actif()?.code ? 'protégé par un code' : 'sans code'}`)))), rang('reglages', 'Matériel et préférences', `${NIVEAUX[D.profil.niveau]}, barre de ${D.profil.barre} kg`), rang('donnees', 'Mes données', 'Sauvegarder, restaurer, effacer'))));
}

/* Sommeil, énergie et performance */
function forme() {
  ctx.corpsActuel(); ctx.scene.repos({ az: 18 });
  const c = comparerForme(D.journal, D.formes), MIN = 4, pc = (v) => `${nombre(v * 100)} %`, bloc = (t, a, na, b, nb, ta, tb) => h('section.section', h('h2', t), na >= MIN && nb >= MIN ? h('dl.chiffres', h('div', h('dt', ta), h('dd', pc(a)), h('small.note', `${na} séances`)), h('div', h('dt', tb), h('dd', pc(b)), h('small.note', `${nb} séances`))) : h('p.note', `Il faut au moins ${MIN} séances de chaque côté. Pour l’instant : ${na} et ${nb}.`));
  const nuits = Object.entries(D.formes).filter(([, f]) => f.sommeil).sort().slice(-30).map(([d, f]) => ({ d, v: f.sommeil }));
  page(h('h1', 'Sommeil et performance'), h('p.note', '100 % veut dire : aussi fort que ton meilleur niveau des 60 jours précédents, sur les mêmes exercices.'),
    bloc('Selon ta nuit', c.sommeil.bas, c.sommeil.nb, c.sommeil.haut, c.sommeil.nh, 'Moins de 7 h', '7 h ou plus'), bloc('Selon ton énergie', c.energie.bas, c.energie.nb, c.energie.haut, c.energie.nh, 'Vidé ou bas', 'Correct ou mieux'),
    nuits.length > 1 ? [h('h2', 'Tes nuits (heures)'), courbe(nuits, { unite: 'h' })] : null, h('p.note.petit', 'Le seuil de 7 h et le minimum de 4 séances sont des choix du site. Un écart entre deux moyennes ne prouve pas que le sommeil en est la cause.'));
}

/* Réglages */
function reglages() {
  ctx.corpsActuel(); ctx.scene.repos({ az: 18 });
  const P = D.profil, garder = () => { sauver('profil'); reglages(); }, bascule = (l, k) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]), coche = (t, k) => h('label.ligne', h('input', { type: 'checkbox', checked: P[k], onchange: (e) => { P[k] = e.target.checked; sauver('profil'); } }), t);
  page(h('h1', 'Matériel et préférences'), h('h2', 'Niveau'), segments(NIVEAUX.slice(1).map((t, i) => [i + 1, t]), P.niveau, (v) => { P.niveau = v; garder(); }, 'Niveau'),
    h('h2', 'Matériel disponible'), h('div.puces.plis', Object.entries(MATERIEL).filter(([k]) => k !== 'aucun').map(([k, t]) => h('button', { 'aria-pressed': String(P.dispo.includes(k)), onclick: () => { P.dispo = bascule(P.dispo, k); garder(); } }, t))), h('p.note.petit', 'Sert au générateur, au programme et aux remplacements.'),
    h('h2', 'Poids de la barre'), segments([[20, '20 kg'], [15, '15 kg'], [10, '10 kg'], [7, '7 kg']], P.barre, (v) => { P.barre = v; garder(); }, 'Barre'),
    h('h2', 'Disques disponibles (kg)'), h('div.puces.plis', DISQUES.map((d) => h('button', { 'aria-pressed': String(P.disques.includes(d)), onclick: () => { P.disques = bascule(P.disques, d); garder(); } }, nombre(d, 2)))),
    h('h2', 'Pendant la séance'), coche('Consignes à la voix', 'voix'), coche('Mode salle : fond noir et gros boutons', 'salle'), ctx.installer());
}

/* Mesures */
function mesures() {
  ctx.corpsActuel();
  ctx.scene.repos({ az: 18 });
  const e = actuel(), cles = CHAMPS.map((c) => c[0]), rien = !Object.keys(e).length;
  page(h('h1', 'Mesures'), rien ? h('p.note', 'Le corps affiché a des proportions moyennes. Entre tes mesures : il prendra ta silhouette.') : h('p.note', 'Le corps en 3D suit tes mesures. Le poids n’est pas utilisé pour le dessiner.'),
    segments([['homme', 'Base homme'], ['femme', 'Base femme']], D.profil.sexe, (v) => { D.profil.sexe = v; sauver('profil'); mesures(); }, 'Corps de base'),
    h('button.btn.fort', { onclick: () => saisir(cles[0]) }, rien ? 'Entrer mes mesures' : 'Nouveau relevé'),
    h('ul.liste', cles.map((k) => { const c = champ(k), s = serie(D.mesures, k), d = s.length > 1 ? s.at(-1).v - s.at(-2).v : 0; return h('li', h('button.rang', { onclick: () => (s.length ? detail(k) : saisir(k)) }, h('span', h('b', c.nom), h('small', s.length ? `Relevé le ${dateTexte(s.at(-1).d)}${d ? `, ${signe(d)} ${c.unite}` : ''}` : 'Pas encore mesuré')), h('span.bout', h('b', s.length ? `${nombre(s.at(-1).v)} ${c.unite}` : 'Entrer')))); })));
}
function detail(k) {
  const c = champ(k), s = serie(D.mesures, k), a = anneauDe(k);
  if (a) { ctx.scene.ruban(a); viserMesure(k); }
  page(h('div.entre', [h('h1', c.nom), h('button.lien', { onclick: mesures }, 'Retour')]), courbe(s, { unite: c.unite, cible: D.objectifs[k]?.v }),
    h('button.btn.fort', { onclick: () => saisir(k, true) }, 'Ajouter une mesure'),
    h('ul.liste', [...s].reverse().map((p) => h('li.item', h('div.entre', h('span', dateTexte(p.d)), h('b', `${nombre(p.v)} ${c.unite}`), supprimer(() => { noter(p.d, { [k]: 0 }); serie(D.mesures, k).length ? detail(k) : mesures(); }))))));
}
function viserMesure(k) {
  const y = { taille: 1.08, poitrine: 1.28, hanches: 0.9, cou: 1.5, bras: 1.25, brasG: 1.25, cuisse: 0.75, cuisseG: 0.75, mollet: 0.38, molletG: 0.38 }[k], s = (ctx.scene.corps.stature || 1.73) / 1.73, cote = /G$/.test(k) ? 1 : ['bras', 'cuisse', 'mollet'].includes(k) ? 1 : 0;
  if (y) ctx.scene.viser({ az: cote ? 30 : 18, el: 8, d: 2.5, cible: [cote * 0.12, y * s, 0] }); else ctx.scene.repos({ az: 18 });
}
// Saisie : la règle glisse sous le repère, le ruban suit sur le corps.
let jourSaisi = null, attente = 0;
function saisir(k, seule) {
  jourSaisi ??= cleJour();
  const c = champ(k), i = CHAMPS.findIndex((x) => x[0] === k), e = actuel(), a = anneauDe(k), PX = 9;
  let v = e[k] || c.depart, touche = !!e[k];
  ctx.legende(); ctx.outils();
  const essai = () => { clearTimeout(attente); attente = setTimeout(() => { const m = { ...actuel(), [k]: v }; ctx.scene.corps.ajuster(D.profil.sexe, pourCorps(m)); ctx.scene.repos({ viser: false }); if (a) ctx.scene.ruban(a); }, 130); };
  const rail = h('div.rail', { style: `width:${((c.max - c.min) / c.pas) * PX}px` }), grad = c.unite === 'kg' ? 10 : 10;
  rail.style.margin = '0 50%';
  rail.style.background = `repeating-linear-gradient(90deg, var(--encre) 0 3px, transparent 3px ${(10 / c.pas) * PX}px) 0 0 / 100% 42px no-repeat, repeating-linear-gradient(90deg, var(--encre) 0 2px, transparent 2px ${(5 / c.pas) * PX}px) 0 0 / 100% 30px no-repeat, repeating-linear-gradient(90deg, var(--encre) 0 1px, transparent 1px ${(1 / c.pas) * PX}px) 0 0 / 100% 18px no-repeat`;
  for (let x = Math.ceil(c.min / grad) * grad; x <= c.max; x += grad) rail.append(h('span', { style: `left:${((x - c.min) / c.pas) * PX}px` }, x));
  const decal = c.min % 10 ? ((Math.ceil(c.min / 10) * 10 - c.min) / c.pas) * PX : 0; if (decal) rail.style.backgroundPositionX = `${decal - (10 / c.pas) * PX}px, ${((Math.ceil(c.min / 5) * 5 - c.min) / c.pas) * PX - (5 / c.pas) * PX}px, 0`;
  const piste = h('div.piste', { tabindex: '-1', 'aria-hidden': 'true' }, rail), champV = h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: c.min, max: c.max, 'aria-label': `${c.nom} en ${c.unite}`, value: v, oninput: () => { const x = parseFloat(champV.value); if (x >= c.min && x <= c.max) { v = x; touche = true; place(); essai(); } }, onfocus: () => champV.select() });
  let muet = true;
  const place = () => { muet = true; piste.scrollLeft = ((v - c.min) / c.pas) * PX; setTimeout(() => { muet = false; }, 80); };
  piste.addEventListener('scroll', () => { if (muet) return; v = Math.round((c.min + Math.round(piste.scrollLeft / PX) * c.pas) * 10) / 10; touche = true; champV.value = v; essai(); }, { passive: true });
  let glisse = null;
  piste.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse') { glisse = [ev.clientX, piste.scrollLeft]; piste.setPointerCapture(ev.pointerId); } });
  piste.addEventListener('pointermove', (ev) => { if (glisse) piste.scrollLeft = glisse[1] - (ev.clientX - glisse[0]); });
  piste.addEventListener('pointerup', () => { glisse = null; });
  const enregistre = (suite) => { clearTimeout(attente); if (suite !== 'passer') { if (!noter(jourSaisi, { [k]: v })) return page(h('p.alerte', 'Le navigateur bloque le stockage : la mesure n’est pas enregistrée.')); } ctx.corpsActuel(); if (seule || i === CHAMPS.length - 1 || suite === 'fin') { jourSaisi = null; return seule ? (ctx.scene.repos({ viser: false }), detail(k)) : mesures(); } saisir(CHAMPS[i + 1][0]); };
  ctx.afficher(h('div.entre', [h('span', h('span.note', seule ? '' : `Mesure ${i + 1} sur ${CHAMPS.length}`), h('h1', c.nom)), h('button.lien', { onclick: () => { clearTimeout(attente); jourSaisi = null; mesures(); } }, 'Fermer')]), h('p.note', c.ou),
    h('div.valeur', champV, h('span', c.unite)), h('div.regle', piste),
    h('div.ligne', seule ? null : h('button.btn', { onclick: () => enregistre('passer') }, 'Passer'), h('button.btn.fort', { onclick: () => enregistre() }, seule || i === CHAMPS.length - 1 ? 'Enregistrer' : 'Enregistrer et continuer')),
    h('label', 'Date du relevé', h('input', { type: 'date', value: jourSaisi, max: cleJour(), onchange: (ev) => { if (ev.target.value) jourSaisi = ev.target.value; } })));
  ctx.scene.repos({ viser: false });
  if (a) ctx.scene.ruban(a);
  viserMesure(k);
  requestAnimationFrame(place);
}

/* Objectifs */
function objectifs() {
  const e = actuel(), cles = Object.keys(D.objectifs), corps = cles.filter((k) => !k.startsWith('ex:')), cible = { ...e }, forts = cles.filter((k) => k.startsWith('ex:'));
  corps.forEach((k) => { cible[k] = D.objectifs[k].v; });
  const visuel = corps.filter((k) => k !== 'poids').length;
  if (visuel) {
    ctx.scene.second().ajuster(D.profil.sexe, pourCorps(cible));
    ctx.corpsActuel();
    ctx.scene.autre.colorer({}); teinter(ctx.scene.autre, '#ffd21f', 0.35);
    ctx.scene.duo();
    ctx.legende([['#c9c5be', 'Aujourd’hui'], ['#ffe27a', 'Ton objectif']]);
  } else { ctx.corpsActuel(); ctx.scene.repos({ az: 18 }); }
  const ligne = (k) => {
    const o = D.objectifs[k], f = k.startsWith('ex:'), c = f ? { nom: PAR_ID[k.slice(3)].nom, unite: 'kg' } : champ(k), r = f && record(D.journal, k.slice(3)), v = f ? (r?.charge ? max1(r.kg, r.reps) : 0) : e[k] || o.depart, p = avancement(o.depart, v, o.v), jours = o.d ? Math.ceil((new Date(`${o.d}T23:59`) - Date.now()) / JOUR) : null;
    return h('li.item', h('div.entre', h('b', c.nom), h('button.lien', { onclick: () => fixer(k) }, 'Modifier')), h('div.jauge', { role: 'progressbar', 'aria-valuenow': Math.round(p * 100), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': c.nom }, h('i', { style: `width:${p * 100}%` })), h('p.note.petit', `${nombre(v)} ${c.unite} aujourd’hui, ${nombre(o.v)} ${c.unite} visés. ${p >= 1 ? 'Objectif atteint.' : `Reste ${nombre(Math.abs(o.v - v))} ${c.unite}${jours === null ? '' : jours >= 0 ? `, ${jours} jours` : ', date dépassée'}.`}`));
  };
  page(h('h1', 'Tes objectifs'), cles.length ? h('ul.liste', [...corps, ...forts].map(ligne)) : h('p.note', 'Fixe une mesure, un poids ou une charge à atteindre. Pour une mesure, tu verras le corps visé à côté du tien.'),
    h('button.btn.fort', { onclick: () => fixer() }, 'Fixer un objectif'), forts.length ? h('p.note.petit', 'Pour les charges, la valeur est ton maximum estimé sur une répétition (formule d’Epley).') : null);
}
function teinter(corps, couleur, k) { const a = corps.geo.attributes.color.array, r = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16) / 255).map((v) => v ** 2.2); for (let i = 0; i < a.length; i += 3) for (let j = 0; j < 3; j++) a[i + j] = a[i + j] * (1 - k) + r[j] * k; corps.geo.attributes.color.needsUpdate = true; }
function fixer(k) {
  const choix = h('select', { disabled: !!k, onchange: () => maj() }, h('optgroup', { label: 'Mesures' }, CHAMPS.filter((c) => c[0] !== 'stature').map((c) => h('option', { value: c[0] }, c[1]))), h('optgroup', { label: 'Charge maximale' }, Object.values(PAR_ID).filter((e) => !e.genre && !e.iso && e.mat.some((m) => ['barre', 'halteres', 'machine', 'poulie'].includes(m))).map((e) => h('option', { value: 'ex:' + e.id }, e.nom))));
  if (k) choix.value = k;
  const v = h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: 1 }), d = h('input', { type: 'date', min: cleJour() }), u = h('span'), ici = h('p.note.petit'), err = h('p.alerte', { hidden: true });
  const valeurNow = () => { const x = choix.value; if (x.startsWith('ex:')) { const r = record(D.journal, x.slice(3)); return r?.charge ? max1(r.kg, r.reps) : 0; } return actuel()[x] || 0; };
  const maj = () => { const x = choix.value, o = D.objectifs[x], c = x.startsWith('ex:') ? { unite: 'kg' } : champ(x), n = valeurNow(); u.textContent = `Valeur visée (${c.unite})`; v.value = o?.v ?? ''; d.value = o?.d ?? ''; ici.textContent = n ? `Aujourd’hui : ${nombre(n)} ${c.unite}.` : x.startsWith('ex:') ? 'Aucune série notée pour cet exercice.' : 'Pas encore mesuré : entre d’abord ta mesure du jour pour suivre l’avancement.'; };
  maj();
  ctx.feuille(h('div.entre', [h('h2', k ? 'Modifier l’objectif' : 'Fixer un objectif'), h('button.lien', { onclick: ctx.fermer }, 'Fermer')]), h('label', 'Quoi', choix), ici, h('label', u, v), h('label', 'Pour le (facultatif)', d), err,
    h('div.ligne', k ? supprimer(() => { delete D.objectifs[k]; sauver('objectifs'); montrer(); }) : null, h('button.btn.fort', { onclick: () => { const x = choix.value, val = parseFloat(v.value), c = x.startsWith('ex:') ? { min: 1, max: 600 } : champ(x); if (!(val >= c.min && val <= c.max)) { err.hidden = false; err.textContent = `Entre une valeur entre ${c.min} et ${c.max}.`; return; } const n = valeurNow(); D.objectifs[x] = { v: val, d: d.value || null, depart: D.objectifs[x]?.v === val ? D.objectifs[x].depart : n || (x.startsWith('ex:') ? 0 : val) }; sauver('objectifs'); montrer(); } }, 'Enregistrer')));
}

/* Comparer deux dates */
const cmp = {};
function comparer() {
  const dates = D.mesures.map((m) => m.d);
  if (dates.length < 2) { ctx.corpsActuel(); ctx.scene.repos({ az: 18 }); return page(h('h1', 'Comparer deux dates'), h('p.note', 'Il faut au moins deux relevés de mesures, à deux dates différentes.'), h('button.btn.fort', { onclick: () => vers('mesures') }, 'Entrer mes mesures')); }
  if (!dates.includes(cmp.a)) cmp.a = dates[0];
  if (!dates.includes(cmp.b)) cmp.b = dates.at(-1);
  const A = etatA(D.mesures, cmp.a), B = etatA(D.mesures, cmp.b);
  ctx.scene.second().ajuster(D.profil.sexe, pourCorps(B));
  ctx.scene.corps.ajuster(D.profil.sexe, pourCorps(A));
  ctx.scene.autre.colorer({});
  ctx.scene.duo();
  ctx.legende([['#c9c5be', `À gauche : ${dateTexte(cmp.a)}`], ['#c9c5be', `À droite : ${dateTexte(cmp.b)}`]]);
  const choix = (nom, k) => h('label', nom, h('select', { onchange: (e) => { cmp[k] = e.target.value; comparer(); } }, dates.map((d) => { const o = h('option', { value: d }, dateTexte(d)); o.selected = d === cmp[k]; return o; })));
  const lignes = CHAMPS.map((c) => c[0]).filter((k) => A[k] || B[k]);
  page(h('h1', 'Comparer deux dates'), h('div.deux', choix('Avant', 'a'), choix('Après', 'b')),
    h('table.tableau', h('thead', h('tr', h('th', 'Mesure'), h('th', 'Avant'), h('th', 'Après'), h('th', 'Écart'))), h('tbody', lignes.map((k) => { const c = champ(k); return h('tr', h('td', `${c.nom} (${c.unite})`), h('td', nombre(A[k])), h('td', nombre(B[k])), h('td', h('b', A[k] && B[k] ? signe(B[k] - A[k]) : '–'))); }))));
}

/* Équilibre */
function equilibre() {
  ctx.corpsActuel();
  const fin = Date.now(), s = seriesParMuscle(D.journal, PAR_ID, fin - 28 * JOUR), e = actuel();
  const paires = [['Poussée', 'Tirage', total(s, 'poussee'), total(s, 'tirage')], ['Haut du corps', 'Bas du corps', total(s, 'haut'), total(s, 'bas')], ['Avant des cuisses', 'Arrière des cuisses', total(s, 'avantCuisse'), total(s, 'arriereCuisse')]];
  const face = ([a, b, x, y], texte, ecart) => { const m = Math.max(x, y, 0.01); return h(`div.face${ecart ? '.ecart' : ''}`, h('div.entre.petit', h('b', a), h('b', b)), h('div.duo', h('span', h('i', { style: `width:${(100 * x) / m}%` })), h('span', h('i', { style: `width:${(100 * y) / m}%` }))), h('div.entre.petit.note', h('span', texte(x)), h('span', texte(y)))); };
  const cotes = [['bras', 'Bras'], ['cuisse', 'Cuisse'], ['mollet', 'Mollet']].filter(([k]) => e[k] && e[k + 'G']), oublies = NOMS.filter((m) => !(s[m] > 0)), des = paires.filter((p) => desequilibre(p[2], p[3]));
  const mel = Object.fromEntries(Object.entries(s).map(([m, v]) => { const k = 0.25 + 0.75 * Math.min(1, v / 40), A = [0xc9, 0xc5, 0xbe], B = [0xcf, 0x2e, 0x3a]; return [m, '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join('')]; }));
  ctx.scene.repos({ az: 22 });
  ctx.scene.corps.colorer(mel);
  ctx.outils(h('button', { onclick: () => ctx.scene.viser({ az: Math.cos((ctx.scene.vue.az * Math.PI) / 180) > 0 ? 180 : 0, el: 4 }) }, 'Face / dos'));
  const rien = !Object.keys(s).length;
  page(h('h1', 'Équilibre du corps'), h('p.note', 'Séries des 28 derniers jours.'), rien ? h('p', 'Aucune série notée sur cette période.') : [h('div.section', paires.map((p) => face(p, (v) => `${nombre(v)} séries`, desequilibre(p[2], p[3])))),
    des.length ? h('div.alerte.section', des.map(([a, b, x, y]) => h('p', `${x < y ? a : b} : ${nombre(Math.min(x, y))} séries contre ${nombre(Math.max(x, y))} pour ${(x < y ? b : a).toLowerCase()}.`))) : h('p', 'Aucun écart de plus d’un tiers entre ces groupes.'),
    oublies.length ? h('section.section', h('h2', 'Pas travaillés'), h('div.puces.plis', oublies.map((m) => h('button', { onclick: () => ctx.aller('corps') }, MUSCLES[m].nom)))) : null],
    h('section.section', h('h2', 'Gauche et droite'), cotes.length ? cotes.map(([k, t]) => face([`${t} gauche`, `${t} droit${k === 'cuisse' ? 'e' : ''}`, e[k + 'G'], e[k]], (v) => `${nombre(v)} cm`, false)).concat(h('p.note.petit', cotes.map(([k, t]) => `${t} : ${nombre(Math.abs(e[k] - e[k + 'G']))} cm d’écart`).join('. ') + '.')) : h('p.note', 'Mesure les deux bras, cuisses ou mollets pour voir l’écart.')),
    h('p.note.petit', 'Une couleur rouge signale un écart de plus d’un tiers, à partir de 4 séries. Ce seuil et ces groupes sont des choix du site, pas une norme.'));
}

/* Photos */
let vueP = 'face';
async function vuePhotos() {
  ctx.corpsActuel(); ctx.scene.repos({ az: vueP === 'dos' ? 180 : vueP === 'profil' ? 90 : 0 });
  const corps = h('div.section', h('p.note', 'Chargement…')), fichier = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = fichier.files[0]; fichier.value = ''; if (!f) return; try { await ajouterPhoto(f, vueP, cleJour()); vuePhotos(); } catch { corps.prepend(h('p.alerte', 'Cette photo n’a pas pu être enregistrée.')); } } });
  page(h('h1', 'Photos de progression'), h('p.note', 'Elles restent sur cet appareil : rien n’est envoyé.'), segments([['face', 'Face'], ['profil', 'Profil'], ['dos', 'Dos']], vueP, (v) => { vueP = v; vuePhotos(); }, 'Vue'), h('button.btn.fort', { onclick: () => fichier.click() }, 'Ajouter une photo'), fichier, corps);
  let l;
  try { l = (await photos()).filter((p) => p.vue === vueP); } catch { return corps.replaceChildren(h('p.alerte', 'Le navigateur bloque l’enregistrement des photos (navigation privée, par exemple).')); }
  if (!l.length) return corps.replaceChildren(h('p.note', 'Aucune photo pour cette vue. Prends-les toujours au même endroit, à la même distance et avec la même lumière.'));
  const url = new Map(l.map((p) => [p.id, URL.createObjectURL(p.blob)])), [a, b] = [l[0], l.at(-1)];
  let sup = null;
  if (l.length > 1) {
    const ia = h('img', { alt: `Photo du ${dateTexte(a.d)}`, src: url.get(a.id) }), ib = h('img', { alt: `Photo du ${dateTexte(b.d)}`, src: url.get(b.id) }), r = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Passer d’une photo à l’autre', oninput: () => { ib.style.clipPath = `inset(0 0 0 ${r.value}%)`; } });
    ib.style.clipPath = 'inset(0 0 0 50%)';
    const choix = (nom, img, d) => h('label', nom, h('select', { onchange: (e) => { img.src = url.get(+e.target.value); } }, l.map((p) => { const o = h('option', { value: p.id }, dateTexte(p.d)); o.selected = p === d; return o; })));
    sup = [h('div.photo', ia, ib), r, h('div.deux', choix('À gauche', ia, a), choix('À droite', ib, b))];
  }
  corps.replaceChildren(...[sup, h('div.cartes', [...l].reverse().map((p) => h('div.section', h('div.photo', h('img', { src: url.get(p.id), alt: `Photo du ${dateTexte(p.d)}` })), h('b', dateTexte(p.d)), supprimer(async () => { await retirerPhoto(p.id); vuePhotos(); }))))].flat().filter(Boolean));
}

/* Bilan du mois */
let moisVu = null;
function bilan() {
  const now = new Date();
  moisVu ??= [now.getFullYear(), now.getMonth()];
  const [a, m] = moisVu, b = bilanMois(D.journal, D.mesures, a, m, PAR_ID), titre = new Date(a, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }), T = titre[0].toUpperCase() + titre.slice(1), nb = new Date(a, m + 1, 0).getDate(), vide = (new Date(a, m, 1).getDay() + 6) % 7;
  ctx.corpsActuel();
  ctx.scene.repos({ az: 22, metre: false });
  const mx = Math.max(12, ...Object.values(b.muscles)), mel = Object.fromEntries(Object.entries(b.muscles).map(([k, v]) => { const t = 0.25 + (0.75 * v) / mx, A = [0xc9, 0xc5, 0xbe], B = [0xcf, 0x2e, 0x3a]; return [k, '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('')]; }));
  ctx.scene.corps.colorer(mel);
  const change = (d) => { const x = new Date(a, m + d, 1); moisVu = [x.getFullYear(), x.getMonth()]; bilan(); }, etat = h('p.note.petit', { role: 'status' });
  const cree = async (f, ext, btn) => { btn.disabled = true; const t = btn.textContent; try { const blob = await f(ctx, b, T, (p) => { btn.textContent = `Création… ${Math.round(p * 100)} %`; }); await offrir(blob, `bilan-${a}-${String(m + 1).padStart(2, '0')}.${ext}`); etat.textContent = 'Bilan prêt.'; } catch (e) { if (e?.name !== 'AbortError') { console.error(e); etat.textContent = 'Le bilan n’a pas pu être créé sur ce navigateur.'; } } btn.disabled = false; btn.textContent = t; };
  page(h('div.entre', [h('button.lien', { onclick: () => change(-1) }, 'Mois d’avant'), new Date(a, m + 1, 1) <= now ? h('button.lien', { onclick: () => change(1) }, 'Mois d’après') : null]), h('h1', T),
    h('dl.chiffres', h('div', h('dt', 'Séances'), h('dd', b.seances)), h('div', h('dt', 'Temps'), h('dd', b.duree ? dureeTexte(b.duree) : '–')), h('div', h('dt', 'Séries'), h('dd', b.series)), h('div', h('dt', 'Soulevé'), h('dd', nombre(b.volume, 0), h('small', ' kg')))),
    h('div.mois', { role: 'img', 'aria-label': `Jours d’entraînement : ${b.jours.join(', ') || 'aucun'}` }, Array.from({ length: vide }, () => h('span.hors')), Array.from({ length: nb }, (_, i) => h(`span${b.jours.includes(i + 1) ? '.fait' : ''}`, i + 1))),
    b.records.length ? h('section.section', h('h2', 'Records'), h('ul.liste', b.records.map((r) => h('li.item', h('div.entre', h('b', PAR_ID[r.ex].nom), h('span', r.apres.kg ? `${nombre(r.apres.kg)} kg × ${r.apres.reps}` : nombre(r.apres.v))))))) : null,
    Object.keys(b.ecarts).length ? h('section.section', h('h2', 'Mesures'), h('ul.liste', Object.entries(b.ecarts).map(([k, v]) => h('li.item', h('div.entre', h('span', champ(k).nom), h('b', `${signe(v)} ${champ(k).unite}`)))))) : null,
    b.seances || Object.keys(b.ecarts).length ? [h('div.ligne', h('button.btn.fort', { onclick: (e) => cree(imageBilan, 'png', e.target) }, 'Créer l’image'), 'VideoEncoder' in window ? h('button.btn', { onclick: (e) => cree(videoBilan, 'mp4', e.target) }, 'Créer la vidéo 3D') : null), h('button.btn', { onclick: () => ctx.aller('courriel', { type: 'bilan', mois: [a, m] }) }, 'Envoyer par e-mail'), etat] : h('p.note', 'Rien de noté ce mois-ci.'));
}

/* Données */
function donnees() {
  ctx.corpsActuel(); ctx.scene.repos({ az: 18 });
  const f = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const x = f.files[0]; f.value = ''; if (!x) return; const o = lireSauvegarde(await x.text()), ok = !!o && restaurer(o); note.textContent = ok ? 'Données restaurées. La page se recharge.' : o ? 'Le navigateur n’a pas assez de place pour tout remettre.' : 'Ce fichier n’est pas une sauvegarde de Gabarit.'; if (ok) setTimeout(() => location.reload(), 900); } }), note = h('p.note', { role: 'status' });
  const protege = h('p.note', { role: 'status' });
  navigator.storage?.persisted?.().then((o) => { protege.textContent = o ? 'Protection active : le navigateur ne les effacera pas pour gagner de la place.' : 'Le navigateur peut les effacer s’il manque de place. Installe Gabarit sur l’écran d’accueil pour mieux les protéger.'; }).catch(() => {});
  page(h('h1', 'Mes données'), h('p', 'Tes mesures, séances et photos sont gardées sur cet appareil. Le site n’a ni compte ni serveur, et il bloque les connexions vers d’autres sites. Une seule exception : quand tu scannes un produit, le numéro du code-barres part chez Open Food Facts.'), protege,
    h('p.note', 'Vider les données du navigateur les efface aussi. Enregistre un fichier de temps en temps, ou pour passer sur un autre appareil. Les photos n’y sont pas incluses.'),
    h('button.btn.fort', { onclick: () => telecharger(`gabarit-${cleJour()}.json`, sauvegarde()) }, 'Enregistrer un fichier'), h('button.btn', { onclick: () => f.click() }, 'Restaurer depuis un fichier'), f, note,
    h('p.note.petit', 'Ce fichier n’est pas chiffré : range-le dans un endroit à toi.'), supprimer(async () => { for (const k of Object.keys(garde.tout())) garde.retirer(k); await oterPhotos().catch(() => {}); location.reload(); }, 'Vider ce profil'));
}
