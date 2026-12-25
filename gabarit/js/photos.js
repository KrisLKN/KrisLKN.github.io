// Photos gardées sur l'appareil (IndexedDB), réduites à 1 280 px.
const base = () => new Promise((ok, ko) => { const r = indexedDB.open('gabarit', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const faire = async (mode, f) => { const b = await base(); try { return await new Promise((ok, ko) => { const t = b.transaction('photos', mode), r = f(t.objectStore('photos')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error); }); } finally { b.close(); } };
export const photos = async () => (await faire('readonly', (s) => s.getAll())).sort((a, b) => a.d.localeCompare(b.d) || a.id - b.id);
export const retirerPhoto = (id) => faire('readwrite', (s) => s.delete(id));
export async function ajouterPhoto(fichier, vue, d) {
  const url = URL.createObjectURL(fichier), img = new Image();
  try { img.src = url; await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
  await faire('readwrite', (s) => s.put({ id: Date.now(), d, vue, blob }));
}
