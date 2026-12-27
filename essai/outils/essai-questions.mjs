// Pose les 218 questions du jeu d'essai à Wikidata et Wikipédia, et compare.  node outils/essai-questions.mjs [fr|en] [sortie.json]
import fs from 'fs';
import { repondre, faireAcces, plat } from '../site/js/repondre.js';
const lire = (t) => t.trim().split('\n').slice(1).map((l) => { const c = []; let s = '', q = false; for (const x of l.replace(/\r$/, '')) { if (x === '"') q = !q; else if (x === ',' && !q) { c.push(s); s = ''; } else s += x; } c.push(s); return c; });
const l = process.argv[2] || 'fr', questions = lire(fs.readFileSync(new URL('../questions/jeu-de-test.csv', import.meta.url), 'utf8')), acces = faireAcces(fetch, { essais: 4, headers: { 'User-Agent': 'projet-etudiant-fresque/1.1 (https://krislkn.github.io)' } }), sortie = []; let bon = 0, base = 0;
for (const c of questions) {
  const q = l === 'fr' ? c[3] : c[4]; let a; try { a = await repondre(q, l, acces, {}); } catch (e) { a = { erreur: e.message }; } await new Promise((f) => setTimeout(f, 250));
  const attendu = [c[5], ...c[6].split(/[;|]/)].map((x) => plat(x.trim())).filter(Boolean), dit = plat([a.valeur, a.detail, a.passage].filter(Boolean).join(' ')), ok = attendu.some((x) => dit.includes(x) || x.split(/[ ,]+/).filter((m) => m.length > 3).every((m) => dit.includes(m)) && x.length > 3);
  if (c[2] === 'base') { base++; if (ok) bon++; } sortie.push({ n: c[0], niveau: c[2], q, attendu: c[5], ok, relation: a.relation, sujet: a.sujet, valeur: a.valeur, detail: a.detail, passage: a.passage?.slice(0, 160), titre: a.titre, rien: a.rien, refus: a.refus, erreur: a.erreur });
}
console.log(l, `${bon} bonnes réponses sur ${base} questions de base`); if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(sortie, null, 1));
