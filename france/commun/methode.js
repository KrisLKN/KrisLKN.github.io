// La page « Comment c'est fait », construite de la même façon pour les cinq projets.
const CODE = 'https://github.com/KrisLKN/KrisLKN.github.io/tree/main/france';
const lien = (url, texte) => `<a href="${url}" target="_blank" rel="noopener">${texte}</a>`;
const liste = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;

/** chiffres : [valeur, libellé] ; etapes : [titre, texte] ; sql : un extrait ; choix, limites : des phrases ; sources : [adresse, nom, licence]. */
export const page = (fr, { chiffres, etapes, sql, choix, limites, sources }) => `
  <p>${fr ? 'Un projet de Kris Lokoun, étudiant en BUT Science des Données à l’IUT de Lille.' : 'A project by Kris Lokoun, Data Science student at IUT de Lille.'}</p>
  <dl class="chiffres">${chiffres.map(([v, l]) => `<div><dd>${v}</dd><dt>${l}</dt></div>`).join('')}</dl>
  <h3>${fr ? 'Du fichier public au graphe' : 'From the public file to the chart'}</h3>
  <ol class="etapes">${etapes.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ol>
  <h3>${fr ? 'Une requête, pour voir' : 'One query, as a sample'}</h3>
  <pre tabindex="0"><code>${sql.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code></pre>
  <h3>${fr ? 'Mes choix' : 'My choices'}</h3>${liste(choix)}
  <h3>${fr ? 'Ce que les données ne disent pas' : 'What the data does not say'}</h3>${liste(limites)}
  <h3>${fr ? 'Sources et code' : 'Sources and code'}</h3>
  ${liste([...sources.map(([u, n, l]) => `${lien(u, n)} (${l}).`), `${lien('https://www.data.gouv.fr/datasets/contours-administratifs', fr ? 'Contours administratifs, IGN et Etalab' : 'Administrative boundaries, IGN and Etalab')} (${fr ? 'licence ouverte 2.0' : 'open licence 2.0'}).`, `${lien(CODE, fr ? 'Le code, les requêtes SQL et les contrôles' : 'The code, the SQL scripts and the checks')}, ${fr ? 'sur GitHub' : 'on GitHub'}.`])}`;
