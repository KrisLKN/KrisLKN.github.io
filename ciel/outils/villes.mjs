// Réduit la liste de villes de MonVoyage aux lieux d'au moins 4 000 habitants. Usage : node outils/villes.mjs <monvoyage/data/villes.txt>
import fs from 'node:fs';
const l = fs.readFileSync(process.argv[2], 'utf8').split('\n'), o = [l[0]]; let bloc = null, n = 0;
for (const s of l.slice(1)) { if (!s) continue; if (s[0] === '#') { bloc = s; continue; } if (parseInt(s.slice(-2), 36) / 100 < 3.6) continue; if (bloc) { o.push(bloc); bloc = null; } o.push(s); n++; }
fs.writeFileSync(new URL('../data/villes.txt', import.meta.url), o.join('\n')); console.log(n, 'lieux', fs.statSync(new URL('../data/villes.txt', import.meta.url)).size);
