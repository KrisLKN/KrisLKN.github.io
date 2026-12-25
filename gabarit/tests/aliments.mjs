import fs from 'node:fs';
import { codeValide, depuisOFF, trouver, totaux } from '../js/aliments.js';
export default function (ok) {
  ok('code-barres : vrais codes', ['3017620422003', '96385074', '036000291452'].every(codeValide));
  ok('code-barres : chiffre faux refusé', !codeValide('3017620422004') && !codeValide('301762042200') && !codeValide('abc') && !codeValide(''));
  const a = depuisOFF('1', { product_name: 'X', quantity: '33 cl', product_quantity: '330', serving_quantity: '250', nutriments: { 'energy-kcal_100g': 42, 'proteins_100g': 0, 'carbohydrates_100g': '10.6' } });
  ok('produit : boisson, portion, lipides inconnus', a.u === 'ml' && a.ug === 250 && a.tout === 330 && a.c === 10.6 && a.p === 0 && a.l === null && a.complet);
  ok('produit : kJ convertis', Math.round(depuisOFF('1', { nutriments: { energy_100g: 418.4 } }).k) === 100);
  ok('produit : sans calories ou aberrant', !depuisOFF('1', { product_name: 'Y' }).complet && !depuisOFF('1', { nutriments: { 'energy-kcal_100g': 2255 } }).complet && !depuisOFF('1', null).complet);
  const l = JSON.parse(fs.readFileSync(new URL('../data/aliments.json', import.meta.url))).map(([nom, ul, ug, k, p, c, g]) => ({ nom, ul, ug, k, p, c, l: g })), un = (t) => trouver(l, t)[0]?.nom;
  ok('recherche', un('riz') === 'Riz blanc cru' || un('riz') === 'Riz blanc cuit', un('riz'));
  ok('recherche : accents, pluriels, œ', un('oeuf dur') === 'Œuf dur' && un('BANANES') === 'Banane' && un('epinard cuit') === 'Épinards cuits' && !trouver(l, 'zzz').length);
  const faux = l.filter((x) => !(x.k >= 0 && x.k <= 900 && x.ug > 0 && x.p + x.c + x.l <= 105 && (/(Vin|Bière)/.test(x.nom) || Math.abs(4 * x.p + 4 * x.c + 9 * x.l - x.k) <= Math.max(25, x.k * 0.2))));
  ok(`base : ${l.length} aliments cohérents`, l.length > 150 && !faux.length, faux.map((x) => x.nom).join(', '));
  const t = totaux([{ k: 130, p: 2.7, c: 28.2, l: 0.3, u: 'g', q: 200 }, { k: 600, p: null, u: 'part', q: 0.5 }]);
  ok('totaux', t.k === 560 && Math.abs(t.p - 5.4) < 1e-9);
}
