// Le voyage et ses calculs : dates, trajets, programme, budget, valise, exports. Aucun affichage ici.
import { distance, angle, RAYON } from './geo.js';
import { cle, plusJours, ecart, estJour, jourDe, sansAccent } from './dom.js';

/* Transports. Durée estimée = attente + distance × détour ÷ vitesse. Ces valeurs sont des choix, affichés dans l'application. */
export const MODES = {
  avion: { nom: 'Avion', en: 'en avion', att: 0.5, det: 1, v: 800 }, train: { nom: 'Train', en: 'en train', att: 0.25, det: 1.2, v: 130 }, voiture: { nom: 'Voiture', en: 'en voiture', att: 0.25, det: 1.25, v: 85 }, bus: { nom: 'Bus', en: 'en bus', att: 0.25, det: 1.25, v: 65 },
  bateau: { nom: 'Bateau', en: 'en bateau', att: 0.3, det: 1.1, v: 35 }, velo: { nom: 'Vélo', en: 'à vélo', att: 0, det: 1.25, v: 15 }, pied: { nom: 'À pied', en: 'à pied', att: 0, det: 1.25, v: 4.5 },
};
export const dureeTrajet = (mode, km) => { const m = MODES[mode] || MODES.avion; return m.att + (km * m.det) / m.v; };
export const modeConseille = (km) => (km > 650 ? 'avion' : km > 2.5 ? 'voiture' : 'pied'); // choix de départ, modifiable
export const TYPES = { hotel: { nom: 'Hébergement', ico: 'lit', cat: 'hebergement' }, resto: { nom: 'Restaurant', ico: 'couverts', cat: 'restauration' }, visite: { nom: 'Visite ou activité', ico: 'temple', cat: 'activites' }, transport: { nom: 'Transport', ico: 'bus', cat: 'transport' }, autre: { nom: 'Autre', ico: 'etoile', cat: 'autre' } };
export const CATEGORIES = { transport: { nom: 'Transport', ico: 'avion', coul: '#0a7f9c' }, hebergement: { nom: 'Hébergement', ico: 'lit', coul: '#3f6fe0' }, restauration: { nom: 'Restauration', ico: 'couverts', coul: '#f2a900' }, activites: { nom: 'Activités', ico: 'temple', coul: '#8a4fd0' }, autre: { nom: 'Autre', ico: 'etoile', coul: '#5b7680' } };

/* ---- Création ---- */
export const nouvelleEtape = (l, nuits = 3) => ({ id: cle(), nom: l.nom, pays: l.pays || '', lat: l.lat, lon: l.lon, tz: l.tz || '', nuits, via: { mode: null, nuit: 0, duree: null, prix: null, par: 'pers', devise: null }, note: '' });
export const nouveauVoyage = (o = {}) => ({ id: cle(), nom: '', debut: null, personnes: 1, budget: null, devise: 'EUR', depart: null, retour: true, viaRetour: { mode: null, nuit: 0, duree: null, prix: null, par: 'pers', devise: null }, quotidien: null, etapes: [], lieux: [], taches: [], valise: null, depenses: [], frais: [], journal: {}, cree: Date.now(), ...o });
export const nomVoyage = (v, nomPays) => v.nom || (v.etapes.length ? [...new Set(v.etapes.map((e) => nomPays?.(e.pays) || e.nom))].slice(0, 3).join(', ') : 'Nouveau voyage');
// Remet d'aplomb un voyage venu d'un fichier : types, champs manquants, jours impossibles. null si ce n'en est pas un.
export function verifierVoyage(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.etapes)) return null;
  const n = (v, a = -1e12, b = 1e12) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, +v)) : null), t = (v, m = 300) => (v === null || v === undefined ? '' : String(v).slice(0, m)), prix = (p) => (Array.isArray(p) && n(p[0]) !== null && n(p[1]) !== null ? [n(p[0], 0), n(p[1], 0)].sort((a, b) => a - b) : n(p, 0)), dev = (d) => (/^[A-Z]{3}$/.test(d) ? d : null), geo = (l) => n(l?.lat) !== null && n(l?.lon) !== null && Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180;
  const via = (q) => ({ mode: MODES[q?.mode] ? q.mode : null, nuit: q?.nuit ? 1 : 0, duree: n(q?.duree, 0, 200), prix: prix(q?.prix), par: q?.par === 'total' ? 'total' : 'pers', devise: dev(q?.devise), ref: t(q?.ref, 80), heure: heureOk(q?.heure), arrivee: heureOk(q?.arrivee) }), lieu = (l) => (geo(l) ? { nom: t(l.nom, 120), pays: t(l.pays, 2).toUpperCase(), lat: +l.lat, lon: +l.lon, tz: t(l.tz, 60) } : null);
  const v = nouveauVoyage({ id: t(x.id, 40) || cle(), nom: t(x.nom, 80), debut: estJour(x.debut) ? x.debut : null, personnes: n(x.personnes, 1, 99) || 1, budget: n(x.budget, 0), devise: dev(x.devise) || 'EUR', depart: x.depart ? lieu(x.depart) : null, retour: x.retour !== false, viaRetour: via(x.viaRetour), quotidien: x.quotidien && prix(x.quotidien.montant) !== null ? { montant: prix(x.quotidien.montant), devise: dev(x.quotidien.devise) } : null, cree: n(x.cree, 0, 1e14) || Date.now() });
  v.etapes = x.etapes.filter(geo).map((e) => ({ id: t(e.id, 40) || cle(), ...lieu(e), nuits: Math.round(n(e.nuits, 0, 365) ?? 1), via: via(e.via), note: t(e.note, 2000) }));
  const ids = new Set(v.etapes.map((e) => e.id)), liste = (l) => (Array.isArray(l) ? l.filter((y) => y && typeof y === 'object') : []);
  v.lieux = liste(x.lieux).map((l) => ({ id: t(l.id, 40) || cle(), etape: ids.has(l.etape) ? l.etape : v.etapes[0]?.id || null, j: n(l.j, 0, 365), heure: heureOk(l.heure), type: TYPES[l.type] ? l.type : 'autre', nom: t(l.nom, 140) || 'Sans nom', lat: geo(l) ? +l.lat : null, lon: geo(l) ? +l.lon : null, prix: prix(l.prix), devise: dev(l.devise), par: ['pers', 'nuit', 'total'].includes(l.par) ? l.par : 'total', option: !!l.option, fait: !!l.fait, note: t(l.note, 1000), lien: /^https?:\/\//.test(l.lien || '') ? t(l.lien, 500) : '' }));
  v.taches = liste(x.taches).map((y) => ({ id: t(y.id, 40) || cle(), texte: t(y.texte, 240), avant: estJour(y.avant) ? y.avant : null, fait: !!y.fait })).filter((y) => y.texte);
  v.depenses = liste(x.depenses).map((y) => ({ id: t(y.id, 40) || cle(), date: estJour(y.date) ? y.date : jourDe(), montant: n(y.montant) ?? 0, devise: dev(y.devise) || v.devise, cat: CATEGORIES[y.cat] ? y.cat : 'autre', texte: t(y.texte, 140) }));
  v.frais = liste(x.frais).map((y) => ({ id: t(y.id, 40) || cle(), nom: t(y.nom, 140) || 'Frais', montant: prix(y.montant), devise: dev(y.devise), par: y.par === 'pers' ? 'pers' : 'total', cat: CATEGORIES[y.cat] ? y.cat : 'autre' }));
  if (x.valise && typeof x.valise === 'object') v.valise = liste(x.valise).map((y) => ({ id: t(y.id, 40) || cle(), nom: t(y.nom, 60), cat: BAGAGES[y.cat] ? y.cat : 'autre', n: n(y.n, 0, 99) ?? 1, ok: !!y.ok }));
  if (x.journal && typeof x.journal === 'object') for (const [j, z] of Object.entries(x.journal)) if (estJour(j) && z) v.journal[j] = t(z, 4000);
  return nettoyer(v);
}
const heureOk = (h) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(h || '') ? h.padStart(5, '0') : null);
// Un lieu prévu un jour qui n'existe plus redevient « à placer ».
export function nettoyer(v) { const e = Object.fromEntries(v.etapes.map((x) => [x.id, x])); for (const l of v.lieux) { if (!e[l.etape]) l.etape = v.etapes[0]?.id || null; if (l.j !== null && l.j !== undefined && l.j > (e[l.etape]?.nuits ?? 0)) l.j = null; } return v; }

/* ---- Dates et trajets ---- */
// Pour chaque étape : jour d'arrivée et de départ, comptés depuis le premier jour (0).
export function calendrier(v) { let n = 0; const e = v.etapes.map((x, i) => { if (x.via?.nuit && (i || v.depart)) n += 1; const a = n; n += x.nuits; return { a, d: n }; }); return { e, fin: v.etapes.length ? n + (v.retour && v.depart && v.viaRetour?.nuit ? 1 : 0) : 0 }; }
export const finVoyage = (v) => (v.debut ? plusJours(v.debut, calendrier(v).fin) : null);
export const nuitsTotal = (v) => v.etapes.reduce((s, e) => s + e.nuits, 0);
export function trajets(v) {
  const l = [], cal = calendrier(v), ajouter = (de, a, via, jour, id, sens) => { const km = distance([de.lon, de.lat], [a.lon, a.lat]), mode = via?.mode || modeConseille(km); l.push({ id, de, a, mode, choisi: !!via?.mode, km, duree: via?.duree || dureeTrajet(mode, km), exacte: !!via?.duree, via, jour, date: v.debut ? plusJours(v.debut, jour) : null, sens }); };
  v.etapes.forEach((e, i) => { const de = i ? v.etapes[i - 1] : v.depart; if (de) ajouter(de, e, e.via, cal.e[i].a - (e.via?.nuit ? 1 : 0), e.id, i ? 'entre' : 'aller'); });
  const der = v.etapes.at(-1); if (der && v.retour && v.depart) ajouter(der, v.depart, v.viaRetour, cal.e.at(-1).d, 'retour', 'retour');
  return l;
}
// Tous les jours du voyage. Le jour du départ d'une étape est aussi celui de l'arrivée dans la suivante.
export function jours(v) {
  if (!v.etapes.length) return []; const c = calendrier(v), t = trajets(v);
  return Array.from({ length: c.fin + 1 }, (_, i) => { const presentes = v.etapes.map((e, k) => (i >= c.e[k].a && i <= c.e[k].d ? { e, k, j: i - c.e[k].a } : null)).filter(Boolean), nuit = v.etapes.findIndex((e, k) => i >= c.e[k].a && i < c.e[k].d); return { i, date: v.debut ? plusJours(v.debut, i) : null, etapes: presentes, principale: presentes.find((p) => p.k === nuit) || presentes.at(-1) || null, nuit: nuit >= 0 ? v.etapes[nuit] : null, trajets: t.filter((x) => x.jour === i) }; });
}
export const phase = (v, auj = jourDe()) => { if (!v.debut || !v.etapes.length) return 'libre'; const f = finVoyage(v); return auj < v.debut ? 'avant' : auj > f ? 'apres' : 'pendant'; };
export const lieuxDuJour = (v, j) => j.etapes.flatMap((p) => v.lieux.filter((l) => l.etape === p.e.id && l.j === p.j && l.type !== 'hotel').map((l) => ({ l, p }))).sort((a, b) => a.p.k - b.p.k || (a.l.ordre ?? 0) - (b.l.ordre ?? 0)).map((x) => x.l);
export const hotelDe = (v, e) => v.lieux.find((l) => l.etape === e.id && l.type === 'hotel' && !l.option) || null;

/* ---- Ordre des visites : les heures fixées ne bougent pas, les autres se glissent là où le détour est le plus court ---- */
export function ordonner(points, depart, boucle = !!depart) {
  const d = (a, b) => (a && b && a.lat !== null && b.lat !== null ? angle([a.lon, a.lat], [b.lon, b.lat]) : 0), fixes = points.filter((p) => p.heure).sort((a, b) => a.heure.localeCompare(b.heure)), libres = points.filter((p) => !p.heure && p.lat !== null && p.lat !== undefined), sans = points.filter((p) => !p.heure && (p.lat === null || p.lat === undefined));
  let l = [...fixes]; const long = (r) => { let s = r.length ? d(depart, r[0]) : 0; for (let i = 1; i < r.length; i++) s += d(r[i - 1], r[i]); return s + (boucle && r.length ? d(r.at(-1), depart) : 0); };
  // Jusqu'à 9 lieux, toutes les routes possibles sont essayées : la réponse est la plus courte. Au-delà, on améliore pas à pas.
  if (fixes.length + libres.length <= 9) { let m = Infinity, garde = [...fixes, ...libres]; const pas = (r, f, li, s) => { if (s >= m - 1e-12) return; if (!li.length && f === fixes.length) { const t = s + (boucle && r.length ? d(r.at(-1), depart) : 0); if (t < m - 1e-12) { m = t; garde = r; } return; } const de = r.at(-1) || depart; if (f < fixes.length) pas([...r, fixes[f]], f + 1, li, s + d(de, fixes[f])); [...li].map((p) => [d(de, p), p]).sort((a, b) => a[0] - b[0]).forEach(([k, p]) => pas([...r, p], f, li.filter((x) => x !== p), s + k)); }; pas([], 0, libres, 0); l = garde; libres.length = 0; }
  while (libres.length) { let m = null; for (const p of libres) for (let i = l.length; i >= 0; i--) { const c = long([...l.slice(0, i), p, ...l.slice(i)]); if (!m || c < m.c - 1e-12) m = { c, p, i }; } l.splice(m.i, 0, m.p); libres.splice(libres.indexOf(m.p), 1); }
  for (let tour = 0, mieux = true; mieux && tour < 60; tour++) { mieux = false; const base = long(l); for (let i = 0; i < l.length && !mieux; i++) { if (!l[i].heure) for (let k = 0; k < l.length && !mieux; k++) { const r = [...l], [p] = r.splice(i, 1); r.splice(k, 0, p); if (long(r) < base - 1e-9) { l = r; mieux = true; } } for (let k = i + 1; k < l.length && !mieux; k++) if (!l.slice(i, k + 1).some((p) => p.heure)) { const r = [...l.slice(0, i), ...l.slice(i, k + 1).reverse(), ...l.slice(k + 1)]; if (long(r) < base - 1e-9) { l = r; mieux = true; } } } }
  return { l: [...l, ...sans], km: long(l) * RAYON, avant: long(points.filter((p) => p.lat !== null && p.lat !== undefined)) * RAYON };
}
// Répartit des visites sur des journées : on part du lieu le plus connu, puis on ajoute les plus proches.
export function repartir(lieux, nbJours, parJour = 3) { const reste = [...lieux], l = []; for (let j = 0; j < nbJours && reste.length; j++) { const g = [reste.shift()]; while (g.length < parJour && reste.length) { const m = reste.map((x) => Math.min(...g.map((y) => angle([x.lon, x.lat], [y.lon, y.lat])))), i = m.indexOf(Math.min(...m)); if (m[i] * RAYON > 25) break; g.push(...reste.splice(i, 1)); } l.push(g); } return l; }

/* ---- Budget ---- */
const bornes = (p) => (Array.isArray(p) ? p : [p, p]);
// Tout ce qui a un prix, ligne par ligne. conv(montant, devise) donne la monnaie du voyage, ou null si le taux manque.
export function budget(v, conv) {
  const lignes = [], cal = calendrier(v), n = v.personnes || 1, ajouter = (cat, nom, prix, devise, fois, detail, option, ref) => { if (prix === null || prix === undefined) return; const [a, b] = bornes(prix), m = [conv(a * fois, devise || v.devise), conv(b * fois, devise || v.devise)]; lignes.push({ cat, nom, min: m[0], max: m[1], brut: prix, devise: devise || v.devise, fois, detail, option: !!option, ref }); };
  for (const t of trajets(v)) ajouter('transport', `${t.de.nom} – ${t.a.nom}`, t.via?.prix, t.via?.devise, t.via?.par === 'total' ? 1 : n, t.via?.par === 'total' ? '' : `× ${n}`, false, { trajet: t.id });
  for (const l of v.lieux) { const e = v.etapes.find((x) => x.id === l.etape), nu = l.type === 'hotel' ? l.nuits || e?.nuits || 1 : 1, fois = l.par === 'nuit' ? nu : l.par === 'pers' ? n : 1; ajouter(TYPES[l.type].cat, l.nom, l.prix, l.devise, fois, l.par === 'nuit' ? `× ${nu} nuits` : l.par === 'pers' ? `× ${n}` : '', l.option, { lieu: l.id }); }
  if (v.quotidien?.montant) { const nb = cal.fin + 1; ajouter('restauration', 'Repas et petites dépenses', v.quotidien.montant, v.quotidien.devise, nb * n, `${nb} jours × ${n}`, false, { quotidien: 1 }); }
  for (const f of v.frais || []) ajouter(f.cat, f.nom, f.montant, f.devise, f.par === 'pers' ? n : 1, f.par === 'pers' ? `× ${n}` : '', false, { frais: f.id });
  const dep = v.depenses.map((d) => ({ ...d, vaut: conv(d.montant, d.devise) })), som = (l, k) => l.reduce((s, x) => s + (x[k] || 0), 0), pris = lignes.filter((l) => !l.option), cats = Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, { min: som(pris.filter((l) => l.cat === c), 'min'), max: som(pris.filter((l) => l.cat === c), 'max'), reel: som(dep.filter((d) => d.cat === c), 'vaut') }]));
  const min = som(pris, 'min'), max = som(pris, 'max'), reel = som(dep, 'vaut'), nbJ = v.etapes.length ? cal.fin + 1 : 0;
  return { lignes, depenses: dep, cats, min, max, reel, jours: nbJ, personnes: n, dispo: v.budget, reste: v.budget === null ? null : [v.budget - max, v.budget - min], manque: [...new Set([...lignes.filter((l) => l.min === null).map((l) => l.devise), ...dep.filter((d) => d.vaut === null).map((d) => d.devise)])] };
}

/* ---- Valise ---- */
export const BAGAGES = { papiers: { nom: 'Papiers et argent', coul: '#7b2d3b' }, vetements: { nom: 'Vêtements', coul: '#ff6a45' }, chaussures: { nom: 'Chaussures', coul: '#5b7680' }, toilette: { nom: 'Toilette et santé', coul: '#27a4a0' }, appareils: { nom: 'Appareils', coul: '#0c2a36' }, plage: { nom: 'Plage et plein air', coul: '#f2a900' }, autre: { nom: 'Autre', coul: '#8a4fd0' } };
// Liste de départ. Quantités : une tenue par jour, jamais plus de 7 (choix : ensuite on lave). chaud, froid et pluie viennent des relevés du climat.
export function valiseType(v, { chaud = true, froid = false, pluie = false, plage = false } = {}) {
  const n = Math.max(1, nuitsTotal(v)), t = Math.min(7, n + 1), mi = Math.max(1, Math.ceil(t / 2)), etranger = v.etapes.some((e) => e.pays && v.depart?.pays && e.pays !== v.depart.pays), gauche = v.etapes.length > 0;
  const l = [['Passeport ou carte d’identité', 'papiers', 1], ['Billets et réservations', 'papiers', 1], ['Carte bancaire et espèces', 'papiers', 1], etranger && ['Assurance voyage', 'papiers', 1], etranger && ['Copie des papiers', 'papiers', 1], ['T-shirts et hauts', 'vetements', t], ['Sous-vêtements', 'vetements', t], ['Chaussettes', 'vetements', chaud && !froid ? mi : t], chaud ? ['Shorts ou jupes', 'vetements', Math.min(4, mi)] : null, ['Pantalons', 'vetements', chaud ? 1 : Math.min(3, mi)], ['Pyjama', 'vetements', 1], ['Pull ou gilet', 'vetements', froid ? 2 : 1], froid && ['Manteau chaud', 'vetements', 1], froid && ['Bonnet et gants', 'vetements', 1], pluie && ['Veste de pluie', 'vetements', 1], ['Chaussures de marche', 'chaussures', 1], (chaud || plage) && ['Sandales', 'chaussures', 1], ['Trousse de toilette', 'toilette', 1], ['Médicaments personnels', 'toilette', 1], ['Petite pharmacie', 'toilette', 1], (chaud || plage) && ['Crème solaire', 'toilette', 1], chaud && ['Anti-moustiques', 'toilette', 1], ['Téléphone et chargeur', 'appareils', 1], ['Batterie externe', 'appareils', 1], etranger && ['Adaptateur de prise', 'appareils', 1], ['Écouteurs', 'appareils', 1], plage && ['Maillots de bain', 'plage', 2], plage && ['Serviette de plage', 'plage', 1], (chaud || plage) && ['Lunettes de soleil', 'plage', 1], chaud && ['Chapeau ou casquette', 'plage', 1], gauche && ['Gourde', 'autre', 1], ['Livre', 'autre', 1]];
  return l.filter(Boolean).map(([nom, cat, q]) => ({ id: cle(), nom, cat, n: q, ok: false }));
}
// Départ d'une liste de tâches. Les délais sont des repères choisis pour s'y prendre à temps, pas des obligations.
export const tachesType = (v) => { const etr = v.etapes.some((e) => e.pays && v.depart?.pays && e.pays !== v.depart.pays), q = (t, n) => ({ id: cle(), texte: t, avant: v.debut ? plusJours(v.debut, -n) : null, fait: false }); return [etr && q('Vérifier la date de fin du passeport', 120), etr && q('Regarder les formalités d’entrée sur France Diplomatie', 90), etr && q('Demander à un médecin les vaccins utiles', 60), q('Réserver les transports', 75), q('Réserver les hébergements', 60), etr && q('Prendre une assurance voyage', 30), etr && q('Prévenir la banque et regarder les frais à l’étranger', 14), q('Faire la valise', 2)].filter(Boolean).filter((x) => !x.avant || x.avant >= jourDe()); };

/* ---- Bilan de tous les voyages ---- */
export function bilan(voyages, paysCoches = []) {
  const faits = voyages.filter((v) => phase(v) === 'apres' || phase(v) === 'pendant'), pays = new Set(paysCoches); let km = 0, nuits = 0, jrs = 0, loin = null; const modes = {};
  for (const v of faits) { for (const e of v.etapes) if (e.pays) pays.add(e.pays); for (const t of trajets(v)) { km += t.km; modes[t.mode] = (modes[t.mode] || 0) + t.km; } nuits += nuitsTotal(v); jrs += calendrier(v).fin + 1; if (v.depart) for (const e of v.etapes) { const d = distance([v.depart.lon, v.depart.lat], [e.lon, e.lat]); if (!loin || d > loin.km) loin = { km: d, nom: e.nom }; } }
  return { voyages: faits.length, pays: [...pays], km, nuits, jours: jrs, loin, modes, etapes: faits.reduce((s, v) => s + v.etapes.length, 0) };
}

/* ---- Exports ---- */
export function csv(v, conv, nomPays) {
  const c = (x) => { let t = String(x ?? ''); if (/^[=+\-@\t]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = `'${t}`; return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }, p = (x) => (x === null || x === undefined ? '' : Array.isArray(x) ? `${x[0]}-${x[1]}` : String(x).replace('.', ',')), l = [['Date', 'Jour', 'Étape', 'Pays', 'Type', 'Nom', 'Heure', 'Prix', 'Monnaie', 'Prix par', 'Latitude', 'Longitude', 'Note']];
  for (const j of jours(v)) { for (const t of j.trajets) l.push([j.date || '', j.i + 1, t.a.nom, nomPays(t.a.pays), MODES[t.mode].nom, `${t.de.nom} – ${t.a.nom}`, t.via?.heure || '', p(t.via?.prix), t.via?.devise || v.devise, t.via?.par === 'total' ? 'total' : 'personne', '', '', `${Math.round(t.km)} km`]); for (const x of lieuxDuJour(v, j)) { const e = v.etapes.find((y) => y.id === x.etape); l.push([j.date || '', j.i + 1, e.nom, nomPays(e.pays), TYPES[x.type].nom, x.nom, x.heure || '', p(x.prix), x.devise || v.devise, { pers: 'personne', nuit: 'nuit', total: 'total' }[x.par], p(x.lat), p(x.lon), x.note]); } }
  for (const x of v.lieux.filter((y) => y.j === null || y.j === undefined || y.type === 'hotel')) { const e = v.etapes.find((y) => y.id === x.etape); l.push(['', '', e?.nom || '', nomPays(e?.pays), TYPES[x.type].nom, x.nom, x.heure || '', p(x.prix), x.devise || v.devise, { pers: 'personne', nuit: 'nuit', total: 'total' }[x.par], p(x.lat), p(x.lon), x.option ? `En option. ${x.note}` : x.note]); }
  l.push([]); l.push(['Dépenses']); l.push(['Date', 'Catégorie', 'Texte', 'Montant', 'Monnaie', `En ${v.devise}`]); for (const d of v.depenses) { const e = conv(d.montant, d.devise); l.push([d.date, CATEGORIES[d.cat].nom, d.texte, p(d.montant), d.devise, e === null ? '' : p(+e.toFixed(2))]); }
  return `\ufeff${l.map((r) => r.map(c).join(';')).join('\r\n')}\r\n`;
}
/* Agenda : étapes et transports en journées entières ou à l'heure dite, tâches avec un rappel */
export function agenda(v, { rappel = 9, nomPays = (x) => x } = {}) {
  const p2 = (n) => String(n).padStart(2, '0'), esc = (t) => String(t).replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n'), u = new Date(), st = `${u.getUTCFullYear()}${p2(u.getUTCMonth() + 1)}${p2(u.getUTCDate())}T${p2(u.getUTCHours())}${p2(u.getUTCMinutes())}00Z`, l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MonVoyage//FR', 'CALSCALE:GREGORIAN'], seq = Math.floor(u.getTime() / 6e4) % 1e6;
  const plie = (x) => { const b = []; let c = '', n = 0; for (const ch of x) { const o = new TextEncoder().encode(ch).length; if (n + o > 73) { b.push(c); c = ' '; n = 1; } c += ch; n += o; } b.push(c); return b.join('\r\n'); }, jj = (d) => d.replace(/-/g, '');
  const ev = (id, titre, texte, d1, d2, heure, avance, geo) => { l.push('BEGIN:VEVENT', `UID:${id}@monvoyage`, `DTSTAMP:${st}`, `SEQUENCE:${seq}`); if (heure) { const [h, m] = heure.split(':').map(Number); l.push(`DTSTART:${jj(d1)}T${p2(h)}${p2(m)}00`, `DTEND:${jj(h === 23 ? plusJours(d1, 1) : d1)}T${p2((h + 1) % 24)}${p2(m)}00`); } else l.push(`DTSTART;VALUE=DATE:${jj(d1)}`, `DTEND;VALUE=DATE:${jj(plusJours(d2 || d1, 1))}`, 'TRANSP:TRANSPARENT'); l.push(`SUMMARY:${esc(titre)}`); if (texte) l.push(`DESCRIPTION:${esc(texte)}`); if (geo) l.push(`GEO:${geo.lat.toFixed(5)};${geo.lon.toFixed(5)}`); if (avance) l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${avance}`, `DESCRIPTION:${esc(titre)}`, 'END:VALARM'); l.push('END:VEVENT'); };
  for (const t of v.taches) if (t.avant && !t.fait) ev(`t-${t.id}`, t.texte, `À faire pour ${nomVoyage(v, nomPays)}`, t.avant, null, `${p2(rappel)}:00`, '-PT0M');
  if (v.debut) { const c = calendrier(v); v.etapes.forEach((e, i) => ev(`e-${e.id}`, `${e.nom}${e.pays ? `, ${nomPays(e.pays)}` : ''}`, e.note, plusJours(v.debut, c.e[i].a), plusJours(v.debut, Math.max(c.e[i].a, c.e[i].d - 1)), null, null, e)); for (const t of trajets(v)) ev(`v-${v.id}-${t.id}`, `${MODES[t.mode].nom} : ${t.de.nom} – ${t.a.nom}`, t.via?.ref || '', t.date, null, t.via?.heure, t.via?.heure ? '-PT3H' : null); for (const j of jours(v)) for (const x of lieuxDuJour(v, j)) if (x.heure) ev(`l-${x.id}`, x.nom, x.note, j.date, null, x.heure, '-PT1H', x.lat !== null ? x : null); }
  return [...l, 'END:VCALENDAR'].map(plie).join('\r\n') + '\r\n';
}
export const memeLieu = (a, b, km = 3) => sansAccent(a.nom) === sansAccent(b.nom) && distance([a.lon, a.lat], [b.lon, b.lat]) < km;
export { ecart };
