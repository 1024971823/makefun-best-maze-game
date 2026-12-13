import { CHAMBERS, generateMaze, findRoute, cellKey, sameCell, isFloor } from './maze-generation.js';

export class Expedition {
  constructor(seed = '0417') {
    this.seed = seed; this.completed = []; this.listeners = []; this.loadChamber(0); this.mode = 'title';
  }
  onEvent(listener) { this.listeners.push(listener); }
  emit(type, detail = {}) { for (const listener of this.listeners) listener({ type, ...detail }); }
  loadChamber(level) {
    this.level = level; this.maze = generateMaze(this.seed, level);
    this.player = { ...this.maze.start, renderX: this.maze.start.x, renderY: this.maze.start.y, facing: 1 };
    this.known = new Set(); this.visited = new Set(); this.trail = [{ ...this.maze.start }];
    this.memories = new Set(); this.hasKey = false; this.gateOpen = false;
    this.elapsed = 0; this.penalty = 0; this.steps = 0; this.tideHits = 0;
    this.sonarCharges = this.maze.sonar; this.sonarUntil = 0; this.sonarAge = 99;
    this.slowUntil = 0; this.portalCooldown = 0; this.trapCooldown = 0;
    this.motion = null; this.route = []; this.routeGoal = null; this.bufferedDirection = null; this.bufferExpires = 0; this.result = null;
    this.notice = { text: 'Find the brass key. Follow your curiosity.', kind: 'info', until: 5 };
    this.revealAround(this.player); this.visited.add(cellKey(this.player.x, this.player.y));
    this.mode = 'playing'; this.emit('chamber');
  }
  start(seed = this.seed) { this.seed = String(seed).slice(0, 24) || '0417'; this.completed = []; this.loadChamber(0); }
  restart() { this.loadChamber(this.level); }
  pause() { if (this.mode === 'playing') { this.mode = 'paused'; this.emit('pause'); } else if (this.mode === 'paused') { this.mode = 'playing'; this.emit('resume'); } }
  revealAround(point, radius = 3.8) {
    for (let y = Math.max(0, point.y - 4); y < Math.min(this.maze.height, point.y + 5); y++) {
      for (let x = Math.max(0, point.x - 4); x < Math.min(this.maze.width, point.x + 5); x++) {
        if (Math.hypot(x - point.x, y - point.y) <= radius) this.known.add(cellKey(x, y));
      }
    }
  }
  get mappedCount() { let n = 0; for (const key of this.known) { const [x, y] = key.split(',').map(Number); if (isFloor(this.maze, x, y)) n++; } return n; }
  get explored() { return Math.round(this.mappedCount / this.maze.floorCount * 100); }
  get time() { return this.elapsed + this.penalty; }
  get sonarActive() { return this.elapsed < this.sonarUntil; }
  get target() { return this.hasKey ? this.maze.exit : this.maze.key; }
  tell(text, kind = 'info', seconds = 3.5) { this.notice = { text, kind, until: this.elapsed + seconds }; }
  walk(dx, dy) {
    if (this.mode !== 'playing' || this.motion) return false;
    const x = this.player.x + dx, y = this.player.y + dy;
    this.player.facing = dx > 0 ? 1 : dy > 0 ? 2 : dx < 0 ? 3 : 0;
    if (!isFloor(this.maze, x, y)) return false;
    if (sameCell({ x, y }, this.maze.gate) && !this.gateOpen) {
      if (!this.hasKey) { this.tell('The sluice is sealed. Find the brass key.', 'gold'); this.emit('locked'); this.route = []; return false; }
      this.gateOpen = true; this.tell('Sluice unlocked. The exit beacon is calling.', 'gold'); this.emit('unlock', { x, y });
    }
    this.motion = { fromX: this.player.x, fromY: this.player.y, x, y, progress: 0, duration: this.elapsed < this.slowUntil ? .24 : .115 };
    return true;
  }
  navigateTo(target) {
    if (this.mode !== 'playing' || !isFloor(this.maze, target.x, target.y)) return false;
    if (!this.known.has(cellKey(target.x, target.y)) && !this.sonarActive) { this.tell('Uncharted water. Get closer, or send a sonar pulse.'); return false; }
    const start = this.motion ? { x: this.motion.x, y: this.motion.y } : this.player;
    const route = findRoute(this.maze, start, target, { blocked: this.hasKey ? null : this.maze.gate, allowed: p => this.sonarActive || this.known.has(cellKey(p.x, p.y)) });
    if (!route.length) { this.tell('No charted route. Explore a connecting corridor.'); return false; }
    this.route = route.slice(1); this.routeGoal = target; this.emit('route'); return true;
  }
  sonar() {
    if (this.mode !== 'playing') return;
    if (!this.sonarCharges) { this.tell('No sonar charges left. Trust your map.'); return; }
    this.sonarCharges--; this.sonarUntil = this.elapsed + 7; this.sonarAge = 0;
    this.tell('SONAR · passages revealed for 7 seconds', 'cyan', 7); this.emit('sonar');
  }
  fold() {
    if (this.mode !== 'playing' || this.motion || this.elapsed < this.portalCooldown) return;
    const index = this.maze.portals.findIndex(p => sameCell(p, this.player));
    if (index < 0) { this.tell('Stand on a violet fold anchor, then press E.'); return; }
    const destination = this.maze.portals[1 - index];
    this.emit('fold', { x: this.player.x, y: this.player.y });
    Object.assign(this.player, destination, { renderX: destination.x, renderY: destination.y });
    this.route = []; this.portalCooldown = this.elapsed + .8; this.steps++;
    this.trail.push({ ...destination, break: true }); this.arrive();
    this.tell('Space folded. A different way through.', 'violet'); this.emit('fold', destination);
  }
  tideState(trap) { const phase = (this.elapsed + trap.phase) % 4.8; return phase < 2.45 ? 'safe' : phase < 3.3 ? 'warning' : 'active'; }
  checkTide() {
    if (this.elapsed < this.trapCooldown) return;
    const trap = this.maze.traps.find(t => sameCell(t, this.player) && this.tideState(t) === 'active');
    if (!trap) return;
    this.penalty += 6; this.tideHits++; this.trapCooldown = this.elapsed + 3; this.slowUntil = this.elapsed + 2.4;
    this.tell('TIDE SURGE · +6 seconds. Wait for the blue lull.', 'coral', 4); this.emit('tide', this.player);
  }
  arrive() {
    const key = cellKey(this.player.x, this.player.y);
    this.steps++; this.visited.add(key); this.trail.push({ x: this.player.x, y: this.player.y }); this.revealAround(this.player);
    if (sameCell(this.player, this.maze.key) && !this.hasKey) {
      this.hasKey = true; this.tell('Brass key found. Unlock the gold sluice.', 'gold'); this.emit('key', this.player);
    }
    if (this.maze.memories.some(p => sameCell(p, this.player)) && !this.memories.has(key)) {
      this.memories.add(key); this.tell(`Memory recovered · ${this.memories.size} / ${this.maze.memories.length}`, 'cyan'); this.emit('memory', this.player);
    }
    this.checkTide(); this.emit('step', this.player);
    if (this.maze.portals.some(p => sameCell(p, this.player))) this.tell('FOLD ANCHOR · press E to cross the archive', 'violet');
    if (sameCell(this.player, this.maze.exit)) this.finishChamber();
  }
  update(dt, direction = null) {
    if (this.mode !== 'playing') return;
    this.elapsed += dt; this.sonarAge += dt;
    if (direction) {
      this.bufferedDirection = direction;
      this.bufferExpires = this.elapsed + .2;
    }
    if (this.motion) {
      const m = this.motion; m.progress = Math.min(1, m.progress + dt / m.duration);
      const t = m.progress * m.progress * (3 - 2 * m.progress);
      this.player.renderX = m.fromX + (m.x - m.fromX) * t; this.player.renderY = m.fromY + (m.y - m.fromY) * t;
      if (m.progress === 1) { this.player.x = m.x; this.player.y = m.y; this.motion = null; this.arrive(); }
    }
    if (this.mode !== 'playing') return;
    this.checkTide();
    const bufferedDirection = this.elapsed <= this.bufferExpires ? this.bufferedDirection : null;
    if (bufferedDirection) {
      this.route = []; this.routeGoal = null;
      if (!this.motion) {
        const started = this.walk(bufferedDirection.x, bufferedDirection.y);
        this.bufferedDirection = null;
        if (!started) this.route = [];
      }
    } else if (!this.motion && this.route.length) {
      const next = this.route.shift();
      if (!this.walk(next.x - this.player.x, next.y - this.player.y)) this.route = [];
    }
  }
  finishChamber() {
    const fraction = this.memories.size / this.maze.memories.length;
    const efficiency = Math.min(1, this.maze.par / Math.max(1, this.steps));
    const score = Math.max(0, Math.round(1000 + fraction * 1600 + efficiency * 900 + this.explored * 5 - this.time * 2 - this.tideHits * 90));
    const rank = fraction >= .85 && this.tideHits <= 1 ? 'S' : fraction >= .5 ? 'A' : 'B';
    this.result = { level: this.level, time: this.time, steps: this.steps, memories: this.memories.size, totalMemories: this.maze.memories.length, explored: this.explored, score, rank, tideHits: this.tideHits };
    this.completed.push(this.result); this.mode = 'won'; this.route = []; this.emit('win', this.maze.exit);
  }
  nextChamber() {
    if (this.level + 1 >= CHAMBERS.length) { this.mode = 'complete'; this.emit('complete'); }
    else this.loadChamber(this.level + 1);
  }
}

export function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
