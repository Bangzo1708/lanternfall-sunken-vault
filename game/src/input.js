'use strict';
/* Lanternfall — keyboard and mouse. WASD/arrows steer directly and cancel
   any click-route; clicking a corridor sets a BFS route the bearer walks
   (the dashed gold line); clicking panel/overlay buttons presses them. */

window.LF = window.LF || {};

LF.KEY_DIRS = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

LF.attachInput = function attachInput(game, canvas) {
  game.keys = new Set();
  game.mouse = { x: -100, y: -100 };

  window.addEventListener('keydown', (event) => {
    if (LF.KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    game.keys.add(event.code);
    LF.audio.ensure();
    if (event.code === 'Space') LF.tryFlare(game);
    if (event.code === 'KeyM') LF.audio.toggleMute();
    if (event.code === 'KeyP' || event.code === 'Escape') LF.togglePause(game);
    if (event.code === 'KeyR' && (game.state === 'playing' || game.state === 'paused')) {
      LF.startLevel(game, game.levelIndex, game.seed);
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      if (game.state === 'menu') LF.beginRun(game);
      else if (game.state === 'clear') LF.nextLevel(game);
      else if (game.state === 'victory') LF.beginRun(game);
    }
  });
  window.addEventListener('keyup', (event) => game.keys.delete(event.code));
  window.addEventListener('blur', () => game.keys.clear());

  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LF.STAGE_W,
      y: ((event.clientY - rect.top) / rect.height) * LF.STAGE_H,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    game.mouse = toStage(event);
  });

  canvas.addEventListener('mousedown', (event) => {
    LF.audio.ensure();
    const pos = toStage(event);
    game.mouse = pos;
    const button = (LF.buttons || []).find(
      (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h,
    );
    if (button) {
      LF.pressButton(game, button.id);
      return;
    }
    if (game.state !== 'playing') return;
    const cell = LF.stageToCell(game, pos.x, pos.y);
    if (cell) {
      LF.orderWalkTo(game, cell.x, cell.y);
      return;
    }
    /* clicking the side map orders the bearer to that cell, too */
    const box = LF.minimapBox;
    if (box && pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y && pos.y <= box.y + box.h) {
      const mx = Math.floor((pos.x - box.x) / box.cell);
      const my = Math.floor((pos.y - box.y) / box.cell);
      if (LF.inMaze(game.maze, mx, my)) LF.orderWalkTo(game, mx, my);
    }
  });
};

LF.stageToCell = function stageToCell(game, px, py) {
  const view = game.view;
  const cx = Math.floor((px - view.ox) / view.tile);
  const cy = Math.floor((py - view.oy) / view.tile);
  if (!LF.inMaze(game.maze, cx, cy)) return null;
  return { x: cx, y: cy };
};

/* Click-to-walk: route through the maze; clicking the exit or the key
   works too, the bearer just stops at a locked portal. */
LF.orderWalkTo = function orderWalkTo(game, tx, ty) {
  const player = game.player;
  const sx = Math.floor(player.x);
  const sy = Math.floor(player.y);
  const route = LF.bfsPath(game.maze, sx, sy, tx, ty);
  if (!route || route.length < 2) return;
  player.route = route;
  player.routeIndex = 1;
  LF.audio.click();
  LF.spawnBurst(game.particles, tx + 0.5, ty + 0.5, '#ffd166', 8, 1.1);
};

LF.readMoveVector = function readMoveVector(game) {
  let x = 0;
  let y = 0;
  for (const code of game.keys) {
    const dir = LF.KEY_DIRS[code];
    if (dir) {
      x += dir.x;
      y += dir.y;
    }
  }
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
};

LF.pressButton = function pressButton(game, id) {
  LF.audio.click();
  if (id.startsWith('diff:')) {
    game.difficulty = id.slice(5);
    LF.startLevel(game, game.levelIndex, game.seed);
    game.state = 'menu';
  } else if (id.startsWith('level:')) {
    game.levelIndex = Number(id.slice(6));
    LF.startLevel(game, game.levelIndex, game.seed);
    game.state = 'menu';
  } else if (id === 'start' || id === 'again') {
    LF.beginRun(game);
  } else if (id === 'next') {
    LF.nextLevel(game);
  } else if (id === 'pause' || id === 'resume') {
    LF.togglePause(game);
  } else if (id === 'restart') {
    if (game.state === 'menu') LF.beginRun(game);
    else LF.startLevel(game, game.levelIndex, game.seed);
  } else if (id === 'menu') {
    LF.startLevel(game, game.levelIndex, game.seed);
    game.state = 'menu';
  } else if (id === 'mute') {
    LF.audio.toggleMute();
  }
};
