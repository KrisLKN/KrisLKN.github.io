// node tests/verifier.mjs : cohérence de la base, des séances et des calculs.
import { EXERCICES, PAR_ID, MATERIEL } from '../js/exercices.js';
import { MOUVEMENTS } from '../js/mouvements.js';
import { MUSCLES, NOMS } from '../js/muscles.js';
let ko = 0;
const test = (nom, ok, plus = '') => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', nom, plus); };
test('identifiants uniques', new Set(EXERCICES.map((e) => e.id)).size === EXERCICES.length, `${EXERCICES.length} exercices`);
test('mouvement 3D pour chacun', EXERCICES.every((e) => MOUVEMENTS[e.mvt]));
test('tous les mouvements servent', Object.keys(MOUVEMENTS).every((m) => EXERCICES.some((e) => e.mvt === m)), Object.keys(MOUVEMENTS).filter((m) => !EXERCICES.some((e) => e.mvt === m)).join());
test('muscles connus', EXERCICES.every((e) => e.p.length && [...e.p, ...e.s].every((m) => MUSCLES[m]) && !e.p.some((m) => e.s.includes(m))));
test('matériel connu', EXERCICES.every((e) => e.mat.every((m) => MATERIEL[m])));
test('fiche complète', EXERCICES.every((e) => e.pose.length && e.fait.length && e.air && e.non.length));
test('variantes existantes', EXERCICES.every((e) => (e.var || []).every((v) => PAR_ID[v] && v !== e.id)), EXERCICES.flatMap((e) => (e.var || []).filter((v) => !PAR_ID[v])).join());
test('au moins un exercice par muscle ciblé', NOMS.every((m) => EXERCICES.some((e) => e.p.includes(m))), NOMS.filter((m) => !EXERCICES.some((e) => e.p.includes(m))).join());
export { test, ko };
if (process.argv[1].endsWith('verifier.mjs')) { for (const f of ['./calculs.mjs', './compteur.mjs', './moteur.mjs', './aliments.mjs', './coffre.mjs']) (await import(f)).default(test); process.exit(ko ? 1 : 0); }
