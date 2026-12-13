export const CHAMBERS = [
  { name: 'The Lantern Vestibule', subtitle: 'Every journey begins with a little light.', width: 19, height: 13, memories: 4, traps: 0, loops: 0, sonar: 3 },
  { name: 'The Salt Galleries', subtitle: 'The archive remembers a different way.', width: 23, height: 15, memories: 6, traps: 2, loops: 2, sonar: 3 },
  { name: 'The Tidal Archive', subtitle: 'Read the tide. Rewrite your way home.', width: 27, height: 17, memories: 8, traps: 4, loops: 4, sonar: 2 },
  { name: 'The Hollow Observatory', subtitle: 'Some shortcuts are written in the stars.', width: 29, height: 19, memories: 9, traps: 6, loops: 6, sonar: 2 },
  { name: 'The Last Lighthouse', subtitle: 'Bring every lost memory back to the surface.', width: 31, height: 21, memories: 10, traps: 8, loops: 8, sonar: 2 },
];

export function seededRandom(seed) {
  let value = 2166136261;
  for (const character of String(seed)) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return () => {
    value += 0x6d2b79f5;
    let n = Math.imul(value ^ value >>> 15, value | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function cellKey(x, y) { return `${x},${y}`; }
export function sameCell(a, b) { return !!a && !!b && a.x === b.x && a.y === b.y; }
export function isFloor(maze, x, y) { return x >= 0 && y >= 0 && x < maze.width && y < maze.height && maze.cells[y][x] === 0; }

export function neighbors(maze, cell, blocked = null) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy }))
    .filter(p => isFloor(maze, p.x, p.y) && !sameCell(p, blocked));
}

export function findRoute(maze, start, target, options = {}) {
  const queue = [start], parents = new Map([[cellKey(start.x, start.y), null]]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (sameCell(current, target)) {
      const route = [];
      let next = current;
      while (next) { route.push(next); next = parents.get(cellKey(next.x, next.y)); }
      return route.reverse();
    }
    for (const next of neighbors(maze, current, options.blocked)) {
      const key = cellKey(next.x, next.y);
      if (parents.has(key) || options.allowed && !options.allowed(next)) continue;
      parents.set(key, current); queue.push(next);
    }
  }
  return [];
}

export function reachableCells(maze, start, blocked = null) {
  const queue = [start], seen = new Set([cellKey(start.x, start.y)]);
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbors(maze, queue[i], blocked)) {
      const key = cellKey(next.x, next.y);
      if (!seen.has(key)) { seen.add(key); queue.push(next); }
    }
  }
  return queue;
}

export function generateMaze(seed, level = 0) {
  const config = CHAMBERS[Math.min(level, CHAMBERS.length - 1)], random = seededRandom(`${seed}:chamber:${level}`);
  const maze = { ...config, level, seed: String(seed), cells: Array.from({ length: config.height }, () => Array(config.width).fill(1)), start: { x: 1, y: 1 } };
  const stack = [maze.start]; maze.cells[1][1] = 0;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const choices = [[0, -2], [2, 0], [0, 2], [-2, 0]].map(([dx, dy]) => ({ x: current.x + dx, y: current.y + dy }))
      .filter(p => p.x > 0 && p.y > 0 && p.x < maze.width - 1 && p.y < maze.height - 1 && maze.cells[p.y][p.x]);
    if (!choices.length) { stack.pop(); continue; }
    const next = choices[Math.floor(random() * choices.length)];
    maze.cells[(current.y + next.y) / 2][(current.x + next.x) / 2] = 0;
    maze.cells[next.y][next.x] = 0; stack.push(next);
  }
  const all = reachableCells(maze, maze.start);
  maze.exit = all[all.length - 1];
  const mainRoute = findRoute(maze, maze.start, maze.exit);
  let gateIndex = Math.floor(mainRoute.length * .68);
  if ((mainRoute[gateIndex].x + mainRoute[gateIndex].y) % 2 === 0) gateIndex--;
  maze.gate = { ...mainRoute[Math.max(3, gateIndex)] };
  const near = reachableCells(maze, maze.start, maze.gate);
  const nearSet = new Set(near.map(p => cellKey(p.x, p.y)));
  const pockets = near.filter(p => !sameCell(p, maze.start) && p.x % 2 === 1 && p.y % 2 === 1);
  pockets.sort((a, b) => {
    const branchA = neighbors(maze, a).length === 1 ? 30 : 0;
    const branchB = neighbors(maze, b).length === 1 ? 30 : 0;
    return (findRoute(maze, maze.start, b).length + branchB) - (findRoute(maze, maze.start, a).length + branchA);
  });
  maze.key = { ...pockets[0] };
  const occupied = new Set([maze.start, maze.exit, maze.gate, maze.key].map(p => cellKey(p.x, p.y)));
  const candidates = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      if (!maze.cells[y][x] || (x + y) % 2 !== 1 || Math.abs(x - maze.gate.x) + Math.abs(y - maze.gate.y) < 3) continue;
      const pair = x % 2 === 0 ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
      if (pair.every(p => isFloor(maze, p.x, p.y)) && nearSet.has(cellKey(pair[0].x, pair[0].y)) === nearSet.has(cellKey(pair[1].x, pair[1].y))) candidates.push({ x, y, order: random() });
    }
  }
  candidates.sort((a, b) => a.order - b.order).slice(0, config.loops).forEach(p => { maze.cells[p.y][p.x] = 0; });
  const openCells = reachableCells(maze, maze.start).filter(p => p.x % 2 && p.y % 2 && !occupied.has(cellKey(p.x, p.y)));
  const shuffled = openCells.map(p => ({ ...p, order: random(), deadEnd: neighbors(maze, p).length === 1 }));
  shuffled.sort((a, b) => Number(b.deadEnd) - Number(a.deadEnd) || a.order - b.order);
  maze.memories = shuffled.slice(0, config.memories).map(p => ({ x: p.x, y: p.y }));
  maze.memories.forEach(p => occupied.add(cellKey(p.x, p.y)));
  maze.portals = [];
  if (level > 0) {
    const available = reachableCells(maze, maze.start, maze.gate).filter(p => p.x % 2 && p.y % 2 && !occupied.has(cellKey(p.x, p.y)));
    const anchorA = available[Math.floor(available.length * .15)];
    const anchorB = [...available].sort((a, b) => findRoute(maze, anchorA, b, { blocked: maze.gate }).length - findRoute(maze, anchorA, a, { blocked: maze.gate }).length)[0];
    if (anchorA && anchorB && !sameCell(anchorA, anchorB)) maze.portals = [{ ...anchorA }, { ...anchorB }];
    maze.portals.forEach(p => occupied.add(cellKey(p.x, p.y)));
  }
  const vents = reachableCells(maze, maze.start).filter(p => !occupied.has(cellKey(p.x, p.y)) && neighbors(maze, p).length === 2 && findRoute(maze, maze.start, p).length > 7);
  vents.sort(() => 0); // Random keys below give a stable, engine-independent shuffle.
  maze.traps = vents.map(p => ({ ...p, phase: random() * 4.8, order: random() })).sort((a, b) => a.order - b.order).slice(0, config.traps);
  maze.floorCount = reachableCells(maze, maze.start).length;
  maze.par = findRoute(maze, maze.start, maze.key, { blocked: maze.gate }).length + findRoute(maze, maze.key, maze.exit).length - 2;
  return maze;
}
