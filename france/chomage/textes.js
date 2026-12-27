// Tous les textes du projet, en français et en anglais. Les chiffres viennent toujours des données.
export const TEXTES = {
  fr: {
    titre: 'Le relief du chômage', charge: 'Le massif sort de terre…', relief: 'Relief', carte: (...a) => (a.length ? `${a[0]}, de ${a[1]} à ${a[2]} de chômage selon le département.` : 'Carte'), date: 'Trimestre',
    trimestre: (q, a) => `Au ${q === 1 ? '1er' : `${q}e`} trimestre ${a}`, court: (q, a) => `T${q} ${a}`,
    aide: (a, b) => `De ${a} à ${b}, une ligne par département. L’altitude, c’est le taux de chômage.`,
    reliefAide: 'Une ligne par département, du moins au plus touché. Devant, le profil de la France.', reliefLieu: 'Devant, son profil. La ligne rouge montre sa place dans le massif. Touche une montagne pour en changer.',
    constat: (q, x) => `${q}, le chômage est à ${x} en métropole.`, constatLieu: (ou, x, q) => `${ou}, ${x} ${q[0].toLowerCase()}${q.slice(1)}.`,
    sommet: (q) => `au plus haut, ${q.replace('Au ', '')}`, creux: (q) => `au plus bas, ${q.replace('Au ', '')}`, rang: (n) => `sur ${n}, du plus bas au plus haut`, leMax: (d) => `le plus haut, ${d}`, leMin: (d) => `le plus bas, ${d}`, enMetropole: 'en métropole',
    carteAide: 'Plus le département monte, plus son taux de chômage est élevé.', pasEncore: 'pas encore suivi', pasDeMesure: (ou, q) => `${ou}, pas de mesure ${q[0].toLowerCase()}${q.slice(1)}.`, depuis: (a) => `L’Insee publie ce taux depuis ${a}. Avance dans le temps.`,
  },
  en: {
    titre: 'The unemployment range', charge: 'Raising the mountains…', relief: 'Mountains', carte: (...a) => (a.length ? `${a[0]}, unemployment runs from ${a[1]} to ${a[2]} depending on the department.` : 'Map'), date: 'Quarter',
    trimestre: (q, a) => `In Q${q} ${a}`, court: (q, a) => `Q${q} ${a}`,
    aide: (a, b) => `From ${a} to ${b}, one line per department. The altitude is the unemployment rate.`,
    reliefAide: 'One line per department, from least to most affected. In front, the profile of France.', reliefLieu: 'In front, its profile. The red line shows its place in the range. Touch a mountain to change.',
    constat: (q, x) => `${q}, unemployment is at ${x} in mainland France.`, constatLieu: (ou, x, q) => `${ou}, ${x} ${q[0].toLowerCase()}${q.slice(1)}.`,
    sommet: (q) => `highest, ${q.replace('In ', '')}`, creux: (q) => `lowest, ${q.replace('In ', '')}`, rang: (n) => `of ${n}, from lowest to highest`, leMax: (d) => `the highest, ${d}`, leMin: (d) => `the lowest, ${d}`, enMetropole: 'mainland France',
    carteAide: 'The higher the department, the higher its unemployment rate.', pasEncore: 'not tracked yet', pasDeMesure: (ou, q) => `${ou}, no figure ${q[0].toLowerCase()}${q.slice(1)}.`, depuis: (a) => `Insee has published this rate since ${a}. Move forward in time.`,
  },
};
