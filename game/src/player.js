'use strict';
/* Lanternfall — bodies in the maze: the lantern-bearer, the wardens that
   patrol it, and the particle sparks both leave behind. Positions are in
   cell units (1 = one maze cell); the renderer scales to pixels. */

window.LF = window.LF || {};

LF.WALL_HALF = 0.085; /* half thickness of a wall, in cells */
LF.BODY_RADIUS = 0.30;

LF.makePlayer = function makePlayer(start) {
  return {
    x: start.x + 0.5,
    y: start.y + 0.5,
    cellX: start.x,
    cellY: start.y,
    facing: 1,
    walkPhase: 0,
    moving: false,
    sprinting: false,
    stamina: 1,
    flareCooldown: 0,
    flareTime: 0,
    invulnerable: 0,
    route: null,
    routeIndex: 0,
  };
};

LF.makeWarden = function makeWarden(cell, speed) {
  return {
    x: cell.x + 0.5,
    y: cell.y + 0.5,
    homeX: cell.x,
    homeY: cell.y,
    speed,
    route: null,
    routeIndex: 0,
    facing: 1,
    walkPhase: Math.random() * 6,
    alert: 0,
  };
};

/* Does a circle at (x, y) touch any wall segment of the nearby cells?
   Walls are thin rectangles centred on cell edges. */
LF.circleHitsWall = function circleHitsWall(maze, x, y, radius) {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const half = LF.WALL_HALF + radius;
  for (let gy = cy - 1; gy <= cy + 1; gy++) {
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      if (!LF.inMaze(maze, gx, gy)) {
        if (x < radius || y < radius || x > maze.cols - radius || y > maze.rows - radius) return true;
        continue;
      }
      const cell = maze.cells[LF.cellIndex(maze, gx, gy)];
      if (cell.n && Math.abs(y - gy) < half && x > gx - radius && x < gx + 1 + radius) return true;
      if (cell.s && Math.abs(y - (gy + 1)) < half && x > gx - radius && x < gx + 1 + radius) return true;
      if (cell.w && Math.abs(x - gx) < half && y > gy - radius && y < gy + 1 + radius) return true;
      if (cell.e && Math.abs(x - (gx + 1)) < half && y > gy - radius && y < gy + 1 + radius) return true;
    }
  }
  return false;
};

LF.bodyCell = function bodyCell(body) {
  return { x: Math.floor(body.x), y: Math.floor(body.y) };
};

/* Axis-separated movement: slide along walls instead of sticking to them. */
LF.moveBody = function moveBody(maze, body, vx, vy, dt) {
  const radius = LF.BODY_RADIUS;
  const nextX = body.x + vx * dt;
  if (!LF.circleHitsWall(maze, nextX, body.y, radius)) body.x = nextX;
  const nextY = body.y + vy * dt;
  if (!LF.circleHitsWall(maze, body.x, nextY, radius)) body.y = nextY;
  body.x = LF.clamp(body.x, radius, maze.cols - radius);
  body.y = LF.clamp(body.y, radius, maze.rows - radius);
};

/* Steer a body along a BFS route of cells. Returns true on arrival. */
LF.followRoute = function followRoute(maze, body, speed, dt) {
  if (!body.route || body.routeIndex >= body.route.length) return true;
  const target = body.route[body.routeIndex];
  const tx = target.x + 0.5;
  const ty = target.y + 0.5;
  const dx = tx - body.x;
  const dy = ty - body.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.07) {
    body.routeIndex += 1;
    return body.routeIndex >= body.route.length;
  }
  const vx = (dx / dist) * speed;
  const vy = (dy / dist) * speed;
  LF.moveBody(maze, body, vx, vy, dt);
  if (Math.abs(dx) > 0.05) body.facing = dx > 0 ? 1 : -1;
  body.walkPhase += dt * speed * 3.4;
  return false;
};

/* Wardens patrol between far cells; if the bearer comes within sight
   (same corridor stretch, short BFS distance) they give chase. */
LF.updateWarden = function updateWarden(game, warden, dt) {
  const maze = game.maze;
  const player = game.player;
  const wCell = { x: Math.floor(warden.x), y: Math.floor(warden.y) };
  const pCell = { x: Math.floor(player.x), y: Math.floor(player.y) };
  const distToPlayer = Math.hypot(player.x - warden.x, player.y - warden.y);

  warden.alert = Math.max(0, warden.alert - dt);
  let speed = warden.speed;
  if (distToPlayer < 3.4 && player.invulnerable <= 0) {
    const chase = LF.bfsPath(maze, wCell.x, wCell.y, pCell.x, pCell.y);
    if (chase && chase.length <= 6) {
      warden.route = chase;
      warden.routeIndex = 1;
      speed = warden.speed * 1.28;
      if (warden.alert <= 0) {
        warden.alert = 1.6;
        LF.audio.warn();
      }
    }
  }
  if (!warden.route || warden.routeIndex >= warden.route.length) {
    const far = LF.scatterCells(
      maze, 1, game.rng,
      [{ x: wCell.x, y: wCell.y }, pCell], 6, wCell,
    );
    const target = far[0] || { x: warden.homeX, y: warden.homeY };
    warden.route = LF.bfsPath(maze, wCell.x, wCell.y, target.x, target.y);
    warden.routeIndex = 1;
  }
  LF.followRoute(maze, warden, speed, dt);
  return distToPlayer;
};

/* --- particles: dust motes, pickup sparkles, portal embers, flare ring */
LF.makeParticles = function makeParticles() {
  return [];
};

LF.spawnBurst = function spawnBurst(particles, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = (0.25 + Math.random() * 0.75) * (speed || 1.6);
    particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 0.5,
      life: 0.55 + Math.random() * 0.6,
      age: 0,
      size: 0.035 + Math.random() * 0.05,
      colour,
    });
  }
};

LF.updateParticles = function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy = p.vy * 0.92 - 0.35 * dt;
  }
};
