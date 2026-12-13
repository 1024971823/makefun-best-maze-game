import assert from 'node:assert/strict';
import {
  CHAMBERS,
  cellKey,
  findRoute,
  generateMaze,
  isFloor,
  reachableCells,
  seededRandom,
} from '../game/src/maze-generation.js';
import { Expedition } from '../game/src/expedition.js';
import { loadShowcase } from '../game/src/showcase.js';

const seeds = ['0417', 'TIDE-03', 'A', 'archive dawn', '20261213', '', '0123456789abcdef0123456789', 'north-east', 'a-seed-for-maze-tests', '灯塔'];
let mazeCount = 0;

function assertMaze(seed, level) {
  const maze = generateMaze(seed, level);
  const duplicate = generateMaze(seed, level);
  assert.deepEqual(duplicate, maze, `${seed} chamber ${level + 1} must be deterministic`);
  const randomA = seededRandom(`${seed}:${level}`);
  const randomB = seededRandom(`${seed}:${level}`);
  assert.deepEqual(Array.from({ length: 8 }, randomA), Array.from({ length: 8 }, randomB), 'seeded random streams reproduce');

  const open = reachableCells(maze, maze.start);
  assert.equal(open.length, maze.floorCount, `${seed} chamber ${level + 1}: every corridor is connected`);
  assert(isFloor(maze, maze.exit.x, maze.exit.y), 'exit is a corridor');
  assert(isFloor(maze, maze.key.x, maze.key.y), 'key is a corridor');
  assert.notDeepEqual(maze.key, maze.gate, 'key never occupies the sluice');
  assert.notDeepEqual(maze.exit, maze.gate, 'exit never occupies the sluice');
  assert(findRoute(maze, maze.start, maze.key, { blocked: maze.gate }).length > 0, 'key is reachable before unlocking');
  assert.equal(findRoute(maze, maze.start, maze.exit, { blocked: maze.gate }).length, 0, 'sluice meaningfully separates the exit');
  assert(findRoute(maze, maze.key, maze.exit).length > 0, 'the key unlocks a route to the exit');
  assert.equal(new Set(maze.memories.map(point => cellKey(point.x, point.y))).size, maze.memories.length, 'memories are unique');
  assert.equal(maze.memories.length, CHAMBERS[level].memories, 'chambers award their configured memory count');
  assert.equal(maze.traps.length, CHAMBERS[level].traps, 'chambers populate the correct tide vents');
  assert.equal(maze.portals.length, level === 0 ? 0 : 2, 'fold portals arrive after the opening chamber');
  for (const portal of maze.portals) assert(isFloor(maze, portal.x, portal.y), 'fold anchor is a corridor');
  assert(maze.par > 0 && maze.floorCount > 0, 'score and map have valid dimensions');
  mazeCount++;
}

for (const seed of seeds) {
  for (let level = 0; level < CHAMBERS.length; level++) assertMaze(seed, level);
}

function walkTo(game, destination) {
  const route = findRoute(game.maze, game.player, destination, { blocked: game.hasKey ? null : game.maze.gate });
  assert(route.length > 0, `player can route to ${destination.x},${destination.y}`);
  for (const cell of route.slice(1)) {
    assert(game.walk(cell.x - game.player.x, cell.y - game.player.y), 'route begins animated movement');
    while (game.motion) game.update(.13);
    assert(['playing', 'won'].includes(game.mode), 'route stays within a live expedition');
    if (game.mode === 'won') break;
  }
}

const fullRun = new Expedition('0417');
fullRun.start('0417');
for (let level = 0; level < CHAMBERS.length; level++) {
  assert.equal(fullRun.level, level, 'next chamber advances the level');
  assert.equal(fullRun.mode, 'playing', 'each chamber starts live');
  for (const memory of fullRun.maze.memories) {
    if (!findRoute(fullRun.maze, fullRun.player, memory, { blocked: fullRun.hasKey ? null : fullRun.maze.gate }).length) continue;
    walkTo(fullRun, memory);
  }
  walkTo(fullRun, fullRun.maze.key);
  assert.equal(fullRun.hasKey, true, 'finding the key changes the route state');
  for (const memory of fullRun.maze.memories) walkTo(fullRun, memory);
  walkTo(fullRun, fullRun.maze.gate);
  assert.equal(fullRun.gateOpen, true, 'the brass key opens the sluice');
  walkTo(fullRun, fullRun.maze.exit);
  assert.equal(fullRun.mode, 'won', 'touching the exit completes the chamber');
  assert(fullRun.result.score > 0, 'chamber awards a positive score');
  assert.equal(fullRun.result.memories, fullRun.maze.memories.length, 'all charted memories count toward the result');
  if (level < CHAMBERS.length - 1) fullRun.nextChamber();
}
fullRun.nextChamber();
assert.equal(fullRun.mode, 'complete', 'the fifth chamber ends the full expedition');
assert.equal(fullRun.completed.length, CHAMBERS.length, 'final result keeps every chamber');

const movement = new Expedition('0417');
movement.start('0417');
const bufferTarget = reachableCells(movement.maze, movement.player, movement.maze.gate)
  .map(point => ({ point, route: findRoute(movement.maze, movement.player, point, { blocked: movement.maze.gate }) }))
  .sort((first, second) => second.route.length - first.route.length)[0].point;
const bufferedRoute = findRoute(movement.maze, movement.player, bufferTarget, { blocked: movement.maze.gate });
assert(bufferedRoute.length > 2, 'buffer fixture has at least two consecutive steps');
assert(movement.walk(bufferedRoute[1].x - movement.player.x, bufferedRoute[1].y - movement.player.y), 'first buffered step starts');
movement.update(.04, { x: bufferedRoute[2].x - bufferedRoute[1].x, y: bufferedRoute[2].y - bufferedRoute[1].y });
movement.update(.08);
assert(movement.motion, 'a quick turn pressed during motion starts at the next cell');
assert.deepEqual({ x: movement.motion.x, y: movement.motion.y }, bufferedRoute[2], 'buffered turn follows the requested corridor');
movement.update(.25);
assert.equal(movement.motion, null, 'released buffered input does not repeat after its grace window');
assert.deepEqual({ x: movement.player.x, y: movement.player.y }, bufferedRoute[2], 'buffered turn advances exactly one cell');
movement.restart();
const knownCorridor = movement.maze.cells.flatMap((row, y) => row.map((floor, x) => ({ floor, x, y })))
  .find(cell => cell.floor === 0 && movement.known.has(cellKey(cell.x, cell.y)) && !movement.visited.has(cellKey(cell.x, cell.y)));
assert(knownCorridor && movement.navigateTo(knownCorridor), 'mouse routes can target a known passage');
movement.pause();
const pausedTime = movement.elapsed;
movement.update(5);
assert.equal(movement.elapsed, pausedTime, 'pause freezes the game clock');
movement.pause();
const charges = movement.sonarCharges;
movement.sonar();
assert.equal(movement.sonarCharges, charges - 1, 'sonar spends a finite charge');
assert.equal(movement.sonarActive, true, 'sonar reveals routes temporarily');
movement.elapsed = movement.sonarUntil + .01;
assert.equal(movement.sonarActive, false, 'sonar expires');
movement.restart();
assert.equal(movement.steps, 0, 'restart clears the run');
assert.equal(movement.hasKey, false, 'restart restores the sealed sluice');

for (const shot of ['cover', 'detail', 'map', 'win']) {
  const preview = new Expedition();
  assert.equal(loadShowcase(preview, shot), true, `${shot} showcase is registered`);
  assert(0 < preview.explored && preview.explored <= 100, `${shot} preview contains a legible explored map`);
  assert(preview.steps > 10, `${shot} preview uses a lived-in maze route`);
  if (shot === 'win') {
    assert.equal(preview.mode, 'won', 'win preview completes a genuine playable chamber');
    assert(preview.result.rank.length === 1 && preview.result.score > 0, 'win preview shows a real rank and score');
  }
}

console.log(`Passed ${mazeCount} deterministic chamber fixtures, full five-chamber playthrough, movement/pause/sonar/restart checks, and four reproducible showcase states.`);
