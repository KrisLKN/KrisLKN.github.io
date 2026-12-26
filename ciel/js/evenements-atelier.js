// Le calendrier est calculé ici, à côté du ciel, pour ne pas le ralentir.
import { tout } from './evenements.js';
onmessage = ({ data: { id, lieu, debut, fin } }) => { try { postMessage({ id, r: tout(lieu, debut, fin) }); } catch (e) { postMessage({ id, erreur: String(e?.stack || e) }); } };
