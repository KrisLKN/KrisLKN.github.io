import { defautCode, lireSecours, lireSauvegarde } from '../js/coffre.js';
export default function (ok) {
  ok('code : trop simple refusé', ['12345', '123456', '000000', '654321', 'azerty', 'Kris2026'].every((c) => defautCode(c, 'Kris')) && !defautCode('lune-58-tigre', 'Kris') && !defautCode('583920', 'Kris'));
  ok('code de secours : lettres confondues acceptées', lireSecours('ab cde-0Oil1-xyz12-34567') === 'ABCDE00111XYZ1234567');
  ok('sauvegarde : seul un fichier Gabarit est lu', lireSauvegarde('{"site":"gabarit","donnees":{"journal":[]}}') && !lireSauvegarde('{"site":"autre","donnees":{}}') && !lireSauvegarde('pas du json'));
}
