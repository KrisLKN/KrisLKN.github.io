// Chronomètre : maintenir puis relâcher pour partir, toucher n'importe où pour arrêter.
import { solved, run, randomScramble } from './cube-state.js';
import { value, format, average, best } from './times.js';

const $ = (id) => document.getElementById(id);
const HOLD = 350; // durée d'appui choisie, en millisecondes

export function createTimer({ store, showState, sizes, onSize }) {
  const pad = $('timer-pad'), running = $('running'), face = running.firstElementChild;
  let n = 3, scramble = '', list = [], phase = 'idle', t0 = 0, wait = 0, lastStop = 0;

  const save = () => store.set('temps-' + n, list.slice(-1000));
  function load() {
    const l = store.get('temps-' + n);
    list = Array.isArray(l) ? l.filter((r) => r && Number.isFinite(r.t) && [0, 2, 'dnf'].includes(r.p)) : [];
  }
  function mix() {
    const moves = randomScramble(n);
    scramble = moves.map((m) => m.text).join(' ');
    showState(run(solved(n), moves));
  }
  function draw() {
    const last = list.at(-1), show = (v) => (v === null ? '–' : format(v));
    $('timer-scramble').textContent = scramble;
    $('timer-time').textContent = last ? format(value(last)) : '0,00';
    $('timer-help').textContent = { idle: 'Mélange ton cube, maintiens ici, puis relâche', held: 'Continue de maintenir…', ready: 'Relâche pour démarrer' }[phase] || '';
    pad.className = phase === 'idle' ? '' : phase;
    $('timer-last').hidden = !last;
    $('timer-plus').setAttribute('aria-pressed', last?.p === 2);
    $('timer-dnf').setAttribute('aria-pressed', last?.p === 'dnf');
    $('timer-stats').innerHTML = [['Meilleur', show(best(list))], ['Moyenne de\u00a05', show(average(list, 5))], ['Moyenne de\u00a012', show(average(list, 12))], ['Essais', list.length]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('timer-list').replaceChildren(...list.slice(-50).reverse().map((r, i) => {
      const li = document.createElement('li'), when = document.createElement('span');
      li.textContent = `${list.length - i}. ${format(value(r))}${r.p === 2 ? ' (+2)' : ''}`;
      when.textContent = Number.isFinite(r.d) ? new Date(r.d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      li.append(when);
      return li;
    }));
  }
  function open(size) {
    n = size;
    $('timer-sizes').value = size;
    phase = 'idle';
    load(); mix(); draw();
    pad.focus({ preventScroll: true });
  }

  $('timer-sizes').replaceChildren(...sizes.map(([k, name]) => new Option(name, k)));
  $('timer-sizes').onchange = (e) => { const k = sizes[e.target.selectedIndex][0]; onSize(k); open(k); };
  function press() {
    if (phase !== 'idle' || performance.now() - lastStop < 400) return;
    phase = 'held';
    wait = setTimeout(() => { phase = 'ready'; draw(); }, HOLD);
    draw();
  }
  function release(ok = true) {
    clearTimeout(wait);
    if (phase === 'ready' && ok) return start();
    if (phase === 'held' || phase === 'ready') { phase = 'idle'; draw(); }
  }
  function start() {
    phase = 'running';
    t0 = performance.now();
    running.hidden = false;
    const tick = () => {
      if (phase !== 'running') return;
      face.textContent = format(performance.now() - t0).slice(0, -1);
      requestAnimationFrame(tick);
    };
    tick();
  }
  function stop() {
    const t = performance.now() - t0;
    phase = 'idle';
    lastStop = performance.now();
    list.push({ t: Math.floor(t / 10) * 10, p: 0, s: scramble, d: Date.now() });
    save(); mix(); draw();
    // Laisse passer le « clic » du même appui avant de rendre la page.
    setTimeout(() => { running.hidden = true; pad.focus({ preventScroll: true }); }, 250);
  }
  running.addEventListener('pointerdown', (e) => { e.preventDefault(); if (phase === 'running') stop(); });
  pad.addEventListener('pointerdown', (e) => { if (e.button) return; pad.setPointerCapture(e.pointerId); press(); });
  pad.addEventListener('pointerup', () => release());
  pad.addEventListener('pointercancel', () => release(false));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  const penalty = (p) => () => { const r = list.at(-1); r.p = r.p === p ? 0 : p; save(); draw(); pad.focus({ preventScroll: true }); };
  $('timer-plus').onclick = penalty(2);
  $('timer-dnf').onclick = penalty('dnf');
  $('timer-drop').onclick = () => { list.pop(); save(); draw(); pad.focus({ preventScroll: true }); };
  $('timer-new').onclick = () => { mix(); draw(); pad.focus({ preventScroll: true }); };

  return {
    open,
    down(e) {
      if (phase === 'running') { e.preventDefault(); if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) stop(); return; }
      if (e.key !== ' ' || (e.target.tagName === 'BUTTON' && e.target !== pad)) return;
      e.preventDefault();
      if (!e.repeat) press();
    },
    up(e) { if (e.key === ' ' && (phase === 'held' || phase === 'ready')) { e.preventDefault(); release(); } },
  };
}
