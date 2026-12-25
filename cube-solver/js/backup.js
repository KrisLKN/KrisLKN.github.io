// Sauvegarde et restauration des données du site dans un fichier.
const NAMES = /^cube-(etat|temps)-(\d|pyraminx|skewb|megaminx)$|^cube-(progres|taille|methode|serie)$/;

export function backup() {
  const data = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (NAMES.test(k)) data[k] = JSON.parse(localStorage.getItem(k)); } } catch {}
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ site: 'solveur-de-cube', version: 1, data })], { type: 'application/json' }));
  a.download = 'solveur-de-cube-donnees.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function restore(text) {
  try {
    const file = JSON.parse(text);
    if (file.site !== 'solveur-de-cube' || typeof file.data !== 'object') return false;
    for (const [k, v] of Object.entries(file.data)) if (NAMES.test(k)) localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch { return false; }
}
