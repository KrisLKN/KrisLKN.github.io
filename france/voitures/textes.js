// Tous les textes du projet, en français et en anglais. Les chiffres viennent toujours des données.
export const TEXTES = {
  fr: {
    titre: 'La vague électrique', charge: 'Les voitures se garent…', parking: 'Parking', carte: (...a) => (a.length ? `En ${a[0]}, de ${a[1]} à ${a[2]} ${a[3]} selon le département.` : 'Carte'), date: 'Année', chercher: 'Ta commune ou ton département', toutes: 'Toutes', particuliers: 'Particuliers',
    unDepartement: (c) => `département ${c}`, inconnu: 'Aucune commune ni aucun département ne commence comme ça.',
    aide: 'Cent voitures pour voir ce qui roule en France, de 2011 à 2026. Une voiture garée vaut un pour cent du parc.', astuce: 'Touche une couleur pour la suivre.', desParticuliers: 'de particuliers', brut: (a, b, q) => `${a} sur ${b} voitures${q ? ` ${q}` : ''}.`, pros: (x) => `Ici, ${x} des voitures sont au nom d’une entreprise. Choisis « Particuliers » pour les retirer.`,
    constat: (ou, n, nom, a) => `${ou}, ${n ? `${n} ${n > 1 ? 'voitures' : 'voiture'} sur 100` : 'aucune voiture sur 100'} ${nom} en ${a}.`,
    enFrance: 'En France', n_electrique: (n) => (n > 1 ? 'sont électriques' : n ? 'est électrique' : 'n’est électrique'), n_rechargeable: (n) => (n > 1 ? 'sont hybrides rechargeables' : n ? 'est hybride rechargeable' : 'n’est hybride rechargeable'), n_hybride: (n) => (n > 1 ? 'sont hybrides' : n ? 'est hybride' : 'n’est hybride'), n_essence: (n) => (n > 1 ? 'roulent à l’essence' : n ? 'roule à l’essence' : 'ne roule à l’essence'), n_diesel: (n) => (n > 1 ? 'roulent au diesel' : n ? 'roule au diesel' : 'ne roule au diesel'), n_autre: (n) => (n > 1 ? 'roulent au gaz ou autrement' : n ? 'roule au gaz ou autrement' : 'ne roule au gaz ou autrement'),
    e_electrique: 'électrique', e_rechargeable: 'rechargeable', e_hybride: 'hybride', e_essence: 'essence', e_diesel: 'diesel', e_autre: 'autre', de_electrique: 'de voitures électriques', de_rechargeable: 'd’hybrides rechargeables', de_hybride: 'd’hybrides', de_essence: 'de voitures essence', de_diesel: 'de voitures diesel', de_autre: 'd’autres énergies',
    carteLieu: (ou, x, q, a) => `${ou}, ${x} ${q} en ${a}.`, carteAide: (h, b) => `Le plus haut : ${h}. Le plus bas : ${b}. Touche une énergie pour changer la carte.`,
  },
  en: {
    titre: 'The electric wave', charge: 'Parking the cars…', parking: 'Car park', carte: (...a) => (a.length ? `In ${a[0]}, ${a[1]} to ${a[2]} ${a[3]} depending on the department.` : 'Map'), date: 'Year', chercher: 'Your town or department', toutes: 'All', particuliers: 'Private',
    unDepartement: (c) => `department ${c}`, inconnu: 'No town or department starts like this.',
    aide: 'One hundred cars to see what France drives, from 2011 to 2026. One parked car is worth one per cent of all cars.', astuce: 'Touch a colour to follow it.', desParticuliers: 'privately owned', brut: (a, b, q) => `${a} of ${b}${q ? ` ${q}` : ''} cars.`, pros: (x) => `Here, ${x} of the cars are registered to a company. Pick “Private” to leave them out.`,
    constat: (ou, n, nom, a) => `${ou}, ${n || 'no'} ${n === 1 ? 'car' : n ? 'cars' : 'car'} in 100 ${nom} in ${a}.`,
    enFrance: 'In France', n_electrique: (n) => (n > 1 ? 'are electric' : 'is electric'), n_rechargeable: (n) => (n > 1 ? 'are plug-in hybrids' : 'is a plug-in hybrid'), n_hybride: (n) => (n > 1 ? 'are hybrids' : 'is a hybrid'), n_essence: (n) => (n > 1 ? 'run on petrol' : 'runs on petrol'), n_diesel: (n) => (n > 1 ? 'run on diesel' : 'runs on diesel'), n_autre: (n) => (n > 1 ? 'run on gas or something else' : 'runs on gas or something else'),
    e_electrique: 'electric', e_rechargeable: 'plug-in', e_hybride: 'hybrid', e_essence: 'petrol', e_diesel: 'diesel', e_autre: 'other', de_electrique: 'electric cars', de_rechargeable: 'plug-in hybrids', de_hybride: 'hybrids', de_essence: 'petrol cars', de_diesel: 'diesel cars', de_autre: 'other fuels',
    carteLieu: (ou, x, q, a) => `${ou}, ${x} ${q} in ${a}.`, carteAide: (h, b) => `Highest: ${h}. Lowest: ${b}. Touch a fuel to change the map.`,
  },
};
