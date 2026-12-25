// Photos gardées sur l'appareil (IndexedDB), réduites à 1 280 px.
import { photosBrutes, mettrePhoto, oterPhoto } from './coffre.js';
export const photos = async () => (await photosBrutes()).sort((a, b) => a.d.localeCompare(b.d) || a.id - b.id);
export const retirerPhoto = oterPhoto;
export async function ajouterPhoto(fichier, vue, d) {
  const url = URL.createObjectURL(fichier), img = new Image();
  try { img.src = url; await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  await mettrePhoto({ id: Date.now(), d, vue, blob });
}
