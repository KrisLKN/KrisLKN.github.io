// Bilan du mois en image et en vidéo 3D.
import { nombre, signe } from './dom.js';
import { champ } from './donnees.js';
import { PAR_ID } from './exercices.js';
import { dureeTexte } from './calculs.js';

const W = 1080, H = 1350, F = (t, p = 750, l = 114) => `${p} ${t}px Archivo, sans-serif`;
// Rend la scène 3D dans une image à part, sous l'angle voulu.
function corps3d(scene, az, w, h) {
  const r = scene.rendu, el = scene.canvas.parentElement, av = { ...scene.vue, cible: scene.vue.cible.clone() }, z = scene.zoom, pr = r.getPixelRatio(), st = scene.corps.stature || 1.73;
  r.setPixelRatio(1); r.setSize(w, h, false);
  scene.cam.aspect = w / h; scene.cam.updateProjectionMatrix();
  scene.zoom = 1; scene.vue.az = az; scene.vue.el = 4; scene.vue.d = 2.3 * st + 0.1; scene.vue.cible.set(0, st * 0.5, 0);
  scene.image();
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(scene.canvas, 0, 0, w, h);
  r.setPixelRatio(pr); Object.assign(scene.vue, av); scene.zoom = z;
  return { c, fin: () => { r.setSize(el.clientWidth, el.clientHeight, false); scene.cam.aspect = el.clientWidth / el.clientHeight; scene.cam.updateProjectionMatrix(); scene.image(); } };
}
function fond(g, b, titre, vue, dos) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffd21f'; g.fillRect(0, 0, W, 190);
  g.fillStyle = '#14151a';
  for (let i = 0; i <= 108; i++) g.fillRect(i * 10, 190 - (i % 10 ? (i % 5 ? 14 : 24) : 38), i % 10 ? 2 : 4, 40);
  g.fillStyle = '#ffd21f'; g.fillRect(0, 191, W, 40); g.fillStyle = '#fff'; g.fillRect(0, 191, W, 40);
  g.fillStyle = '#14151a'; g.textBaseline = 'alphabetic'; g.font = F(76); g.fillText(titre, 56, 112, W - 112);
  if (dos) { g.drawImage(vue, 30, 215, 480, 720); g.drawImage(dos, 300, 215, 480, 720); } else g.drawImage(vue, 90, 215, 480, 720);
  const x = 740, l = [['Séances', b.seances], ['Temps', b.duree ? dureeTexte(b.duree) : '–'], ['Séries', b.series], ...(b.volume ? [['Soulevé', `${nombre(b.volume, 0)} kg`]] : [])];
  l.forEach(([t, v], i) => { const y = 330 + i * 150; g.fillStyle = '#5a5d66'; g.font = F(30, 500); g.fillText(t, x, y); g.fillStyle = '#14151a'; g.font = F(66); g.fillText(v, x, y + 66, W - x - 40); });
  let y = 1010;
  g.fillStyle = '#14151a'; g.fillRect(56, y - 44, W - 112, 4);
  const lignes = [...b.records.slice(0, 3).map((r) => [`Record : ${PAR_ID[r.ex].nom}`, r.apres.kg ? `${nombre(r.apres.kg)} kg × ${r.apres.reps}` : nombre(r.apres.v)]), ...Object.entries(b.ecarts).slice(0, 5 - Math.min(3, b.records.length)).map(([k, v]) => [champ(k).nom, `${signe(v)} ${champ(k).unite}`])];
  for (const [t, v] of lignes) { y += 58; g.textAlign = 'right'; g.font = F(36); g.fillText(v, W - 56, y); const lv = g.measureText(v).width; g.textAlign = 'left'; g.font = F(34, 500); g.fillText(t, 56, y, W - 150 - lv); }
}
export async function imageBilan(ctx, b, titre) {
  await document.fonts.load(F(76));
  const a = corps3d(ctx.scene, 18, 720, 1080), d = corps3d(ctx.scene, 198, 720, 1080), c = document.createElement('canvas');
  d.fin();
  c.width = W; c.height = H;
  fond(c.getContext('2d'), b, titre, a.c, d.c);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
export async function videoBilan(ctx, b, titre, avance) {
  await document.fonts.load(F(76));
  const config = { codec: 'avc1.420028', width: W, height: H, bitrate: 6e6, framerate: 30 };
  if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error('codec');
  const { Muxer, ArrayBufferTarget } = await import('../vendor/mp4-muxer.js'), target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: 'avc', width: W, height: H }, fastStart: 'in-memory' });
  let ko = null;
  const enc = new VideoEncoder({ output: (x, m) => mux.addVideoChunk(x, m), error: (e) => { ko = e; } }), c = document.createElement('canvas'), g = c.getContext('2d'), N = 210;
  enc.configure(config); c.width = W; c.height = H;
  let fin;
  for (let i = 0; i < N && !ko; i++) {
    const v = corps3d(ctx.scene, 18 + (360 * i) / N, 720, 1080); fin = v.fin;
    fond(g, b, titre, v.c);
    const f = new VideoFrame(c, { timestamp: (i * 1e6) / 30, duration: 33333 }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
    while (enc.encodeQueueSize > 4 && !ko) await new Promise((r) => setTimeout(r, 4));
    if (i % 5 === 0) { avance(i / N); await new Promise((r) => setTimeout(r)); }
  }
  fin?.();
  if (ko) throw ko;
  await enc.flush(); mux.finalize(); enc.close();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
// Partage si l'appareil le propose, sinon téléchargement.
export async function offrir(blob, nom) {
  const f = new File([blob], nom, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
