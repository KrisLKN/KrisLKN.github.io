import { COLORS, solved, blank, isSolved, isCentre, turn, run, parse, randomScramble, check, straighten, sizeOf } from './cube-state.js';
import { Cube3D } from './cube-3d.js';
import { startSolver, solve } from './solver.js';
import { createScanner } from './scan.js';
import { createPlayer } from './player.js';
import { TRACKS, SETS, groupsOf, startOf, cardsOf, choicesFor } from './lessons.js';
import { createProgress, LEARNED } from './progress.js';
import { createTimer } from './timer.js';
import { topView, isoView } from './thumbs.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('cube-' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('cube-' + k, JSON.stringify(v)); } catch {} },
};
function load(size) {
  const s = store.get('etat-' + size);
  if (Array.isArray(s) && s.length === 6 * size * size && s.every((c) => Number.isInteger(c) && c >= 0 && c < 6) && check(s).ok) return s;
  return run(solved(size), randomScramble(size));
}
const save = () => store.set('etat-' + n, state);

let n = [2, 3, 4, 5, 6, 7].includes(store.get('taille')) ? store.get('taille') : 3;
let method = ['quick', 'beginner', 'pro'].includes(store.get('methode')) ? store.get('methode') : 'beginner';
let state = load(n), screen = 'home', brush = 0, busy = false, lesson = null, track = 'beginner', leave = null;
save();
const progress = createProgress(store);

const cube = new Cube3D($('cube'), state, {
  onTurn(m) { state = turn(state, m); save(); home(); },
  onPaint: paintCell,
});
startSolver();
const scanner = createScanner({ onDone: afterScan });
const player = createPlayer(cube, {
  onState(s) { if (!leave) { state = [...s]; save(); } },
  onClose() { leave ? leave() : home(); },
  onNext() { leave ? leave() : (home(), scanner.open(n)); },
});
const free = () => !cube.busy && !busy;

function show(name) {
  screen = name;
  for (const s of ['home', 'edit', 'play', 'learn', 'lesson', 'train', 'timer']) $(s).hidden = s !== name;
  document.body.dataset.screen = name;
  cube.mode = { home: 'play', edit: 'paint' }[name] || 'view';
  document.querySelector('.panel').scrollTop = 0;
}

/* Accueil */
function segmented(id, items, current, pick) {
  $(id).replaceChildren(...items.map(([value, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', value === current);
    b.onclick = () => pick(value);
    return b;
  }));
}
const HOW = {
  quick: 'Rapide : 22 mouvements au plus, à suivre sans comprendre.',
  beginner: 'Débutant : croix blanche, première et deuxième couronne, face jaune, dernière couronne.',
  pro: 'Pro : croix, F2L, OLL, PLL.',
};
function home() {
  lesson = leave = null;
  show('home');
  if (cube.state.join() !== state.join()) cube.setState(state);
  cube.hint(null);
  segmented('sizes', [2, 3, 4, 5, 6, 7].map((k) => [k, `${k}×${k}`]), n, (k) => { if (!free()) return; n = k; store.set('taille', k); state = load(k); save(); home(); });
  segmented('methods', [['beginner', 'Débutant'], ['pro', 'Pro'], ['quick', 'Rapide']], method, (m) => { method = m; store.set('methode', m); home(); });
  $('methods').hidden = n !== 3;
  const done = isSolved(state);
  $('home-solve').disabled = done;
  $('home-solve').textContent = done ? 'Cube déjà résolu' : 'Résoudre ce cube';
  $('home-note').textContent = done ? 'Mélange ce cube ou scanne le tien pour commencer.'
    : n === 3 ? HOW[method]
    : n === 2 ? 'Solution la plus courte possible : 11 mouvements au plus.'
    : `Solution longue : environ ${[250, 370, 690, 900][n - 4]} mouvements, regroupés par étapes.`;
}
$('home-scan').onclick = () => free() && scanner.open(n);
$('home-edit').onclick = () => free() && edit(blank(n), 'Choisis une couleur, puis touche les cases du cube ou du patron.');
$('home-mix').onclick = async () => {
  if (!free()) return;
  busy = true;
  for (const m of randomScramble(n, 18 + n)) await cube.turn(m, 80);
  state = [...cube.state];
  busy = false;
  save();
  home();
};
$('home-solve').onclick = () => free() && runSolve($('home-solve'), $('home-note'));
$('home-learn').onclick = () => free() && openLearn();
$('home-timer').onclick = () => free() && openTimer();

async function runSolve(button, note) {
  const label = button.textContent, from = [...state];
  busy = true;
  button.disabled = true;
  button.textContent = 'Calcul en cours…';
  try {
    const steps = await solve(from, method);
    save();
    show('play');
    cube.recenter();
    player.open(from, steps, { hold: true, next: 'Scanner un cube' });
  } catch {
    note.textContent = "Le calcul n'a pas abouti. Recharge la page puis réessaie.";
  }
  button.disabled = false;
  button.textContent = label;
  busy = false;
}

/* Saisie et vérification */
$('palette').replaceChildren(...COLORS.map((c, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.setProperty('--c', c.hex);
  b.innerHTML = '<i></i><span></span>';
  b.onclick = () => { brush = i; refreshEdit(); };
  return b;
}));
const NET = [[0, 1], [1, 2], [1, 1], [2, 1], [1, 0], [1, 3]];
let netSize = 0, editNote = '';
function buildNet(size) {
  if (netSize === size) return;
  netSize = size;
  $('net').style.gridTemplate = `repeat(${3 * size}, 1fr) / repeat(${4 * size}, 1fr)`;
  $('net').replaceChildren(...Array.from({ length: 6 * size * size }, (_, i) => {
    const b = document.createElement('button'), [r, c] = NET[Math.floor(i / (size * size))], k = i % (size * size);
    b.type = 'button';
    b.style.gridArea = `${r * size + Math.floor(k / size) + 1} / ${c * size + (k % size) + 1}`;
    b.disabled = isCentre(size, i);
    b.onclick = () => paintCell(i);
    return b;
  }));
}
function edit(next, note) {
  state = [...next];
  editNote = note;
  buildNet(n);
  show('edit');
  cube.hint(null);
  cube.setState(state);
  refreshEdit();
}
function paintCell(i) {
  if (screen !== 'edit' || busy || isCentre(n, i)) return;
  state[i] = brush;
  editNote = '';
  cube.setState(state);
  refreshEdit();
}
const REASONS = {
  pieces: 'Les cases marquées forment des pièces qui ne peuvent pas exister. Corrige leurs couleurs.',
  centres: 'Les centres ne sont pas bien répartis. Vérifie les cases du milieu de chaque face.',
  coin: 'Un coin semble pivoté sur lui-même. Vérifie les trois couleurs de chaque coin.',
  arete: 'Une arête semble retournée. Vérifie les deux couleurs de chaque arête.',
  echange: 'Deux pièces semblent échangées. Compare chaque face avec ton cube.',
};
function refreshEdit() {
  const counts = Array(6).fill(0), each = n * n;
  state.forEach((c) => c >= 0 && counts[c]++);
  const result = check(state), done = result.ok && isSolved(state);
  [...$('palette').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', i === brush);
    b.lastChild.textContent = `${counts[i]}/${each}`;
    b.classList.toggle('over', counts[i] > each);
    b.setAttribute('aria-label', `${COLORS[i].name}, ${counts[i]} cases sur ${each}`);
  });
  const bad = new Set(result.bad);
  [...$('net').children].forEach((b, i) => {
    b.style.background = state[i] < 0 ? '' : COLORS[state[i]].hex;
    b.classList.toggle('bad', bad.has(i));
    b.setAttribute('aria-label', `${['Dessus', 'Droite', 'Avant', 'Dessous', 'Gauche', 'Arrière'][Math.floor(i / each)]}, case ${(i % each) + 1} : ${state[i] < 0 ? 'vide' : COLORS[state[i]].name}`);
  });
  const left = state.filter((c) => c < 0).length, over = counts.findIndex((k) => k > each);
  $('edit-title').textContent = result.ok ? 'Tout est cohérent' : left ? 'Saisis les couleurs' : 'À vérifier';
  $('edit-note').textContent = editNote || (result.ok
    ? done ? 'Ce cube est déjà résolu.' : 'Compare une dernière fois avec ton cube, puis lance la résolution.'
    : over >= 0 ? `Il y a trop de cases de couleur ${COLORS[over].name} : ${counts[over]} au lieu de ${each}.`
    : left ? `Il reste ${left} case${left > 1 ? 's' : ''} à remplir.` : REASONS[result.code]);
  $('edit-solve').disabled = !result.ok || done;
}
$('edit-solve').onclick = () => free() && runSolve($('edit-solve'), $('edit-note'));
$('edit-clear').onclick = () => free() && edit(blank(n), '');
$('edit-close').onclick = () => {
  if (!free()) return;
  if (!check(state).ok) state = load(n);
  save();
  home();
};
function afterScan(read) {
  const fixed = straighten(read);
  if (!fixed) return edit(read, REASONS[check(read).code] || 'Certaines couleurs semblent mal lues. Corrige-les.');
  const k = fixed.turned;
  edit(fixed.state, !k ? '' : fixed.sure
    ? `${k > 1 ? `${k} photos étaient tournées, elles ont été redressées` : 'Une photo était tournée, elle a été redressée'}. Compare avec ton cube.`
    : "Des photos étaient tournées et l'orientation reste incertaine. Compare bien chaque face avec ton cube.");
}

/* Apprendre */
function openLearn() {
  lesson = null;
  leave = null;
  show('learn');
  segmented('tracks', [['beginner', 'Débutant'], ['middle', 'Intermédiaire'], ['pro', 'Pro']], track, (t) => { track = t; openLearn(); });
  $('learn-list').replaceChildren(...TRACKS[track].map((l, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    const first = groupsOf(l)[l.title === 'OLL' ? 1 : 0].demos[0], keys = keysOf(l);
    b.innerHTML = thumb(l, first) + '<span></span><small></small>';
    b.children[1].textContent = `${i + 1}. ${l.title}`;
    b.lastChild.textContent = keys.length ? `${progress.summary(keys).learned}/${keys.length}` : '';
    if (keys.length) b.lastChild.setAttribute('aria-label', `${progress.summary(keys).learned} formules apprises sur ${keys.length}`);
    b.onclick = () => openLesson(l);
    li.append(b);
    return li;
  }));
  cube.setState(startOf({ plain: true }));
  cube.hint(null);
}
const keysOf = (l) => groupsOf(l).flatMap((g) => g.demos).filter((d) => d.key).map((d) => d.key);
const STATUS = { new: 'Nouvelle', review: 'À revoir', learned: 'Apprise' };
const thumb = (l, d) => (l.thumbs === 'iso' ? isoView(startOf(d.plain ? { ...d, plain: false, keep: 'all' } : d)) : topView(startOf(d), l.thumbs === 'pll'));
function openLesson(l) {
  const back = lesson === l ? l.scroll : 0;
  lesson = l;
  show('lesson');
  $('lesson-title').textContent = l.title;
  $('lesson-text').textContent = l.text;
  $('lesson-cases').replaceChildren(...groupsOf(l).flatMap((g) => {
    const grid = document.createElement('div');
    grid.className = 'cases';
    grid.append(...g.demos.map((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = thumb(l, d) + '<span><b></b><small></small></span>';
      b.querySelector('b').textContent = d.label;
      b.querySelector('small').textContent = d.sub || d.alg;
      if (d.key) {
        const tag = document.createElement('em');
        tag.className = progress.status(d.key);
        tag.textContent = STATUS[progress.status(d.key)];
        b.append(tag);
      }
      b.onclick = () => {
        l.scroll = document.querySelector('.panel').scrollTop;
        playDemo(l, d, () => openLesson(l), 'Autre exemple');
      };
      return b;
    }));
    if (!g.title) return [grid];
    const h = document.createElement('h3');
    h.textContent = g.title;
    return [h, grid];
  }));
  cube.hint(null);
  cube.setState(startOf(groupsOf(l)[0].demos[0]));
  document.querySelector('.panel').scrollTop = back || 0;
}
function playDemo(l, d, back, next) {
  leave = back;
  show('play');
  cube.recenter();
  player.open(startOf(d), [{ title: d.named ? d.label : l.title, note: d.plain ? `${d.label} : ${d.sub}` : d.named ? l.text : d.label, moves: parse(d.alg) }], { done: d.plain ? 'Mouvement terminé' : 'Cas réglé', next });
  $('play-toggle').click();
}

/* Entraînement */
let set = SETS.some(([k]) => k === store.get('serie')) ? store.get('serie') : 'two', card = null, choices = [], picked = null;
function openTrain() {
  lesson = null;
  show('train');
  segmented('train-sets', SETS, set, (k) => { set = k; store.set('serie', k); newCard(); });
  if (!card || card.lesson.set !== set) return newCard();
  drawCard();
}
function newCard() {
  const cards = cardsOf(set), key = progress.next(cards.map((c) => c.demo.key));
  card = cards.find((c) => c.demo.key === key);
  choices = choicesFor(card);
  picked = null;
  openTrain();
}
function drawCard() {
  const d = card.demo, sum = progress.summary(cardsOf(set).map((c) => c.demo.key)), right = picked === d;
  cube.hint(null);
  cube.setState(startOf(d));
  $('train-sum').textContent = `Apprises : ${sum.learned}. À revoir : ${sum.review}. Nouvelles : ${sum.new}.`;
  $('train-thumb').innerHTML = thumb(card.lesson, d);
  $('train-title').textContent = !picked ? 'Quelle formule règle ce cas\u00a0?' : right ? `Juste : ${d.label}` : `Faux : c'est ${d.label}`;
  $('train-choices').replaceChildren(...choices.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.alg;
    if (picked) {
      b.disabled = true;
      b.className = c === d ? 'right' : c === picked ? 'wrong' : '';
      if (b.className) b.setAttribute('aria-label', `${c.alg}, ${c === d ? 'bonne réponse' : 'ta réponse, fausse'}`);
    }
    b.onclick = () => { picked = c; progress.answer(d.key, c === d); drawCard(); $('train-next').focus({ preventScroll: true }); };
    return b;
  }));
  $('train-after').hidden = !picked;
  $('train-skip').hidden = !!picked;
  $('train-reset').textContent = 'Remettre cette série à zéro';
  $('train-reset').dataset.sure = '';
}
$('learn-train').onclick = openTrain;
$('train-next').onclick = newCard;
$('train-skip').onclick = () => { picked = {}; progress.answer(card.demo.key, false); drawCard(); $('train-title').textContent = `C'est ${card.demo.label}`; };
$('train-show').onclick = () => playDemo(card.lesson, card.demo, openTrain, "Revenir à l'entraînement");
$('train-close').onclick = openLearn;
$('train-rule').textContent = `Une formule est comptée apprise après ${LEARNED} bonnes réponses de suite. Une erreur revient 3 questions plus tard. Ces règles sont un choix du site.`;
$('train-reset').onclick = (e) => {
  if (!e.target.dataset.sure) { e.target.dataset.sure = '1'; e.target.textContent = 'Toucher encore pour tout effacer'; return; }
  progress.reset(cardsOf(set).map((c) => c.demo.key));
  newCard();
};

/* Chronomètre */
const timer = createTimer({ store, showState(s) { cube.hint(null); cube.setState(s); }, segmented, onSize(k) { save(); n = k; store.set('taille', k); state = load(k); save(); } });
function openTimer() {
  lesson = null;
  leave = home;
  show('timer');
  timer.open(n);
}
$('timer-close').onclick = home;

$('learn-close').onclick = home;
$('lesson-close').onclick = openLearn;

$('recenter').onclick = () => { if (!cube.busy) cube.recenter(); };
addEventListener('keydown', (e) => {
  if (scanner.isOpen) { if (e.key === 'Escape') scanner.close(); return; }
  if (screen === 'play') player.key(e);
  if (screen === 'timer') timer.down(e);
});
addEventListener('keyup', (e) => screen === 'timer' && timer.up(e));
home();
// Pour les essais et la génération de la vidéo de démonstration.
window.cubeApp = { set(s) { n = sizeOf(s); state = [...s]; home(); } };
