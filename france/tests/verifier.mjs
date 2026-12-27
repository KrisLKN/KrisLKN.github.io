// Relit les fichiers publiés et les compare aux chiffres donnés par les sources.
//   node tests/verifier.mjs
import fs from 'node:fs';
import path from 'node:path';
import { lireSuite, insecable } from '../commun/outils.js';

const racine = new URL('..', import.meta.url).pathname, lire = (f) => fs.readFileSync(path.join(racine, f), 'utf8'), json = (f) => JSON.parse(lire(f));
let bons = 0; const rates = []; const verifier = (nom, vu, attendu = true) => { if (Object.is(vu, attendu) || JSON.stringify(vu) === JSON.stringify(attendu)) { bons++; console.log('  ok ', nom); } else { rates.push(nom); console.log('  RATÉ', nom, '\n       vu', vu, 'attendu', attendu); } };
const somme = (l) => l.reduce((a, b) => a + b, 0), titre = (x) => console.log(`\n${x}`);

titre('Fond de carte');
const carte = json('commun/france.json'), codes = carte.departements.map((d) => d.code);
verifier('101 départements, sans doublon', [codes.length, new Set(codes).size], [101, 101]);
verifier('chaque département a un contour', carte.departements.every((d) => d.contours.length > 0 && d.contours.every((p) => p.length >= 6 && p.length % 2 === 0)));
verifier('chaque ville de la recherche est dans un département connu', carte.villes.every(([, c]) => codes.includes(c)));

titre('Prénoms (Insee)');
{ const infos = json('prenoms/donnees/infos.json'), n = infos.fin - infos.debut + 1, tout = new Map(); let total = 0;
  for (const l of lire('prenoms/donnees/prenoms.txt').trim().split('\n')) { const [nom, sexe, , , s] = l.split(';'), v = lireSuite(s, n); total += somme(v) * 5; tout.set(`${nom};${sexe}`, v); }
  verifier('autant de prénoms que dans la base', tout.size, infos.prenoms); verifier('autant de naissances que dans la base', total, infos.naissances);
  // Les cinq premières lignes du fichier de l'Insee, pour les garçons nés en 2025.
  verifier('les effectifs publiés pour 2025', ['Gabriel', 'Noah', 'Léo', 'Raphaël', 'Louis'].map((p) => tout.get(`${p};m`)[2025 - infos.debut] * 5), [4625, 3465, 3420, 3285, 3260]);
  verifier('la carte couvre les 101 départements', json('prenoms/donnees/carte.json').departements.length, 101); }

titre('Climat (Météo-France)');
{ const c = json('climat/donnees/climat.json'), d = Object.values(c.departements), i = (a) => a - c.debut, rang = c.france.map((v, k) => [v, c.debut + k]).sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]);
  verifier('96 départements de métropole', d.length, 96); verifier('aucune année manquante depuis 1961', d.every((f) => f.ecart.slice(i(1961)).every((v) => v !== null)));
  verifier('la moyenne 1961-1990 vaut zéro partout', d.every((f) => Math.abs(somme(f.ecart.slice(i(1961), i(1991))) / 30) < 1));
  verifier('le même podium que le bilan de Météo-France : 2026, 2022, 2023, 2020', rang, [2026, 2022, 2023, 2020]);
  verifier('douze mois par année et par département', Object.values(json('climat/donnees/mois.json')).every((x) => Object.values(x.mois).every((m) => m.length === 12 && m.every((v) => v !== null)))); }

titre('Âges (Insee)');
{ const F = {}; for (const l of lire('ages/donnees/france.txt').trim().split('\n')) { const [a, , s] = l.split(';'); F[a] = (F[a] || 0) + somme(lireSuite(s, 101)); }
  verifier('la population publiée en 1901, 1975 et 2026', [F[1901] > 38e6 && F[1901] < 39e6, F[1975], F[2026]], [true, 52600000, 66792845]);
  verifier('121 pyramides, aucune de 1915 à 1919', [Object.keys(F).length, [1915, 1916, 1917, 1918, 1919].some((a) => F[a])], [121, false]);
  let metropole = 0, ensemble = 0; for (const l of lire('ages/donnees/departements.txt').trim().split('\n')) { const [d, , a, s] = l.split(';'), n = 2026 - a + 1, x = somme(lireSuite(s, 20 * n).slice(-20)); ensemble += x; if (d.length === 2) metropole += x; }
  verifier('les 96 départements redonnent la métropole en 2026', metropole, 66792845); verifier('avec l’outre-mer, le total publié en 2026', ensemble, 69081996); }

titre('Voitures (SDES)');
{ const v = json('voitures/donnees/departements.json'), n = v.fin - v.debut + 1, f = lireSuite(v.lieux.france[0], 6 * n), annee = (s, a) => v.energies.map((_, k) => s[k * n + a - v.debut]);
  verifier('le parc publié au 1er janvier 2026', [somme(annee(f, 2026)), annee(f, 2026)[0]], [39947297, 1412828]);
  verifier('3,5 % de voitures électriques, comme dans la publication du ministère', Math.round((1000 * annee(f, 2026)[0]) / somme(annee(f, 2026))) / 10, 3.5);
  let communes = 0, total = 0, plus = 0; for (const c of codes) for (const l of lire(`voitures/donnees/communes/${c}.txt`).trim().split('\n')) { const [, , a, b] = l.split(';'), x = lireSuite(a, 6 * n), y = lireSuite(b, 6 * n); communes++; total += somme(annee(x, 2026)); for (let i = 0; i < x.length; i++) if (y[i] > x[i]) plus++; }
  verifier('autant de communes dans la recherche que dans les fichiers', lire('voitures/donnees/communes.txt').trim().split('\n').length, communes); verifier('jamais plus de voitures de particuliers que de voitures', plus, 0);
  verifier('les communes redonnent le parc, à un millième près', 1 - total / 39947297 < 0.001); }

titre('Chômage (Insee)');
{ const c = json('chomage/donnees/chomage.json'), z = c.zones, dernier = (k) => z[k].taux.at(-1) / 10, n = (c.fin[0] - c.debut) * 4 + c.fin[1];
  verifier('96 départements sans trou depuis 1982', Object.entries(z).filter(([k, s]) => k.length === 2 && s.debut === 1982 && s.taux.length === n).length, 96);
  verifier('les taux publiés au dernier trimestre : métropole, Nord, Guyane', [dernier('metropole'), dernier('59'), dernier('973')], [7.9, 10.5, 27.1]);
  verifier('le plus haut de la métropole depuis 1982', Math.max(...z.metropole.taux) / 10, 10.4); }

titre('Textes et pages');
for (const p of ['prenoms', 'climat', 'ages', 'voitures', 'chomage']) {
  const { TEXTES } = await import(`../${p}/textes.js`), a = Object.keys(TEXTES.fr).sort(), b = Object.keys(TEXTES.en).sort(); verifier(`${p} : chaque texte existe en français et en anglais`, a.filter((k) => !b.includes(k)).concat(b.filter((k) => !a.includes(k))), []);
  const page = lire(`${p}/index.html`); verifier(`${p} : tous les fichiers de la page existent`, [...page.matchAll(/(?:href|src)="([^":]+)"/g)].map((m) => m[1]).filter((f) => !fs.existsSync(path.join(racine, p, f))), []);
}
verifier('un nombre et son unité restent sur la même ligne', insecable('En 2026, 38 jours à 30 °C'), 'En 2026, 38\u00a0jours à 30\u00a0°C');

console.log(`\n${bons} vérifications réussies${rates.length ? `, ${rates.length} ratées : ${rates.join(' ; ')}` : '.'}`); process.exit(rates.length ? 1 : 0);
