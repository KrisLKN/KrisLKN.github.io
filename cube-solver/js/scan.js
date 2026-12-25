// Écran de scan : caméra ou photo importée, une face à la fois.
import { COLORS } from './cube-state.js';
import { detect } from './detect.js';
import { sample, guess, classify, distance, toLab } from './colors.js';

const SIZE = 560, GRID = 0.76, SMALL = 120;
const STEADY = 3; // images identiques de suite avant la prise automatique (choix)
// face visée, couleur à garder en haut
const STEPS = [[2, 0], [1, 0], [5, 0], [4, 0], [0, 5], [3, 2]];
// Cubes sans centre fixe : les faces se suivent toujours dans le même ordre.
const TOUR = [
  ['Face avant', 'Choisis une face et garde ce sens : elle sera ta face avant.'],
  ['Face droite', 'Même haut : montre le côté droit du cube.'],
  ['Face arrière', 'Même haut : montre le dos du cube.'],
  ['Face gauche', 'Même haut : montre le côté gauche du cube.'],
  ['Dessus', 'Reviens à la face avant, puis bascule le cube vers toi pour montrer le dessus.'],
  ['Dessous', 'Reviens à la face avant, puis bascule le cube en arrière pour montrer le dessous.'],
];
const FEMININE = ['blanche', 'rouge', 'verte', 'jaune', 'orange', 'bleue'];
const LIGHT_TEXT = [1, 5];
const $ = (id) => document.getElementById(id);

export function createScanner({ onDone }) {
  const root = $('scan'), video = $('scan-video'), view = $('scan-canvas'), ctx = view.getContext('2d', { willReadFrequently: true });
  const dots = $('scan-dots'), strip = $('scan-strip'), file = $('scan-file');
  view.width = view.height = SIZE;
  const square = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c.getContext('2d', { willReadFrequently: true }); };
  const flat = square(SIZE), small = square(SMALL);
  let auto = true, pose = null, steady = 0, lastRead = '', rest = 0;
  let n = 3;
  const named = () => n % 2 === 1;
  const label = (i) => (named() ? `Face ${FEMININE[STEPS[i][0]]}` : TOUR[i][0]);
  function layout() {
    const cells = '<i></i>'.repeat(n * n);
    root.style.setProperty('--n', n);
    dots.innerHTML = cells;
    strip.innerHTML = STEPS.map((_, i) => `<button type="button" data-step="${i}" aria-label="${label(i)}">${cells}</button>`).join('');
  }

  let shots = [], step = 0, stream = null, timer = 0, photo = null, mirror = false, session = 0;

  const say = (text) => { $('scan-note').textContent = text; };

  function paint() {
    const [f, up] = STEPS[step];
    root.style.setProperty('--face', named() ? COLORS[f].hex : '#ffffff');
    root.style.setProperty('--up', named() ? COLORS[up].hex : '#101114');
    root.classList.toggle('on-deep', named() && LIGHT_TEXT.includes(f));
    $('scan-title').textContent = label(step);
    $('scan-help').textContent = named() ? `Centre ${COLORS[f].name} face à la caméra, centre ${COLORS[up].name} en haut.` : TOUR[step][1];
    $('scan-count').textContent = `${step + 1} sur 6`;
    [...strip.children].forEach((b, i) => {
      b.toggleAttribute('aria-current', i === step);
      [...b.children].forEach((c, k) => {
        c.style.background = shots[i] ? `rgb(${shots[i][k]})` : named() && k === (n * n - 1) / 2 ? COLORS[STEPS[i][0]].hex : '';
      });
    });
    const live = !!stream, ready = live || !!photo;
    $('scan-off').hidden = ready;
    video.hidden = !live || !!photo;
    view.hidden = !photo;
    dots.hidden = !ready;
    $('scan-auto').hidden = !live || !!photo;
    $('scan-auto').textContent = `Prise automatique : ${auto ? 'oui' : 'non'}`;
    place();
    $('scan-zoom-row').hidden = !photo;
    $('scan-shoot').hidden = !ready;
    $('scan-shoot').textContent = photo ? 'Valider cette face' : 'Prendre la photo';
    $('scan-import').textContent = photo ? 'Autre photo' : 'Importer une photo';
    $('scan-back').hidden = !(photo && live);
    $('scan-frame').classList.toggle('mirror', mirror && !photo);
  }
  // Pose la grille sur le cube trouvé, ou la remet au centre.
  function place() {
    const p = !photo && pose, k = 100 / GRID;
    dots.style.transform = (mirror && !photo ? 'scaleX(-1) ' : '') + (p ? `translate(${(p.cx - 0.5) * k}%, ${(p.cy - 0.5) * k}%) rotate(${p.angle}rad) scale(${p.size / GRID})` : '');
    dots.classList.toggle('found', !!p);
  }
  const look = (opts) => { small.drawImage(view, 0, 0, SMALL, SMALL); return detect(small.getImageData(0, 0, SMALL, SMALL).data, SMALL, n, { enough: n === 2 ? 0.82 : 0.74, ...opts }); };
  // Les couleurs lues, dans la grille posée sur le cube.
  function read() {
    if (photo || !pose) return sample(ctx, SIZE, GRID, n);
    flat.save();
    flat.translate(SIZE / 2, SIZE / 2);
    flat.scale(GRID / pose.size, GRID / pose.size);
    flat.rotate(-pose.angle);
    flat.translate(-pose.cx * SIZE, -pose.cy * SIZE);
    flat.drawImage(view, 0, 0);
    flat.restore();
    return sample(flat, SIZE, GRID, n);
  }

  function grabFrame() {
    if (photo) {
      const base = Math.max(SIZE / photo.w, SIZE / photo.h) * photo.zoom, w = photo.w * base, h = photo.h * base;
      const mx = Math.max(0, (w - SIZE) / 2 + SIZE * 0.25), my = Math.max(0, (h - SIZE) / 2 + SIZE * 0.25);
      photo.x = Math.max(-mx, Math.min(mx, photo.x));
      photo.y = Math.max(-my, Math.min(my, photo.y));
      ctx.fillStyle = '#222';
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.save();
      ctx.translate(SIZE / 2, SIZE / 2);
      ctx.rotate(-photo.angle);
      ctx.drawImage(photo.img, -w / 2 + photo.x, -h / 2 + photo.y, w, h);
      ctx.restore();
      return true;
    }
    const w = video.videoWidth, h = video.videoHeight, s = Math.min(w, h);
    if (!stream || !s) return false;
    ctx.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, 0, 0, SIZE, SIZE);
    return true;
  }
  function preview() {
    if (!grabFrame()) return;
    read().forEach((rgb, i) => { dots.children[i].style.background = COLORS[guess(rgb)].hex; });
  }
  // Une image de caméra : cherche le cube, puis prend la face quand elle ne bouge plus.
  function watch() {
    if (!grabFrame()) return;
    const t0 = performance.now();
    pose = auto ? look() : null;
    place();
    const colors = read(), text = colors.map(guess).join('');
    colors.forEach((rgb, i) => { dots.children[i].style.background = COLORS[guess(rgb)].hex; });
    if (pose && text === lastRead) steady++; else steady = 0;
    lastRead = text;
    if (pose && steady >= STEADY && performance.now() > rest && isNew(colors)) {
      // Centre reconnu : la photo va à la bonne face, quel que soit l'ordre.
      if (named()) { const k = STEPS.findIndex(([f], i) => f === guess(colors[(n * n - 1) / 2]) && !shots[i]); if (k >= 0) step = k; }
      steady = 0;
      rest = performance.now() + 1600;
      navigator.vibrate?.(60);
      const name = label(step);
      root.classList.add('taken');
      setTimeout(() => root.classList.remove('taken'), 350);
      shoot(colors);
      if (isOpen()) say(`${name} : prise. Montre la suivante.`);
    }
    return performance.now() - t0;
  }
  // Ne reprend pas la même face : autre centre, ou autre dessin si le cube n'a pas de centre fixe.
  function isNew(colors) {
    if (shots[step] && shots.filter(Boolean).length === 6) return false;
    const labs = colors.map(toLab), mid = (n * n - 1) / 2;
    if (named()) return shots.every((s) => !s || distance(toLab(s[mid]), labs[mid]) > 14);
    const before = shots[(step + 5) % 6];
    return !before || before.filter((c, i) => distance(toLab(c), labs[i]) > 16).length >= Math.max(1, Math.round(n * n * 0.25));
  }
  const isOpen = () => !root.hidden;
  function loop() {
    clearTimeout(timer);
    if (!isOpen()) return;
    let spent = 0;
    if (stream && !photo) spent = watch() || 0;
    timer = setTimeout(loop, Math.max(150, spent * 1.5));
  }

  async function startCamera() {
    const mine = session;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (mine !== session) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      const mode = s.getVideoTracks()[0].getSettings().facingMode;
      mirror = mode ? mode === 'user' : !matchMedia('(pointer: coarse)').matches;
      video.srcObject = s;
      await video.play().catch(() => {});
    } catch (e) {
      if (mine !== session) return;
      $('scan-off').textContent = e?.name === 'NotAllowedError'
        ? "La caméra n'est pas autorisée ici. Importe une photo de chaque face."
        : 'Aucune caméra disponible. Importe une photo de chaque face.';
    }
    paint();
  }

  function shoot(ready) {
    if (!ready && !grabFrame()) return say("L'image n'est pas encore prête. Réessaie dans un instant.");
    const colors = ready || read(), mid = (n * n - 1) / 2;
    const twin = named() ? shots.findIndex((s, i) => s && i !== step && distance(toLab(s[mid]), toLab(colors[mid])) < 9) : -1;
    shots[step] = colors;
    photo = null;
    say(twin >= 0 ? `Cette photo ressemble à la face ${FEMININE[STEPS[twin][0]]} déjà prise. Touche une vignette pour la refaire.` : '');
    const missing = STEPS.findIndex((_, i) => !shots[i]);
    if (missing < 0) {
      if (twin >= 0) return paint();
      return finish();
    }
    step = missing;
    paint();
  }
  function finish() {
    const result = classify(shots, STEPS.map(([f]) => f));
    close();
    onDone(result);
  }
  function close() {
    session++;
    clearTimeout(timer);
    pose = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    photo = null;
    video.srcObject = null;
    root.hidden = true;
  }

  $('scan-shoot').onclick = () => shoot();
  $('scan-auto').onclick = () => { auto = !auto; pose = null; steady = 0; paint(); };
  $('scan-close').onclick = close;
  $('scan-import').onclick = () => file.click();
  $('scan-back').onclick = () => { photo = null; paint(); };
  strip.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    step = +b.dataset.step; photo = null; say(''); paint();
  };
  file.onchange = () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    auto = false; // qui importe ses photos ne veut pas que la caméra en prenne aussi
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      // Réduit les grandes photos pour garder un cadrage fluide.
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      photo = { img: c, w: c.width, h: c.height, zoom: 1, x: 0, y: 0, angle: 0 };
      grabFrame();
      const found = look({ min: 0.28, max: 0.98 });
      if (found) {
        const k = GRID / found.size;
        photo.x = -(found.cx - 0.5) * SIZE * k;
        photo.y = -(found.cy - 0.5) * SIZE * k;
        photo.zoom = Math.max(0.6, Math.min(5, k));
        photo.angle = found.angle;
      }
      $('scan-zoom').value = photo.zoom;
      say(found ? 'Cube trouvé. Vérifie que chaque case tombe dans la grille, puis valide.' : 'Glisse et zoome pour placer les cases dans la grille.');
      paint(); preview();
    };
    img.onerror = () => { URL.revokeObjectURL(url); say("Cette image ne s'ouvre pas. Essaie en JPG ou PNG."); };
    img.src = url;
  };

  const zoomTo = (z) => {
    z = Math.max(0.6, Math.min(5, z));
    const k = z / photo.zoom;
    photo.zoom = z; photo.x *= k; photo.y *= k;
    $('scan-zoom').value = z;
    preview();
  };
  $('scan-zoom').oninput = (e) => photo && zoomTo(+e.target.value);
  const frame = $('scan-frame'), fingers = new Map();
  let gap = 0;
  frame.addEventListener('wheel', (e) => { if (photo) { e.preventDefault(); zoomTo(photo.zoom * Math.exp(-e.deltaY * 0.0015)); } }, { passive: false });
  frame.addEventListener('pointerdown', (e) => { if (photo) { frame.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; } });
  frame.addEventListener('pointermove', (e) => {
    const last = fingers.get(e.pointerId);
    if (!last || !photo) return;
    const scale = SIZE / frame.clientWidth / fingers.size;
    photo.x += (e.clientX - last[0]) * scale;
    photo.y += (e.clientY - last[1]) * scale;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (gap) zoomTo((photo.zoom * d) / gap);
      gap = d;
    }
    preview();
  });
  for (const t of ['pointerup', 'pointercancel']) frame.addEventListener(t, (e) => { fingers.delete(e.pointerId); gap = 0; });

  return {
    open(size) {
      n = size;
      layout();
      session++;
      shots = []; step = 0; photo = null;
      $('scan-off').textContent = 'Ouverture de la caméra…';
      say('');
      root.hidden = false;
      paint();
      $('scan-title').focus();
      steady = 0; auto = true; rest = performance.now() + 1200;
      loop();
      startCamera();
    },
    close,
    get isOpen() { return !root.hidden; },
  };
}
