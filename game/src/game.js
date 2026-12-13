import { CHAMBERS, cellKey } from './maze-generation.js';
import { Expedition, formatTime } from './expedition.js';
import { paintMaze, paintMinimap, boardCellAt } from './map-renderer.js';
import { ArchiveAudio } from './synth-audio.js';
import { loadShowcase } from './showcase.js';

const game = new Expedition();
const audio = new ArchiveAudio();
const canvas = document.querySelector('#maze');
const miniMap = document.querySelector('#minimap');
const modal = document.querySelector('#modal');
const elements = {
  chapter: document.querySelector('#chapter-name'),
  chamberCounter: document.querySelector('#chamber-counter'),
  time: document.querySelector('#time-value'),
  steps: document.querySelector('#steps-value'),
  memories: document.querySelector('#memories-value'),
  mapped: document.querySelector('#mapped-value'),
  seed: document.querySelector('#seed-label'),
  objective: document.querySelector('#objective'),
  sonarLabel: document.querySelector('#sonar-label'),
  sonarButton: document.querySelector('#sonar-button'),
  tideLamp: document.querySelector('#tide-lamp'),
  tideTitle: document.querySelector('#tide-title'),
  tideCopy: document.querySelector('#tide-copy'),
  wayfinder: document.querySelector('#wayfinder-copy'),
  track: document.querySelector('#level-track'),
  sound: document.querySelector('#sound-button'),
  pause: document.querySelector('#pause-button'),
  primary: document.querySelector('#primary-button'),
  seedInput: document.querySelector('#seed-input'),
  seedField: document.querySelector('#seed-field'),
  eyebrow: document.querySelector('#modal-eyebrow'),
  title: document.querySelector('#modal-title'),
  copy: document.querySelector('#modal-copy'),
  hint: document.querySelector('#modal-hint'),
};

const heldKeys = new Set();
const keyDirections = new Map([
  ['ArrowUp', { x: 0, y: -1 }], ['w', { x: 0, y: -1 }],
  ['ArrowRight', { x: 1, y: 0 }], ['d', { x: 1, y: 0 }],
  ['ArrowDown', { x: 0, y: 1 }], ['s', { x: 0, y: 1 }],
  ['ArrowLeft', { x: -1, y: 0 }], ['a', { x: -1, y: 0 }],
]);

let paintLayout = null;
let previousFrame = performance.now();
let hudClock = -Infinity;

function renderHud(force = false) {
  elements.chapter.textContent = `CHAMBER ${['I', 'II', 'III', 'IV', 'V'][game.level]}`;
  elements.chamberCounter.textContent = `${String(game.level + 1).padStart(2, '0')} / 05`;
  elements.time.textContent = formatTime(game.time);
  elements.steps.textContent = String(game.steps).padStart(3, '0');
  elements.memories.textContent = `${String(game.memories.size).padStart(2, '0')} / ${String(game.maze.memories.length).padStart(2, '0')}`;
  elements.mapped.textContent = `${String(game.explored).padStart(2, '0')}%`;
  elements.seed.textContent = `SEED ${game.seed}`;
  elements.objective.textContent = game.hasKey ? 'Key secured · find the beacon' : 'Find the brass key · follow the light';
  elements.sonarLabel.textContent = `${game.sonarCharges} charge${game.sonarCharges === 1 ? '' : 's'} · reveal for 7 sec${game.sonarActive ? ' · ECHO LIVE' : ''}`;
  elements.sonarButton.disabled = game.sonarCharges === 0 || game.mode !== 'playing';
  elements.sonarButton.classList.toggle('pulse', game.sonarActive);
  elements.pause.textContent = game.mode === 'paused' ? '▶' : 'Ⅱ';
  elements.pause.setAttribute('aria-label', game.mode === 'paused' ? 'Resume expedition' : 'Pause expedition');
  elements.sound.textContent = audio.enabled ? '♫' : '♩';
  elements.sound.setAttribute('aria-label', audio.enabled ? 'Mute sound' : 'Enable sound');
  [...elements.track.children].forEach((marker, index) => marker.classList.toggle('active', index <= game.level));

  const nearestVent = game.maze.traps
    .filter(trap => game.known.has(cellKey(trap.x, trap.y)))
    .sort((first, second) => Math.hypot(first.x - game.player.x, first.y - game.player.y) - Math.hypot(second.x - game.player.x, second.y - game.player.y))[0];
  const tidePhase = nearestVent ? (game.elapsed + nearestVent.phase) % 4.8 : 0;
  const tideState = !nearestVent ? 'hidden' : tidePhase < 2.45 ? 'safe' : tidePhase < 3.3 ? 'warning' : 'active';
  elements.tideLamp.className = `tide-lamp${tideState === 'warning' || tideState === 'active' ? ` ${tideState}` : ''}`;
  elements.tideTitle.textContent = tideState === 'warning' ? 'A VENT IS GATHERING' : tideState === 'active' ? 'A VENT IS SURGING' : tideState === 'hidden' ? 'THE TIDE IS LISTENING' : 'THE TIDE IS RECEDING';
  elements.tideCopy.textContent = tideState === 'safe' ? 'A nearby vent is in its quiet phase.' : 'Watch the vents before you cross.';
  elements.wayfinder.textContent = game.hasKey
    ? 'The brass sluice yields. Follow your chart to the gold exit beacon.'
    : 'Your lantern remembers where you’ve been. A gold sluice separates you from the exit.';
  if (force) hudClock = game.elapsed;
}

function showModal(state) {
  modal.dataset.state = state;
  modal.classList.toggle('visible', state !== 'playing');
  elements.seedField.hidden = state !== 'title';
  if (state === 'title') {
    elements.eyebrow.textContent = 'A LANTERN IN THE DEEP';
    elements.title.innerHTML = 'The archive is<br><span>still breathing.</span>';
    elements.copy.textContent = 'Five flooded chambers. One old key. Follow the light, collect the lost memories and find the way back to the surface.';
    elements.hint.textContent = 'WASD / arrows to walk · click your chart to route';
    elements.primary.innerHTML = 'Begin expedition <span aria-hidden="true">↗</span>';
  } else if (state === 'paused') {
    elements.eyebrow.textContent = 'THE WATER HOLDS ITS BREATH';
    elements.title.innerHTML = 'Expedition<br><span>paused.</span>';
    elements.copy.textContent = 'Your chart and every recovered memory are safe. Take a breath, then continue when you are ready.';
    elements.hint.textContent = 'Press P or Escape to return to the archive.';
    elements.primary.innerHTML = 'Resume expedition <span aria-hidden="true">↗</span>';
  } else if (state === 'won') {
    const result = game.result;
    elements.eyebrow.textContent = 'CHAMBER SECURED · RANK ' + result.rank;
    elements.title.innerHTML = 'The light<br><span>found you.</span>';
    elements.copy.textContent = `${CHAMBERS[result.level].name} · ${formatTime(result.time)} · ${result.steps} steps · ${result.memories}/${result.totalMemories} memories · ${result.score.toLocaleString()} score`;
    elements.hint.textContent = 'The next tide is waiting below.';
    elements.primary.innerHTML = 'Descend to next chamber <span aria-hidden="true">↘</span>';
  } else if (state === 'complete') {
    const score = game.completed.reduce((total, result) => total + result.score, 0);
    elements.eyebrow.textContent = 'FIVE CHAMBERS · ONE RETURN';
    elements.title.innerHTML = 'The archive<br><span>remembers.</span>';
    elements.copy.textContent = `You carried ${game.completed.reduce((total, result) => total + result.memories, 0)} memories into the light. Your final score: ${score.toLocaleString()}.`;
    elements.hint.textContent = 'Every tide hides a new route.';
    elements.primary.innerHTML = 'Begin a new expedition <span aria-hidden="true">↗</span>';
  }
}

function animateFrame(timestamp) {
  const delta = Math.min(.06, Math.max(0, (timestamp - previousFrame) / 1000));
  previousFrame = timestamp;
  const activeDirection = [...heldKeys].reverse().map(key => keyDirections.get(key)).find(Boolean) || null;
  game.update(delta, activeDirection);
  paintLayout = paintMaze(canvas, game);
  paintMinimap(miniMap, game);
  if (game.elapsed - hudClock > .14) {
    renderHud();
    hudClock = game.elapsed;
  }
  requestAnimationFrame(animateFrame);
}

function beginExpedition() {
  audio.initialize();
  game.start(elements.seedInput.value || '0417');
  renderHud(true);
  showModal('playing');
}

function handlePrimaryAction() {
  audio.initialize();
  if (game.mode === 'title') return beginExpedition();
  if (game.mode === 'paused') {
    game.pause();
    renderHud(true);
    return showModal('playing');
  }
  if (game.mode === 'won') {
    game.nextChamber();
    renderHud(true);
    return showModal('playing');
  }
  if (game.mode === 'complete') {
    game.start(elements.seedInput.value || '0417');
    renderHud(true);
    return showModal('playing');
  }
}

game.onEvent(({ type }) => {
  if (type === 'step') audio.play('step');
  else if (type === 'key') audio.play('key');
  else if (type === 'memory') audio.play('memory');
  else if (type === 'unlock') audio.play('unlock');
  else if (type === 'fold') audio.play('fold');
  else if (type === 'sonar') audio.play('sonar');
  else if (type === 'tide') audio.play('tide');
  else if (type === 'win') {
    audio.play('win');
    renderHud(true);
    showModal('won');
  } else if (type === 'complete') {
    renderHud(true);
    showModal('complete');
  }
});

canvas.addEventListener('click', event => {
  audio.initialize();
  if (game.mode !== 'playing' || !paintLayout) return;
  const bounds = canvas.getBoundingClientRect();
  const selected = boardCellAt({ x: event.clientX - bounds.left, y: event.clientY - bounds.top }, paintLayout, game.maze);
  if (selected) game.navigateTo(selected);
});

document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
    if (event.key === 'Enter') handlePrimaryAction();
    return;
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (keyDirections.has(key)) {
    event.preventDefault();
    audio.initialize();
    heldKeys.delete(key);
    heldKeys.add(key);
    return;
  }
  if (event.repeat) return;
  if (key === 'Escape' || key === 'p') {
    event.preventDefault();
    game.pause();
    renderHud(true);
    showModal(game.mode);
  } else if (key === ' ' && game.mode === 'playing') {
    event.preventDefault();
    audio.initialize();
    game.sonar();
    renderHud(true);
  } else if ((key === 'e' || key === 'Enter') && game.mode === 'playing') {
    event.preventDefault();
    game.fold();
  } else if (key === 'r') {
    game.restart();
    heldKeys.clear();
    renderHud(true);
    showModal('playing');
  } else if (key === 'm') {
    elements.sound.textContent = audio.toggle() ? '♫' : '♩';
  } else if ((key === 'Enter' || key === ' ') && game.mode !== 'playing') {
    event.preventDefault();
    handlePrimaryAction();
  }
});

document.addEventListener('keyup', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  heldKeys.delete(key);
});

window.addEventListener('blur', () => heldKeys.clear());

elements.primary.addEventListener('click', handlePrimaryAction);
elements.sonarButton.addEventListener('click', () => {
  audio.initialize();
  game.sonar();
  renderHud(true);
});
elements.pause.addEventListener('click', () => {
  game.pause();
  renderHud(true);
  showModal(game.mode);
});
elements.sound.addEventListener('click', () => {
  audio.initialize();
  elements.sound.textContent = audio.toggle() ? '♫' : '♩';
});

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot && loadShowcase(game, shot)) {
  renderHud(true);
  showModal(game.mode);
} else {
  renderHud(true);
  showModal('title');
}
requestAnimationFrame(animateFrame);
