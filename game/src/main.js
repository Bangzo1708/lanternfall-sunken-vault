'use strict';
/* Lanternfall — game state and the main loop. One run is three vaults:
   each has a golden key hidden off the direct route, gems worth detours,
   wardens on patrol, and a portal that only opens for the key-bearer.
   The clock and the step counter run the whole time. */

window.LF = window.LF || {};

LF.newGame = function newGame() {
  return {
    state: 'menu',
    difficulty: 'normal',
    levelIndex: 0,
    level: LF.LEVELS[0],
    seed: 20261212,
    rng: LF.makeRng(20261212),
    maze: null,
    view: null,
    start: { x: 0, y: 0 },
    exit: { x: 0, y: 0 },
    keyCell: { x: 0, y: 0 },
    hasKey: false,
    keyTaken: false,
    gems: [],
    gemsTaken: 0,
    torches: [],
    wardens: [],
    player: null,
    explored: null,
    exploredCount: 0,
    particles: LF.makeParticles(),
    floaters: [],
    elapsed: 0,
    steps: 0,
    score: 0,
    totalTime: 0,
    totalSteps: 0,
    totalGems: 0,
    totalGemsMax: 0,
    lastStars: 0,
    toast: '',
    toastTime: 0,
    flash: 0,
    keys: new Set(),
    mouse: { x: -100, y: -100 },
    bestTotal: Number(localStorage.getItem('lanternfall-best-total') || 0) || 0,
    shotMode: false,
  };
};

LF.startLevel = function startLevel(game, levelIndex, seed) {
  const level = LF.LEVELS[levelIndex];
  game.levelIndex = levelIndex;
  game.level = level;
  game.seed = seed;
  game.rng = LF.makeRng(seed * 7919 + levelIndex * 104729 + 17);
  game.maze = LF.generateMaze(level.cols, level.rows, game.rng, level.braid);
  game.start = { x: 0, y: level.rows - 1 };
  game.exit = { x: level.cols - 1, y: 0 };
  game.keyCell = LF.pickKeyCell(game.maze, game.start, game.exit, game.rng);
  game.hasKey = false;
  game.keyTaken = false;
  const gemCells = LF.scatterCells(
    game.maze, level.gems, game.rng,
    [game.start, game.exit, game.keyCell], 5, game.start,
  );
  game.gems = gemCells.map((c) => ({ x: c.x, y: c.y, taken: false }));
  game.gemsTaken = 0;
  const torchCells = LF.scatterCells(
    game.maze, Math.round(level.cols * 0.55), game.rng,
    [game.start, game.exit, game.keyCell, ...gemCells], 3, game.start,
  );
  game.torches = torchCells;
  const wardenCells = LF.scatterCells(
    game.maze, level.wardens, game.rng,
    [game.start, game.exit, game.keyCell], Math.floor(level.cols * 0.7), game.start,
  );
  const wardenSpeed = LF.DIFFICULTY[game.difficulty].wardenSpeed;
  game.wardens = wardenCells.map((c) => LF.makeWarden(c, wardenSpeed));
  game.player = LF.makePlayer(game.start);
  game.explored = new Uint8Array(level.cols * level.rows);
  game.exploredCount = 0;
  game.particles = LF.makeParticles();
  game.floaters = [];
  game.elapsed = 0;
  game.steps = 0;
  game.flash = 0;
  LF.layoutMaze(game);
  LF.revealAround(game, game.player.x, game.player.y, LF.lightRadius(game));
  game.state = 'playing';
  LF.showToast(game, level.name + ' — find the golden key!');
};

LF.beginRun = function beginRun(game) {
  LF.audio.ensure();
  LF.audio.startAmbient();
  game.score = 0;
  game.totalTime = 0;
  game.totalSteps = 0;
  game.totalGems = 0;
  game.totalGemsMax = 0;
  LF.startLevel(game, game.levelIndex, game.seed);
};

LF.nextLevel = function nextLevel(game) {
  LF.startLevel(game, Math.min(LF.LEVELS.length - 1, game.levelIndex + 1), game.seed);
};

LF.togglePause = function togglePause(game) {
  if (game.state === 'playing') game.state = 'paused';
  else if (game.state === 'paused') game.state = 'playing';
};

LF.showToast = function showToast(game, text) {
  game.toast = text;
  game.toastTime = 3.2;
};

LF.addFloater = function addFloater(game, x, y, text, colour) {
  game.floaters.push({ x, y, text, colour, age: 0 });
};

/* Lantern light reveals cells for the map; revealed cells stay revealed,
   dimmer, once the bearer walks away. */
LF.revealAround = function revealAround(game, cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let y = Math.floor(cy) - r; y <= Math.floor(cy) + r; y++) {
    for (let x = Math.floor(cx) - r; x <= Math.floor(cx) + r; x++) {
      if (!LF.inMaze(game.maze, x, y)) continue;
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > radius) continue;
      const idx = LF.cellIndex(game.maze, x, y);
      if (!game.explored[idx]) {
        game.explored[idx] = 1;
        game.exploredCount += 1;
      }
    }
  }
};

LF.tryFlare = function tryFlare(game) {
  if (game.state !== 'playing') return;
  const player = game.player;
  if (player.flareCooldown > 0) return;
  player.flareTime = 2.6;
  player.flareCooldown = 8;
  LF.audio.flare();
  LF.revealAround(game, player.x, player.y, LF.lightRadius(game) + 1.2);
  LF.spawnBurst(game.particles, player.x, player.y, '#ffe9a8', 26, 3.2);
};

LF.updatePlayer = function updatePlayer(game, dt) {
  const player = game.player;
  const move = LF.readMoveVector(game);
  const wantsSprint = game.keys.has('ShiftLeft') || game.keys.has('ShiftRight');
  player.sprinting = wantsSprint && player.stamina > 0.02 && (move.x !== 0 || move.y !== 0 || player.route);
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 0.32);
  else player.stamina = Math.min(1, player.stamina + dt * 0.2);
  const speed = player.sprinting ? 6.3 : 4.25;

  player.moving = false;
  if (move.x !== 0 || move.y !== 0) {
    player.route = null;
    LF.moveBody(game.maze, player, move.x * speed, move.y * speed, dt);
    if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
    player.moving = true;
  } else if (player.route) {
    player.moving = !LF.followRoute(game.maze, player, speed, dt);
    if (!player.moving) player.route = null;
  }
  if (player.moving) {
    player.walkPhase += dt * speed * 3.1;
    if (Math.random() < dt * 7) {
      game.particles.push({
        x: player.x + (Math.random() - 0.5) * 0.3,
        y: player.y + 0.35,
        vx: (Math.random() - 0.5) * 0.3,
        vy: -0.25 - Math.random() * 0.3,
        life: 0.7, age: 0, size: 0.03, colour: 'rgba(230,220,190,0.8)',
      });
    }
  }
  player.flareCooldown = Math.max(0, player.flareCooldown - dt);
  player.flareTime = Math.max(0, player.flareTime - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  const cell = LF.bodyCell(player);
  if (cell.x !== player.cellX || cell.y !== player.cellY) {
    player.cellX = cell.x;
    player.cellY = cell.y;
    game.steps += 1;
    LF.audio.step();
  }
  LF.revealAround(game, player.x, player.y, LF.lightRadius(game));
};

LF.checkPickups = function checkPickups(game) {
  const player = game.player;
  for (const gem of game.gems) {
    if (gem.taken) continue;
    if (Math.hypot(player.x - (gem.x + 0.5), player.y - (gem.y + 0.5)) < 0.55) {
      gem.taken = true;
      game.gemsTaken += 1;
      game.score += 100;
      LF.audio.gem();
      LF.spawnBurst(game.particles, gem.x + 0.5, gem.y + 0.5, '#57e6e0', 16, 2);
      LF.addFloater(game, gem.x + 0.5, gem.y, '+100', '#57e6e0');
    }
  }
  if (!game.hasKey && !game.keyTaken &&
      Math.hypot(player.x - (game.keyCell.x + 0.5), player.y - (game.keyCell.y + 0.5)) < 0.6) {
    game.hasKey = true;
    game.keyTaken = true;
    game.score += 250;
    LF.audio.key();
    LF.spawnBurst(game.particles, game.keyCell.x + 0.5, game.keyCell.y + 0.5, '#ffd166', 30, 2.6);
    LF.addFloater(game, game.keyCell.x + 0.5, game.keyCell.y, 'KEY! +250', '#ffd166');
    LF.showToast(game, 'Golden key found — the EXIT portal is open!');
    LF.revealAround(game, game.exit.x + 0.5, game.exit.y + 0.5, 1.6);
  }
  const atExit = Math.hypot(player.x - (game.exit.x + 0.5), player.y - (game.exit.y + 0.5)) < 0.55;
  if (atExit && game.hasKey) LF.finishLevel(game);
  else if (atExit && !game.hasKey && game.toastTime <= 0) {
    LF.audio.locked();
    LF.showToast(game, 'Locked! The portal wants the golden key.');
  }
};

LF.checkWardens = function checkWardens(game, dt) {
  const player = game.player;
  for (const warden of game.wardens) {
    const dist = LF.updateWarden(game, warden, dt);
    if (dist < 0.58 && player.invulnerable <= 0) {
      const penalty = LF.DIFFICULTY[game.difficulty].penalty;
      game.elapsed += penalty;
      game.flash = 1;
      player.x = game.start.x + 0.5;
      player.y = game.start.y + 0.5;
      player.cellX = game.start.x;
      player.cellY = game.start.y;
      player.route = null;
      player.invulnerable = 2.5;
      LF.audio.caught();
      LF.spawnBurst(game.particles, player.x, player.y, '#ff8a8a', 22, 2.4);
      LF.addFloater(game, player.x, player.y - 0.6, '+' + penalty + 's', '#ff8a8a');
      LF.showToast(game, 'Caught by a warden! Back to the start, +' + penalty + 's.');
      LF.revealAround(game, player.x, player.y, LF.lightRadius(game));
    }
  }
};

LF.finishLevel = function finishLevel(game) {
  const level = game.level;
  const timeBonus = Math.max(0, Math.round((level.parSeconds - game.elapsed) * 5));
  game.score += 500 + timeBonus;
  game.totalTime += game.elapsed;
  game.totalSteps += game.steps;
  game.totalGems += game.gemsTaken;
  game.totalGemsMax += game.gems.length;
  let stars = 1;
  if (game.elapsed <= level.parSeconds) stars += 1;
  if (game.gemsTaken >= Math.ceil(game.gems.length * 0.6)) stars += 1;
  game.lastStars = stars;
  LF.spawnBurst(game.particles, game.exit.x + 0.5, game.exit.y + 0.5, '#ffd166', 60, 3.6);
  if (game.levelIndex >= LF.LEVELS.length - 1) {
    game.state = 'victory';
    LF.audio.win();
    if (!game.bestTotal || game.totalTime < game.bestTotal) {
      game.bestTotal = game.totalTime;
      try { localStorage.setItem('lanternfall-best-total', String(game.bestTotal)); } catch (e) { /* private mode */ }
    }
  } else {
    game.state = 'clear';
    LF.audio.levelClear();
  }
};

LF.updateGame = function updateGame(game, dt) {
  game.toastTime = Math.max(0, game.toastTime - dt);
  game.flash = Math.max(0, game.flash - dt * 1.6);
  for (let i = game.floaters.length - 1; i >= 0; i--) {
    game.floaters[i].age += dt;
    if (game.floaters[i].age > 1.4) game.floaters.splice(i, 1);
  }
  LF.updateParticles(game.particles, dt);
  if (game.state !== 'playing') return;
  game.elapsed += dt;
  LF.updatePlayer(game, dt);
  LF.checkPickups(game);
  if (game.state === 'playing') LF.checkWardens(game, dt);
  /* ambient embers drifting up from the portal */
  if (Math.random() < dt * 9) {
    game.particles.push({
      x: game.exit.x + 0.5 + (Math.random() - 0.5) * 0.5,
      y: game.exit.y + 0.7,
      vx: (Math.random() - 0.5) * 0.2,
      vy: -0.7 - Math.random() * 0.5,
      life: 1.3, age: 0, size: 0.04, colour: '#ffd166',
    });
  }
};

LF.boot = function boot() {
  const canvas = document.getElementById('game');
  if (!canvas || !canvas.getContext) {
    document.body.classList.add('no-canvas');
    return;
  }
  const ctx = canvas.getContext('2d');
  const game = LF.newGame();
  LF.game = game;
  LF.attachInput(game, canvas);
  LF.startLevel(game, 0, game.seed);
  game.state = 'menu';
  const shot = LF.applyShotFromUrl(game);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) LF.updateGame(game, dt);
    else {
      game.toastTime = Math.max(0, game.toastTime - dt);
      LF.updateParticles(game.particles, dt);
    }
    LF.drawScene(ctx, game, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', LF.boot);
} else {
  LF.boot();
}
