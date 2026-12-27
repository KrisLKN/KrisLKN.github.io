// Tous les textes du projet, en français et en anglais. Les chiffres viennent toujours des données.
import { nombre } from '../commun/outils.js';

export const TEXTES = {
  fr: {
    titre: 'La spirale du climat', charge: 'L’escalier se construit…', spirale: 'Spirale', carte: 'Carte', date: 'Année', m_moyenne: 'Moyenne', m_chaud: '30 °C', m_gel: 'Gel', enFrance: 'En France',
    aide: (a) => `Une marche par année depuis ${a}. Plus elle est longue et rouge, plus l’année a été chaude. Le fil blanc marque la normale, la moyenne 1961-1990.`,
    constat: (ou, a, x) => `${ou}, ${a} est à ${x} °C de la normale.`, constat_chaud: (ou, a, x) => `${ou}, ${x} à 30 °C ou plus en ${a}.`, constat_gel: (ou, a, x) => `${ou}, ${x} de gel en ${a}.`,
    jours: (x, v) => `${x} ${v >= 2 ? 'jours' : 'jour'}`, moyenneDe: (a) => `température moyenne de ${a}`, ecartDe: (a) => `écart à la normale en ${a}`, rangSur: (n) => `année la plus chaude sur ${n}`, fil: 'Le fil blanc marque la normale, la moyenne de 1961 à 1990.', dixDernieres: 'sur les dix dernières années', dixPlusChaudes: 'début des dix années les plus chaudes',
    partielle: (a, j) => `${a} s’arrête au ${j} décembre.`, moisPlus: (m, x) => `Le mois le plus éloigné de sa normale : ${m}, ${x} °C.`, station: (n, h, v) => `Station de ${n}, ${nombre(h)} m d’altitude${v ? ', la plus proche' : ''}.`, francePleine: (n) => `Moyenne des ${n} stations sans année manquante depuis 1961.`,
    parAn: (p) => `par an de ${p.replace('-', ' à ')}`, record: (a) => `le maximum, en ${a}`, rien: (ou, a) => `${ou}, pas de mesure complète en ${a}.`, rienAide: 'Il faut les douze mois de l’année. Avance dans le temps.', pasDeMesure: 'pas de mesure',
    carte_moyenne: (a, n, k) => `En ${a}, ${n} départements sur ${k} dépassent la normale.`, carte_chaud: (a, x, y) => `En ${a}, de ${x} à ${y} jours à 30 °C ou plus selon la station.`, carte_gel: (a, x, y) => `En ${a}, de ${x} à ${y} jours de gel selon la station.`,
    carteLieu_moyenne: (ou, a, x) => `${ou}, ${a} est à ${x} de la normale.`, carteLieu_chaud: (ou, a, x) => `${ou}, ${x} à 30 °C ou plus en ${a}.`, carteLieu_gel: (ou, a, x) => `${ou}, ${x} de gel en ${a}.`,
    carteAide_moyenne: 'Chaque département monte avec son écart à la normale 1961-1990.', carteAide_chaud: 'Chaque département monte avec ses jours à 30 °C ou plus.', carteAide_gel: 'Chaque département monte avec ses jours de gel.', leMax: (d) => `le plus haut, ${d}`, leMin: (d) => `le plus bas, ${d}`, enMoyenne: 'en moyenne',
    mois: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  },
  en: {
    titre: 'The climate spiral', charge: 'Building the staircase…', spirale: 'Spiral', carte: 'Map', date: 'Year', m_moyenne: 'Average', m_chaud: '30 °C', m_gel: 'Frost', enFrance: 'In France',
    aide: (a) => `One step per year since ${a}. The longer and redder the step, the warmer the year. The white thread marks the normal, the 1961-1990 average.`,
    constat: (ou, a, x) => `${ou}, ${a} is ${x} °C from the normal.`, constat_chaud: (ou, a, x) => `${ou}, ${x} at 30 °C or more in ${a}.`, constat_gel: (ou, a, x) => `${ou}, ${x} with frost in ${a}.`,
    jours: (x, v) => `${x} ${v === 1 ? 'day' : 'days'}`, moyenneDe: (a) => `mean temperature of ${a}`, ecartDe: (a) => `gap to the normal in ${a}`, rangSur: (n) => `warmest year out of ${n}`, fil: 'The white thread marks the normal, the 1961-1990 average.', dixDernieres: 'over the last ten years', dixPlusChaudes: 'start of the ten warmest years',
    partielle: (a, j) => `${a} stops on ${j} December.`, moisPlus: (m, x) => `The month furthest from its normal: ${m}, ${x} °C.`, station: (n, h, v) => `${n} station, ${nombre(h)} m above sea level${v ? ', the nearest one' : ''}.`, francePleine: (n) => `Average of the ${n} stations with no missing year since 1961.`,
    parAn: (p) => `per year, ${p}`, record: (a) => `the maximum, in ${a}`, rien: (ou, a) => `${ou}, no complete record in ${a}.`, rienAide: 'All twelve months are needed. Move forward in time.', pasDeMesure: 'no record',
    carte_moyenne: (a, n, k) => `In ${a}, ${n} of ${k} departments are above the normal.`, carte_chaud: (a, x, y) => `In ${a}, from ${x} to ${y} days at 30 °C or more, depending on the station.`, carte_gel: (a, x, y) => `In ${a}, from ${x} to ${y} days with frost, depending on the station.`,
    carteLieu_moyenne: (ou, a, x) => `${ou}, ${a} is ${x} from the normal.`, carteLieu_chaud: (ou, a, x) => `${ou}, ${x} at 30 °C or more in ${a}.`, carteLieu_gel: (ou, a, x) => `${ou}, ${x} with frost in ${a}.`,
    carteAide_moyenne: 'Each department rises with its gap to the 1961-1990 normal.', carteAide_chaud: 'Each department rises with its days at 30 °C or more.', carteAide_gel: 'Each department rises with its days of frost.', leMax: (d) => `the highest, ${d}`, leMin: (d) => `the lowest, ${d}`, enMoyenne: 'on average',
    mois: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};
