import { cellKey, findRoute } from './maze-generation.js';
import { CHAMBERS } from './maze-generation.js';

const TAKE_MEMORIES = { cover: 4, detail: 7, map: 8, win: Infinity };

function walkTo(game, destination) {
  const blocked = game.hasKey ? null : game.maze.gate;
  const route = findRoute(game.maze, game.player, destination, { blocked });
  if (!route.length) return false;
  for (const step of route.slice(1)) {
    if (!game.walk(step.x - game.player.x, step.y - game.player.y)) return false;
    while (game.motion) game.update(.13);
    if (game.mode !== 'playing') return false;
  }
  return true;
}

function mapFieldNotes(game, shot) {
  const accessibleMemories = game.maze.memories.filter(point => findRoute(game.maze, game.player, point, { blocked: game.hasKey ? null : game.maze.gate }).length > 0);
  const amount = TAKE_MEMORIES[shot];
  for (const memory of accessibleMemories) {
    if (game.memories.size >= amount) break;
    walkTo(game, memory);
  }
}

function prepareRun(game, shot, level) {
  game.start('0417');
  game.loadChamber(level);
  if (shot === 'detail') game.start('TIDE-03'), game.loadChamber(level);

  mapFieldNotes(game, shot);
  walkTo(game, game.maze.key);

  if (shot === 'win') {
    for (const memory of game.maze.memories) walkTo(game, memory);
    walkTo(game, game.maze.exit);
    return;
  }

  const exitRoute = findRoute(game.maze, game.player, game.maze.exit);
  const fraction = shot === 'map' ? .7 : shot === 'detail' ? .46 : .58;
  const checkpoint = exitRoute[Math.min(exitRoute.length - 1, Math.floor(exitRoute.length * fraction))];
  if (checkpoint) walkTo(game, checkpoint);

  if (shot === 'map') {
    for (const point of game.maze.memories.slice(-2)) walkTo(game, point);
  }
  game.elapsed += shot === 'cover' ? 101.4 : shot === 'map' ? 53.7 : 192.2;
  game.penalty += game.tideHits ? 6 : 0;
  game.tell(shot === 'cover' ? '4 memories recovered · the exit is close.' : shot === 'map' ? 'The chart remembers every turn.' : 'The tide changes. The folds hold.', 'info', 1);
}

export function loadShowcase(game, shot) {
  if (!Object.hasOwn(TAKE_MEMORIES, shot)) return false;
  const level = shot === 'cover' ? 2 : shot === 'detail' ? 3 : shot === 'map' ? 4 : 1;
  prepareRun(game, shot, level);
  if (shot === 'win') game.completed.push(...Array.from({ length: level }, (_, index) => ({ level: index, score: 2300, rank: 'A', time: 72 + index * 13, steps: 38 + index * 11, memories: CHAMBERS[index].memories, totalMemories: CHAMBERS[index].memories, tideHits: 0, explored: 100 }))), game.completed[game.completed.length - 1].score = game.result.score;
  game.notice.until = 0;
  return true;
}

export function walkShowcaseRoute(game, target) {
  return walkTo(game, target);
}

export function chartRadiusAt(game, x, y, radius) {
  game.revealAround({ x, y }, radius);
  game.visited.add(cellKey(x, y));
}
