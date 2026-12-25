// Lecteur : joue une suite d'étapes comme une vidéo (lecture, chapitres, barre, vitesse, export).
import { COLORS, run, sizeOf, inverse, describe, from3, isSolved } from './cube-state.js';

const $ = (id) => document.getElementById(id);
const SPEEDS = [['Lent', 1000, 650], ['Normal', 520, 330], ['Rapide', 240, 60]];

export function createPlayer(cube, { onState, onClose, onNext }) {
  let start, steps = [], moves = [], n = 3, at = 0, playing = false, speed = 1, recording = null, token = 0, options = {};

  const chapter = () => { let k = 0; while (k < steps.length - 1 && at >= steps[k + 1].from) k++; return k; };
  const stateAt = (i) => run(start, moves.slice(0, i));
  let shown = -1;

  function chips(k) {
    if (shown === k) return;
    shown = k;
    $('play-list').replaceChildren(...steps[k].moves.map((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = m.text;
      b.setAttribute('aria-label', `${m.text}, ${describe(m)}`);
      b.onclick = () => jump(steps[k].from + i);
      return b;
    }));
    $('play-list').scrollLeft = 0;
  }
  function refresh() {
    const done = at === moves.length, k = chapter(), step = steps[k];
    chips(k);
    $('play-chapter').value = k;
    $('play-count').textContent = `${at} / ${moves.length}`;
    $('play-code').textContent = done ? 'Fin' : moves[at].text;
    $('play-text').textContent = done ? (options.done || 'Cube résolu') : describe(moves[at]);
    $('play-note').textContent = step.note;
    $('play-bar').max = moves.length;
    $('play-bar').value = at;
    $('play-prev').disabled = at === 0;
    $('play-next').disabled = done;
    $('play-toggle').textContent = playing ? 'Pause' : done ? 'Rejouer' : 'Lecture';
    $('play-after').hidden = !(done && onNext && options.next);
    const s = cube.state;
    $('play-hold').textContent = options.hold && !at
      ? n % 2 ? `Tiens ton cube centre ${COLORS[s[from3(n, 22)]].name} devant et centre ${COLORS[s[from3(n, 4)]].name} dessus.` : 'Tiens ton cube dans le même sens que celui affiché.'
      : '';
    const list = $('play-list'), i = at - step.from;
    [...list.children].forEach((b, j) => { b.className = j < i ? 'done' : ''; b.toggleAttribute('aria-current', j === i); });
    const now = list.children[Math.min(i, step.moves.length - 1)];
    if (now) list.scrollTo({ left: now.offsetLeft - list.clientWidth / 2 + now.offsetWidth / 2, behavior: 'smooth' });
    if (!cube.busy) cube.hint(done ? null : moves[at]);
  }
  async function advance(dir) {
    if (cube.busy || (dir > 0 ? at >= moves.length : at <= 0)) return;
    const mine = token;
    await cube.turn(dir > 0 ? moves[at] : inverse(moves[at - 1], n), SPEEDS[speed][1]);
    if (mine !== token) return;
    at += dir;
    onState?.(cube.state);
    if (at === moves.length) playing = false;
    refresh();
    if (at === moves.length && !recording && isSolved(cube.state)) cube.recenter(Math.PI * 2);
  }
  function jump(i) {
    if (cube.busy || recording) return;
    playing = false;
    at = i;
    cube.setState(stateAt(i));
    onState?.(cube.state);
    refresh();
  }
  async function play() {
    if (playing) { playing = false; return refresh(); }
    if (cube.busy) return;
    if (at === moves.length) jump(0);
    playing = true;
    refresh();
    const mine = token;
    while (playing && mine === token && at < moves.length) {
      await new Promise((r) => setTimeout(r, SPEEDS[speed][2]));
      if (playing && mine === token) await advance(1);
    }
  }
  function close() {
    token++;
    playing = false;
    recording?.cancel();
    cube.hint(null);
    onClose();
  }

  /* Export vidéo : le cube et le texte sont redessinés sur une image, enregistrée en direct. */
  const type = typeof MediaRecorder === 'undefined' ? null : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const canRecord = !!type && 'captureStream' in HTMLCanvasElement.prototype && !window.claude;
  function wrap(g, text, x, y, width, line) {
    let row = '';
    for (const w of text.split(' ')) {
      if (row && g.measureText(row + ' ' + w).width > width) { g.fillText(row, x, y); y += line; row = w; } else row = row ? row + ' ' + w : w;
    }
    g.fillText(row, x, y);
  }
  async function record() {
    if (recording) return recording.cancel();
    if (cube.busy) return;
    jump(0);
    await cube.recenter();
    const W = 720, H = 1080, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H;
    let active = true;
    const paint = () => {
      const src = cube.canvas, k = Math.min(W / src.width, 760 / src.height), step = steps[chapter()], done = at === moves.length;
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.drawImage(src, (W - src.width * k) / 2, 90 + (760 - src.height * k) / 2, src.width * k, src.height * k);
      g.fillStyle = '#101114';
      g.font = '650 38px Onest, sans-serif'; g.fillText(done ? options.done || 'Cube résolu' : step.title, 44, 76, W - 88);
      g.font = '650 84px Onest, sans-serif'; g.fillText(done ? 'Fin' : moves[at].text, 44, 940);
      g.fillStyle = '#565a63'; g.font = '400 30px Onest, sans-serif';
      wrap(g, done ? `${moves.length} mouvements` : describe(moves[at]), 210, 912, W - 254, 38);
      g.fillStyle = '#d9dbe0'; g.fillRect(44, 1020, W - 88, 8);
      g.fillStyle = '#101114'; g.fillRect(44, 1020, ((W - 88) * at) / moves.length, 8);
    };
    const loop = () => { if (active) { cube.draw(); requestAnimationFrame(loop); } };
    cube.onFrame = paint;
    paint();
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 5e6 }), parts = [];
    rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
    let cancelled = false;
    recording = { cancel() { cancelled = true; playing = false; } };
    rec.start(500);
    loop();
    const mine = token;
    playing = true;
    while (at < moves.length && !cancelled && mine === token) {
      $('play-export').textContent = `Arrêter (${Math.round((100 * at) / moves.length)} %)`;
      await new Promise((r) => setTimeout(r, SPEEDS[speed][2]));
      if (cancelled || mine !== token) break;
      await advance(1);
    }
    if (!cancelled) await new Promise((r) => setTimeout(r, 1300));
    active = false;
    cube.onFrame = null;
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    recording = null;
    $('play-export').textContent = 'Enregistrer la vidéo';
    if (cancelled || mine !== token) return;
    refresh();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(parts, { type }));
    a.download = `cube-${n}x${n}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  $('play-next').onclick = () => { if (!recording) { playing = false; advance(1).then(() => {}); } };
  $('play-prev').onclick = () => { if (!recording) { playing = false; advance(-1); } };
  $('play-toggle').onclick = () => !recording && play();
  $('play-bar').oninput = (e) => { const v = +e.target.value; cube.busy || recording ? (e.target.value = at) : jump(v); };
  $('play-chapter').onchange = (e) => { const k = +e.target.value; cube.busy || recording ? (e.target.value = chapter()) : jump(steps[k].from); };
  $('play-speed').onclick = () => { speed = (speed + 1) % 3; $('play-speed').textContent = `Vitesse : ${SPEEDS[speed][0].toLowerCase()}`; };
  $('play-close').onclick = close;
  $('play-export').onclick = record;
  $('play-export').hidden = !canRecord;
  $('play-after').onclick = () => onNext?.();

  return {
    // steps : [{ title, note, moves }]
    open(state, list, opts = {}) {
      token++;
      options = opts;
      start = [...state];
      n = sizeOf(state);
      let from = 0;
      steps = list.map((s) => { const x = { ...s, from }; from += s.moves.length; return x; });
      moves = steps.flatMap((s) => s.moves);
      at = 0; playing = false; shown = -1;
      $('play-after').textContent = opts.next || '';
      $('play-chapter').replaceChildren(...steps.map((s, i) => new Option(steps.length > 1 ? `${i + 1}. ${s.title}` : s.title, i)));
      $('play-chapter').disabled = steps.length < 2;
      cube.setState(start);
      refresh();
    },
    key(e) {
      if (['INPUT', 'SELECT'].includes(e.target.tagName) || recording) return;
      if (e.key === 'ArrowRight') { playing = false; advance(1); }
      if (e.key === 'ArrowLeft') { playing = false; advance(-1); }
      if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(); }
    },
  };
}
