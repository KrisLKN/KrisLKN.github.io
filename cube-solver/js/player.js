// Lecteur : joue une suite d'étapes comme une vidéo (lecture, chapitres, barre, vitesse, export).
import { COLORS, run, turn, sizeOf, inverse, describe, from3, isSolved } from './cube-state.js';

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
      ? typeof n === 'string' ? 'Tiens le tien dans le même sens que celui affiché.'
      : n % 2 ? `Tiens ton cube centre ${COLORS[s[from3(n, 22)]].name} devant et centre ${COLORS[s[from3(n, 4)]].name} dessus.` : 'Tiens ton cube dans le même sens que celui affiché.'
      : '';
    const list = $('play-list'), i = at - step.from;
    [...list.children].forEach((b, j) => { b.className = j < i ? 'done' : ''; b.toggleAttribute('aria-current', j === i); });
    const now = list.children[Math.min(i, step.moves.length - 1)];
    if (now) list.scrollTo({ left: now.offsetLeft - list.clientWidth / 2 + now.offsetWidth / 2, behavior: 'smooth' });
    if (!cube.busy) cube.hint(done ? null : moves[at]);
  }
  /* Voix du téléphone ou de l'ordinateur */
  const canSpeak = 'speechSynthesis' in window;
  let voice = false;
  function speak(text) {
    if (!voice || recording) return Promise.resolve();
    speechSynthesis.cancel();
    return new Promise((done) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      u.rate = [0.95, 1.15, 1.5][speed];
      u.onend = u.onerror = done;
      setTimeout(done, 9000);
      speechSynthesis.speak(u);
    });
  }
  const sayNow = () => { if (at < moves.length) speak(describe(moves[at])); };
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
    if (playing) { playing = false; if (canSpeak) speechSynthesis.cancel(); return refresh(); }
    if (cube.busy) return;
    if (at === moves.length) jump(0);
    playing = true;
    refresh();
    const mine = token;
    let told = -1;
    while (playing && mine === token && at < moves.length) {
      const k = chapter();
      if (told !== k) { told = k; if (steps.length > 1) await speak(steps[k].title); if (!playing || mine !== token) break; }
      await speak(describe(moves[at]));
      await new Promise((r) => setTimeout(r, voice ? 60 : SPEEDS[speed][2]));
      if (playing && mine === token) await advance(1);
    }
  }
  function close() {
    token++;
    playing = false;
    if (canSpeak) speechSynthesis.cancel();
    recording?.cancel();
    cube.hint(null);
    onClose();
  }

  /* Export vidéo : le cube et le texte sont redessinés sur une image, enregistrée en direct. */
  const type = typeof MediaRecorder === 'undefined' ? null : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const canRecord = (!!type && 'captureStream' in HTMLCanvasElement.prototype || 'VideoEncoder' in window) && !window.claude;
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
    const deliver = (blob, ext) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${typeof n === 'string' ? n : `cube-${n}x${n}`}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    };
    // Voie rapide : chaque image est calculée puis encodée, sans attendre le temps réel.
    const config = { codec: 'avc1.42E01F', width: W, height: H, bitrate: 4e6, framerate: 30 };
    const quick = 'VideoEncoder' in window && (await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported;
    if (quick) {
      const mine = token;
      let cancelled = false, failed = null, frames = 0;
      recording = { cancel() { cancelled = true; } };
      const { Muxer, ArrayBufferTarget } = await import('../vendor/mp4-muxer.js');
      const target = new ArrayBufferTarget(), muxer = new Muxer({ target, video: { codec: 'avc', width: W, height: H }, fastStart: 'in-memory' });
      const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failed = e; } });
      encoder.configure(config);
      const shot = async (count = 1) => {
        for (let i = 0; i < count && !cancelled && !failed; i++) {
          const f = new VideoFrame(c, { timestamp: Math.round((frames * 1e6) / 30), duration: 33333 });
          encoder.encode(f, { keyFrame: frames % 90 === 0 });
          f.close();
          frames++;
          while (encoder.encodeQueueSize > 6 && !failed) await new Promise((r) => setTimeout(r, 4));
          if (frames % 8 === 0) await new Promise((r) => setTimeout(r));
        }
      };
      const total = moves.length, [, ms, pause] = SPEEDS[speed];
      cube.busy = true;
      for (; at < total && !cancelled && !failed && mine === token; at++) {
        const m = moves[at], long = Math.abs(cube.angleOf(m)) > 2.2 ? 1.4 : 1, count = Math.max(3, Math.round((ms * long * 30) / 1000));
        cube.hint(m); cube.render(); paint();
        await shot(Math.max(1, Math.round((pause * 30) / 1000)));
        for (let i = 1; i <= count && !cancelled; i++) { cube.pose(m, i / count); paint(); await shot(); }
        cube.posed = null;
        cube.setState(turn(cube.state, m));
        $('play-export').textContent = `Arrêter (${Math.round((100 * (at + 1)) / total)} %)`;
      }
      if (!cancelled && !failed) { cube.hint(null); cube.render(); paint(); await shot(45); }
      cube.busy = false;
      cube.posed = null;
      recording = null;
      $('play-export').textContent = 'Enregistrer la vidéo';
      if (!cancelled && !failed && mine === token) { await encoder.flush(); muxer.finalize(); deliver(new Blob([target.buffer], { type: 'video/mp4' }), 'mp4'); }
      if (encoder.state !== 'closed') encoder.close();
      if (mine === token) { cube.setState(stateAt(at)); onState?.(cube.state); refresh(); if (failed) $('play-note').textContent = "L'enregistrement a échoué. Réessaie."; }
      return;
    }
    if (!type) return;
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
    deliver(new Blob(parts, { type }), type.includes('mp4') ? 'mp4' : 'webm');
  }

  $('play-next').onclick = () => { if (!recording) { playing = false; advance(1).then(sayNow); } };
  $('play-prev').onclick = () => { if (!recording) { playing = false; advance(-1).then(sayNow); } };
  $('play-voice').hidden = !canSpeak;
  $('play-voice').onclick = () => { voice = !voice; $('play-voice').textContent = `Voix : ${voice ? 'oui' : 'non'}`; voice ? sayNow() : speechSynthesis.cancel(); };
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
