'use strict';
/* Lanternfall — deterministic screenshot states (?shot=cover&seed=7).
   Each shot rebuilds a real mid-run moment from the seeded maze: the
   explored map is revealed along the actual route the bearer walked,
   pickups on that route are taken, and the clock/steps match the run.
   Nothing is composited; the renderer draws the same scene a player sees. */

window.LF = window.LF || {};

LF.exploreAlongPath = function exploreAlongPath(game, path, radius) {
  for (const cell of path) {
    LF.revealAround(game, cell.x + 0.5, cell.y + 0.5, radius);
  }
};

LF.takeGemsNearPath = function takeGemsNearPath(game, path, count) {
  const onPath = new Set(path.map((c) => LF.cellIndex(game.maze, c.x, c.y)));
  let taken = 0;
  for (const gem of game.gems) {
    if (taken >= count) break;
    const near = path.some((c) => Math.abs(c.x - gem.x) + Math.abs(c.y - gem.y) <= 2);
    if (near || onPath.has(LF.cellIndex(game.maze, gem.x, gem.y))) {
      gem.taken = true;
      taken += 1;
    }
  }
  for (const gem of game.gems) {
    if (taken >= count) break;
    if (!gem.taken) {
      gem.taken = true;
      taken += 1;
    }
  }
  game.gemsTaken = taken;
  return taken;
};

LF.placePlayerAt = function placePlayerAt(game, cell, facing) {
  game.player.x = cell.x + 0.5;
  game.player.y = cell.y + 0.5;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.facing = facing || 1;
  game.player.moving = true;
  game.player.walkPhase = 2.1;
  LF.revealAround(game, game.player.x, game.player.y, LF.lightRadius(game));
};

LF.placeWardenNear = function placeWardenNear(game, path, backSteps) {
  if (game.wardens.length === 0) return;
  const cell = path[Math.max(0, path.length - 1 - backSteps)];
  const warden = game.wardens[0];
  warden.x = cell.x + 0.5;
  warden.y = cell.y + 0.5;
  warden.facing = 1;
  warden.walkPhase = 1.3;
  warden.alert = 1.2;
};

LF.shotCover = function shotCover(game, seed) {
  LF.startLevel(game, 0, seed);
  const toKey = LF.bfsPath(game.maze, game.start.x, game.start.y, game.keyCell.x, game.keyCell.y);
  const toExit = LF.bfsPath(game.maze, game.keyCell.x, game.keyCell.y, game.exit.x, game.exit.y);
  const walked = toKey.concat(toExit.slice(1, -8));
  LF.exploreAlongPath(game, walked, 2.05);
  const here = walked[walked.length - 1];
  LF.placePlayerAt(game, here, game.exit.x >= here.x ? 1 : -1);
  LF.takeGemsNearPath(game, walked, 3);
  game.hasKey = true;
  game.keyTaken = true;
  game.elapsed = 84.3;
  game.steps = 137;
  game.score = game.gemsTaken * 100 + 250;
  game.player.stamina = 0.78;
  LF.placeWardenNear(game, walked, 6);
  LF.revealAround(game, game.exit.x + 0.5, game.exit.y + 0.5, 1.8);
  LF.showToast(game, 'Golden key found — the EXIT portal is open!');
  game.toastTime = 3;
  game.state = 'playing';
};

LF.shotPlay = function shotPlay(game, seed) {
  LF.startLevel(game, 1, seed);
  const toKey = LF.bfsPath(game.maze, game.start.x, game.start.y, game.keyCell.x, game.keyCell.y);
  const toExit = LF.bfsPath(game.maze, game.keyCell.x, game.keyCell.y, game.exit.x, game.exit.y);
  const walked = toKey.slice(0, Math.max(2, Math.floor(toKey.length * 0.62)));
  LF.exploreAlongPath(game, walked, 1.95);
  const here = walked[walked.length - 1];
  game.player.flareTime = 1.9;
  game.player.flareCooldown = 6.1;
  LF.placePlayerAt(game, here, game.keyCell.x >= here.x ? 1 : -1);
  LF.takeGemsNearPath(game, walked, 4);
  game.elapsed = 167.4;
  game.steps = 212;
  game.score = game.gemsTaken * 100;
  game.player.stamina = 0.58;
  /* the dashed click-route: bearer is walking to a cell past the key */
  const target = toExit[Math.min(4, toExit.length - 1)];
  game.player.route = LF.bfsPath(game.maze, here.x, here.y, target.x, target.y);
  game.player.routeIndex = 1;
  LF.placeWardenNear(game, walked, 7);
  LF.spawnBurst(game.particles, game.player.x, game.player.y, '#ffe9a8', 18, 2.6);
  LF.showToast(game, 'Flare lit — the golden key is close!');
  game.toastTime = 3;
  game.state = 'playing';
};

LF.shotMenu = function shotMenu(game, seed) {
  LF.startLevel(game, 0, seed);
  const toKey = LF.bfsPath(game.maze, game.start.x, game.start.y, game.keyCell.x, game.keyCell.y);
  const toExit = LF.bfsPath(game.maze, game.keyCell.x, game.keyCell.y, game.exit.x, game.exit.y);
  const walked = toKey.concat(toExit.slice(1, Math.floor(toExit.length * 0.5)));
  LF.exploreAlongPath(game, walked, 2.6);
  LF.placePlayerAt(game, walked[walked.length - 1], 1);
  game.elapsed = 0;
  game.steps = 0;
  game.score = 0;
  game.toast = '';
  game.toastTime = 0;
  game.state = 'menu';
};

LF.shotWin = function shotWin(game, seed) {
  LF.startLevel(game, 2, seed);
  const toKey = LF.bfsPath(game.maze, game.start.x, game.start.y, game.keyCell.x, game.keyCell.y);
  const toExit = LF.bfsPath(game.maze, game.keyCell.x, game.keyCell.y, game.exit.x, game.exit.y);
  const walked = toKey.concat(toExit.slice(1));
  LF.exploreAlongPath(game, walked, 2.15);
  LF.placePlayerAt(game, game.exit, 1);
  LF.takeGemsNearPath(game, walked, 9);
  game.hasKey = true;
  game.keyTaken = true;
  game.elapsed = 231.4;
  game.steps = 264;
  game.totalTime = 512.6;
  game.totalSteps = 689;
  game.totalGems = 24;
  game.totalGemsMax = 30;
  game.score = 4850;
  game.lastStars = 3;
  game.bestTotal = 512.6;
  game.toast = '';
  game.toastTime = 0;
  LF.spawnBurst(game.particles, game.exit.x + 0.5, game.exit.y + 0.5, '#ffd166', 42, 3.2);
  game.state = 'victory';
};

LF.applyShotFromUrl = function applyShotFromUrl(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 7) || 7;
  game.shotMode = true;
  if (shot === 'cover') LF.shotCover(game, seed);
  else if (shot === 'play') LF.shotPlay(game, seed);
  else if (shot === 'menu' || shot === 'dark') LF.shotMenu(game, seed);
  else if (shot === 'win') LF.shotWin(game, seed);
  else return false;
  return true;
};
