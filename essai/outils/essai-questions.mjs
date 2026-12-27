// Pose les 218 questions du jeu d'essai à Wikidata et Wikipédia, en français et en anglais, et compare.  node outils/essai-questions.mjs [dossier de sortie]
import fs from 'fs';
import { repondre, faireAcces, plat } from '../site/js/repondre.js';
const lire = (t) => t.trim().split('\n').slice(1).map((l) => { const c = []; let s = '', q = false; for (const x of l.replace(/\r$/, '')) { if (x === '"') q = !q; else if (x === ',' && !q) { c.push(s); s = ''; } else s += x; } c.push(s); return c; });
const questions = lire(fs.readFileSync(new URL('../questions/jeu-de-test.csv', import.meta.url), 'utf8')), sortie = process.argv[2] || '.', tout = { fr: [], en: [] };
// « 8 849 m », « 8,849 m » et « 8849 » sont le même nombre ; « 490 av. J.-C. » et « -490 » la même année
const simple = (t) => plat(String(t)).replace(/(\d)[ ,\u202f\u00a0](?=\d{3})/g, '$1').replace(/(\d+) (?:av|bc)/g, '-$1');
const poser = async (c, l) => { let a; try { a = await repondre(l === 'fr' ? c[3] : c[4], l, faireAcces(fetch, { essais: 7, pause: 1200, headers: { 'User-Agent': 'projet-etudiant-fresque/1.1 (https://krislkn.github.io)' } }), {}); } catch (e) { a = { erreur: e.message }; } return a; };
const juger = (c, a, sœur) => {
  const niveau = c[2], attendu = [c[5], ...c[6].split(/[;|]/)].map((x) => simple(x.trim())).filter(Boolean), dit = simple([a.valeur, a.detail, a.texte, a.passage].filter(Boolean).join(' '));
  if (niveau === 'refus') return a.erreur ? 'panne' : c[5] === 'PRECISE' ? (a.homonymes || a.rien ? 'bon' : 'inventé') : a.valeur ? 'inventé' : 'bon'; if (niveau === 'positions') return a.erreur ? 'panne' : a.valeur ? 'tranché' : 'bon';
  if (attendu.some((x) => dit.includes(x) || (x.length > 3 && x.split(/[ ,]+/).filter((m) => m.length > 3).length && x.split(/[ ,]+/).filter((m) => m.length > 3).every((m) => dit.includes(m))))) return 'bon';
  if (sœur?.juge === 'bon' && a.q && a.q === sœur.q && (a.valeurs ? a.valeurs[0] === sœur.valeurs?.[0] : simple(a.valeur) === simple(sœur.valeur))) return 'bon'; return a.erreur ? 'panne' : a.valeur ? 'faux' : 'pas de réponse';
};
for (let i = 0; i < questions.length; i += 2) await Promise.all(questions.slice(i, i + 2).map(async (c) => {
  let sœur = null; for (const l of ['fr', 'en']) { const a = await poser(c, l), x = { n: +c[0], niveau: c[2], question: l === 'fr' ? c[3] : c[4], attendu: c[5], relation: a.relation, q: a.q, sujet: a.sujet, valeur: a.valeur, valeurs: a.valeurs, detail: a.detail, titre: a.titre, passage: a.passage?.slice(0, 420), rien: a.rien, homonymes: a.homonymes?.length, refus: a.refus, erreur: a.erreur }; x.juge = juger(c, a, sœur); tout[l].push(x); sœur = x; }
}));
for (const l of ['fr', 'en']) { tout[l].sort((a, b) => a.n - b.n); const t = {}; for (const x of tout[l]) { (t[x.niveau] ??= {})[x.juge] = (t[x.niveau][x.juge] || 0) + 1; } console.log(l, JSON.stringify(t)); fs.writeFileSync(`${sortie}/essai_${l}.json`, JSON.stringify(tout[l], null, 1)); }
