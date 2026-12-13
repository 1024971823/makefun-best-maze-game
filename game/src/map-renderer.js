import { cellKey, isFloor, sameCell } from './maze-generation.js';

const PALETTE = {
  deep: '#07110f',
  floor: '#10231c',
  known: '#192f25',
  walk: '#32513d',
  mint: '#a4e3bd',
  gold: '#f3cc85',
  violet: '#c49be9',
  coral: '#ff947d',
};

const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));

function roundedCell(context, left, top, size, color, radius = 2) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(left + .8, top + .8, size - 1.6, size - 1.6, radius);
  context.fill();
}

function drawBeacon(context, x, y, size, elapsed, opacity = 1) {
  const pulse = .55 + .45 * Math.sin(elapsed * 3.1);
  context.save();
  context.globalAlpha = opacity;
  context.shadowColor = PALETTE.gold;
  context.shadowBlur = size * (1.1 + pulse);
  context.fillStyle = '#ffe7a8';
  context.beginPath();
  context.arc(x, y, Math.max(2.1, size * (.15 + pulse * .035)), 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = `rgba(255,221,152,${.34 + pulse * .44})`;
  context.lineWidth = Math.max(1, size * .055);
  context.beginPath();
  context.arc(x, y, size * (.27 + pulse * .08), 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawMemory(context, x, y, size) {
  context.save();
  context.translate(x, y);
  context.rotate(Math.PI / 4);
  context.shadowColor = PALETTE.mint;
  context.shadowBlur = size * .55;
  context.fillStyle = '#b5f1d4';
  context.beginPath();
  context.roundRect(-size * .13, -size * .13, size * .26, size * .26, size * .065);
  context.fill();
  context.restore();
}

function drawGate(context, x, y, size, open) {
  context.save();
  context.strokeStyle = open ? '#f5d49c' : '#ddbb76';
  context.lineWidth = Math.max(1.2, size * .12);
  context.lineCap = 'round';
  context.shadowColor = PALETTE.gold;
  context.shadowBlur = size * .55;
  context.beginPath();
  context.moveTo(x - size * .21, y);
  context.lineTo(x + size * .21, y);
  context.moveTo(x, y - size * .21);
  context.lineTo(x, y + size * .21);
  context.stroke();
  context.restore();
}

function drawPortal(context, x, y, size, elapsed) {
  context.save();
  context.strokeStyle = `rgba(201,160,246,${.63 + .25 * Math.sin(elapsed * 3)})`;
  context.lineWidth = Math.max(1.2, size * .11);
  context.shadowColor = PALETTE.violet;
  context.shadowBlur = size * .7;
  context.beginPath();
  context.arc(x, y, size * .2, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawVent(context, x, y, size, phase) {
  const warning = phase >= 2.45 && phase < 3.3;
  const active = phase >= 3.3;
  const color = active ? PALETTE.coral : warning ? PALETTE.gold : '#72c7cc';
  context.save();
  context.strokeStyle = color;
  context.lineWidth = Math.max(1, size * .07);
  context.globalAlpha = .56;
  context.beginPath();
  context.arc(x, y, size * .19, -.78, .78);
  context.arc(x, y, size * .19, Math.PI - .78, Math.PI + .78);
  context.stroke();
  context.restore();
}

function drawPlayer(context, game, x, y, size) {
  const breathing = 1 + .055 * Math.sin(game.elapsed * 7);
  const radius = Math.max(4.1, size * .235) * breathing;
  context.save();
  context.shadowColor = '#9ee9c4';
  context.shadowBlur = size * 1.05;
  const glow = context.createRadialGradient(x, y, radius * .12, x, y, radius * 2.15);
  glow.addColorStop(0, '#f6efcb');
  glow.addColorStop(.28, '#b2efca');
  glow.addColorStop(1, '#6cdca200');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, y, radius * 2.15, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = '#ecf4d6';
  context.beginPath();
  context.arc(x, y, radius * .69, 0, Math.PI * 2);
  context.fill();
  const compass = [[1, 0], [0, 1], [-1, 0], [0, -1]][game.player.facing] ?? [1, 0];
  context.fillStyle = '#fff1c3';
  context.beginPath();
  context.arc(x + compass[0] * radius * .95, y + compass[1] * radius * .95, Math.max(1.5, radius * .18), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function setCanvasSize(canvas) {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(bounds.width * ratio);
  const height = Math.round(bounds.height * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext('2d', { alpha: false });
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { context, width: bounds.width, height: bounds.height };
}

export function paintMaze(canvas, game) {
  const surface = setCanvasSize(canvas);
  if (!surface) return null;
  const { context, width, height } = surface;
  context.fillStyle = PALETTE.deep;
  context.fillRect(0, 0, width, height);
  const maze = game.maze;
  const gutter = 24;
  const cell = Math.min((width - gutter * 2) / maze.width, (height - gutter * 2) / maze.height);
  const left = (width - cell * maze.width) / 2;
  const top = (height - cell * maze.height) / 2;
  const centerOf = point => ({ x: left + (point.x + .5) * cell, y: top + (point.y + .5) * cell });

  const background = context.createRadialGradient(width * .49, height * .46, 0, width * .5, height * .49, Math.max(width, height) * .72);
  background.addColorStop(0, '#10271d');
  background.addColorStop(1, '#07110f');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const key = cellKey(x, y);
      const known = game.known.has(key);
      const floor = maze.cells[y][x] === 0;
      const px = left + x * cell;
      const py = top + y * cell;
      if (!known) {
        roundedCell(context, px, py, cell, floor ? '#091712' : '#08130f', Math.max(1, cell * .08));
        continue;
      }
      if (!floor) {
        const shade = context.createLinearGradient(px, py, px + cell, py + cell);
        shade.addColorStop(0, '#294235');
        shade.addColorStop(.58, '#20372c');
        shade.addColorStop(1, '#172b22');
        roundedCell(context, px, py, cell, shade, Math.max(1.5, cell * .14));
        context.strokeStyle = 'rgba(141,182,145,.12)';
        context.lineWidth = Math.max(.45, cell * .023);
        context.beginPath();
        context.moveTo(px + cell * .22, py + cell * .29);
        context.lineTo(px + cell * .47, py + cell * .23);
        context.lineTo(px + cell * .76, py + cell * .33);
        context.stroke();
        continue;
      }
      const visited = game.visited.has(key);
      roundedCell(context, px, py, cell, visited ? PALETTE.walk : PALETTE.known, Math.max(1, cell * .13));
      if (!visited) {
        context.fillStyle = 'rgba(155,221,179,.15)';
        context.beginPath();
        context.arc(px + cell * .72, py + cell * .28, Math.max(.65, cell * .045), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  context.save();
  context.lineJoin = 'round';
  context.lineCap = 'round';
  for (let index = 1; index < game.trail.length; index++) {
    const from = game.trail[index - 1];
    const to = game.trail[index];
    if (to.break || !game.known.has(cellKey(from.x, from.y)) || !game.known.has(cellKey(to.x, to.y))) continue;
    const a = centerOf(from);
    const b = centerOf(to);
    context.strokeStyle = `rgba(212,226,160,${Math.max(.12, .52 - index / Math.max(1, game.trail.length) * .29)})`;
    context.lineWidth = Math.max(1, cell * .065);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
  }
  context.restore();

  const exitVisible = game.known.has(cellKey(maze.exit.x, maze.exit.y));
  const exit = centerOf(maze.exit);
  drawBeacon(context, exit.x, exit.y, cell, game.elapsed, exitVisible ? 1 : .24);

  if (!game.hasKey && game.known.has(cellKey(maze.key.x, maze.key.y))) {
    const key = centerOf(maze.key);
    context.save();
    context.translate(key.x, key.y);
    context.shadowColor = PALETTE.gold;
    context.shadowBlur = cell * .55;
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = Math.max(1.6, cell * .1);
    context.beginPath();
    context.arc(-cell * .045, -cell * .02, cell * .14, 0, Math.PI * 2);
    context.moveTo(cell * .08, cell * .03);
    context.lineTo(cell * .22, cell * .17);
    context.lineTo(cell * .15, cell * .23);
    context.moveTo(cell * .18, cell * .13);
    context.lineTo(cell * .24, cell * .07);
    context.stroke();
    context.restore();
  }

  for (const memory of maze.memories) {
    const memoryKey = cellKey(memory.x, memory.y);
    if (game.memories.has(memoryKey) || !game.known.has(memoryKey)) continue;
    const point = centerOf(memory);
    drawMemory(context, point.x, point.y, cell);
  }

  if (game.known.has(cellKey(maze.gate.x, maze.gate.y))) {
    const point = centerOf(maze.gate);
    drawGate(context, point.x, point.y, cell, game.gateOpen);
  }
  for (const portal of maze.portals) {
    if (!game.known.has(cellKey(portal.x, portal.y))) continue;
    const point = centerOf(portal);
    drawPortal(context, point.x, point.y, cell, game.elapsed);
  }
  for (const trap of maze.traps) {
    if (!game.known.has(cellKey(trap.x, trap.y))) continue;
    const point = centerOf(trap);
    drawVent(context, point.x, point.y, cell, (game.elapsed + trap.phase) % 4.8);
  }

  const actor = centerOf({ x: game.player.renderX, y: game.player.renderY });
  if (game.sonarActive) {
    context.save();
    const range = (cell * 2.2) + Math.sin(game.sonarAge * 2.8) * cell * .3;
    context.strokeStyle = `rgba(139,231,204,${Math.max(.08, .48 - game.sonarAge * .045)})`;
    context.lineWidth = Math.max(1.2, cell * .07);
    context.beginPath();
    context.arc(actor.x, actor.y, range, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
  drawPlayer(context, game, actor.x, actor.y, cell);

  if (game.notice.until > game.elapsed && game.mode === 'playing') {
    const text = game.notice.text;
    context.save();
    context.font = `500 ${Math.max(10, Math.min(13, width * .014))}px ui-sans-serif,system-ui,sans-serif`;
    const labelWidth = Math.min(width - 30, context.measureText(text).width + 26);
    const bx = (width - labelWidth) / 2;
    const by = height - 38;
    context.fillStyle = '#09130fe8';
    context.strokeStyle = game.notice.kind === 'coral' ? '#6e4640' : '#385243';
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(bx, by, labelWidth, 26, 5);
    context.fill();
    context.stroke();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = game.notice.kind === 'gold' ? PALETTE.gold : game.notice.kind === 'coral' ? PALETTE.coral : '#c1d8c5';
    context.fillText(text, width / 2, by + 13, labelWidth - 14);
    context.restore();
  }
  return { left, top, cell, width, height };
}

export function paintMinimap(canvas, game) {
  const surface = setCanvasSize(canvas);
  if (!surface) return;
  const { context, width, height } = surface;
  context.fillStyle = '#07120f';
  context.fillRect(0, 0, width, height);
  const maze = game.maze;
  const inset = 8;
  const cell = Math.min((width - inset * 2) / maze.width, (height - inset * 2) / maze.height);
  const left = (width - cell * maze.width) / 2;
  const top = (height - cell * maze.height) / 2;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!game.known.has(cellKey(x, y))) continue;
      const floor = isFloor(maze, x, y);
      const key = cellKey(x, y);
      context.fillStyle = !floor ? '#293d31' : game.visited.has(key) ? '#7da584' : '#426d54';
      context.fillRect(left + x * cell, top + y * cell, Math.max(.85, cell - .45), Math.max(.85, cell - .45));
    }
  }
  for (const memory of maze.memories) {
    if (game.memories.has(cellKey(memory.x, memory.y)) || !game.known.has(cellKey(memory.x, memory.y))) continue;
    context.fillStyle = PALETTE.mint;
    context.fillRect(left + (memory.x + .29) * cell, top + (memory.y + .29) * cell, cell * .4, cell * .4);
  }
  if (!game.gateOpen && game.known.has(cellKey(maze.gate.x, maze.gate.y))) {
    context.fillStyle = PALETTE.gold;
    context.fillRect(left + (maze.gate.x + .19) * cell, top + (maze.gate.y + .19) * cell, cell * .62, cell * .62);
  }
  if (game.known.has(cellKey(maze.exit.x, maze.exit.y))) {
    context.fillStyle = PALETTE.gold;
    context.fillRect(left + (maze.exit.x + .18) * cell, top + (maze.exit.y + .18) * cell, cell * .65, cell * .65);
  }
  context.save();
  context.fillStyle = '#f3f1cf';
  context.shadowColor = PALETTE.mint;
  context.shadowBlur = Math.max(3, cell * .9);
  context.beginPath();
  context.arc(left + (game.player.renderX + .5) * cell, top + (game.player.renderY + .5) * cell, Math.max(2, cell * .34), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function boardCellAt(point, layout, maze) {
  if (!layout || !point) return null;
  const x = Math.floor((point.x - layout.left) / layout.cell);
  const y = Math.floor((point.y - layout.top) / layout.cell);
  if (!isFloor(maze, x, y)) return null;
  return { x: clamp(x, 0, maze.width - 1), y: clamp(y, 0, maze.height - 1) };
}

export function samePosition(a, b) {
  return sameCell(a, b);
}
