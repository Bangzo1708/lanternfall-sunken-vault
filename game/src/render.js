'use strict';
/* Lanternfall — all drawing. Layout: a 1280x800 stage, HUD strip on top,
   the maze on the left, and a side panel with the filling map, objective,
   stamina/flare bars and controls. The whole maze always fits the stage;
   darkness, not camera cropping, is what hides it. */

window.LF = window.LF || {};

LF.STAGE_W = 1280;
LF.STAGE_H = 800;
LF.HUD_H = 74;
LF.PLAY = { x: 14, y: 88, w: 900, h: 698 };
LF.PANEL = { x: 928, y: 88, w: 338, h: 698 };

LF.layoutMaze = function layoutMaze(game) {
  const cols = game.maze.cols;
  const rows = game.maze.rows;
  const tile = Math.min(LF.PLAY.w / cols, LF.PLAY.h / rows);
  game.view = {
    tile,
    ox: LF.PLAY.x + (LF.PLAY.w - tile * cols) / 2,
    oy: LF.PLAY.y + (LF.PLAY.h - tile * rows) / 2,
  };
  return game.view;
};

LF.cellToPx = function cellToPx(game, cx, cy) {
  return { x: game.view.ox + cx * game.view.tile, y: game.view.oy + cy * game.view.tile };
};

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
LF.roundRect = roundRect;

function drawText(ctx, text, x, y, size, colour, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}
LF.drawText = drawText;

function drawStar(ctx, x, y, r, colour, filled) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = colour;
    ctx.fill();
  } else {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
LF.drawStar = drawStar;

function drawKeyIcon(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath();
  ctx.arc(-size * 0.32, 0, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.05, 0);
  ctx.lineTo(size * 0.55, 0);
  ctx.stroke();
  ctx.fillRect(size * 0.3, 0, size * 0.14, size * 0.3);
  ctx.fillRect(size * 0.5, 0, size * 0.14, size * 0.38);
  ctx.restore();
}
LF.drawKeyIcon = drawKeyIcon;

function drawGemIcon(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.55);
  ctx.lineTo(size * 0.42, -size * 0.1);
  ctx.lineTo(0, size * 0.6);
  ctx.lineTo(-size * 0.42, -size * 0.1);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, -size * 0.1);
  ctx.lineTo(size * 0.42, -size * 0.1);
  ctx.lineTo(0, size * 0.6);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();
  ctx.restore();
}
LF.drawGemIcon = drawGemIcon;

/* ---------------------------------------------------------------- scene */
LF.drawScene = function drawScene(ctx, game, t) {
  const theme = game.level.theme;
  LF.buttons = [];
  ctx.fillStyle = theme.page;
  ctx.fillRect(0, 0, LF.STAGE_W, LF.STAGE_H);
  LF.drawMazeWorld(ctx, game, t);
  LF.drawPanel(ctx, game, t);
  LF.drawHud(ctx, game, t);
  if (game.state === 'menu') LF.drawMenu(ctx, game, t);
  else if (game.state === 'paused') LF.drawPause(ctx, game, t);
  else if (game.state === 'clear') LF.drawLevelClear(ctx, game, t);
  else if (game.state === 'victory') LF.drawVictory(ctx, game, t);
};

LF.drawHud = function drawHud(ctx, game) {
  const theme = game.level.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, LF.HUD_H);
  grad.addColorStop(0, '#10262c');
  grad.addColorStop(1, '#08161b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LF.STAGE_W, LF.HUD_H);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, LF.HUD_H - 3, LF.STAGE_W, 3);

  drawText(ctx, 'LANTERNFALL', 22, 26, 21, theme.accent, 'left', 900);
  drawText(ctx, game.level.name.toUpperCase(), 22, 52, 14, '#cfe8e2', 'left', 700);

  const items = [
    { label: 'TIME', value: LF.formatTime(game.elapsed), x: 330 },
    { label: 'STEPS', value: String(game.steps), x: 540 },
    { label: 'LEVEL', value: (game.levelIndex + 1) + ' / 3', x: 700 },
    { label: 'SCORE', value: String(game.score), x: 1085 },
  ];
  for (const item of items) {
    drawText(ctx, item.label, item.x, 22, 14, '#9fc6bf', 'center', 800);
    drawText(ctx, item.value, item.x, 52, 32, '#fff6dd', 'center', 900);
  }
  /* gems + key status */
  drawText(ctx, 'GEMS', 855, 22, 14, '#9fc6bf', 'center', 800);
  drawGemIcon(ctx, 822, 52, 26, '#57e6e0');
  drawText(ctx, game.gemsTaken + ' / ' + game.gems.length, 878, 52, 30, '#fff6dd', 'center', 900);
  drawText(ctx, 'KEY', 985, 22, 14, '#9fc6bf', 'center', 800);
  drawKeyIcon(ctx, 985, 52, 34, game.hasKey ? '#ffd166' : 'rgba(180,190,195,0.35)');
  if (game.hasKey) drawText(ctx, 'GOT IT', 985, 52 + 0, 1, 'rgba(0,0,0,0)', 'center', 800);
};

/* ------------------------------------------------------------- maze world */
LF.drawMazeWorld = function drawMazeWorld(ctx, game, t) {
  const theme = game.level.theme;
  const view = game.view;
  const maze = game.maze;
  /* frame + floor slab */
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, LF.PLAY.x - 4, LF.PLAY.y - 4, LF.PLAY.w + 8, LF.PLAY.h + 8, 14);
  ctx.fill();
  ctx.save();
  roundRect(ctx, view.ox - 6, view.oy - 6, view.tile * maze.cols + 12, view.tile * maze.rows + 12, 10);
  ctx.clip();
  LF.drawFloorTiles(ctx, game);
  LF.drawRouteLine(ctx, game, t);
  LF.drawPickups(ctx, game, t);
  LF.drawWalls(ctx, game);
  LF.drawTorches(ctx, game, t);
  LF.drawPortal(ctx, game, t);
  for (const warden of game.wardens) LF.drawWardenFigure(ctx, game, warden, t);
  LF.drawPlayerFigure(ctx, game, t);
  LF.drawParticles(ctx, game);
  LF.drawDarkness(ctx, game, t);
  LF.drawLanternGlow(ctx, game, t);
  ctx.restore();
  ctx.strokeStyle = theme.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, view.ox - 6, view.oy - 6, view.tile * maze.cols + 12, view.tile * maze.rows + 12, 10);
  ctx.stroke();
  LF.drawExitArrow(ctx, game, t);
  LF.drawToast(ctx, game);
  LF.drawFloaters(ctx, game);
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(220,40,40,' + (game.flash * 0.35).toFixed(3) + ')';
    ctx.fillRect(LF.PLAY.x, LF.PLAY.y, LF.PLAY.w, LF.PLAY.h);
  }
};

LF.drawFloorTiles = function drawFloorTiles(ctx, game) {
  const theme = game.level.theme;
  const view = game.view;
  const tile = view.tile;
  for (let y = 0; y < game.maze.rows; y++) {
    for (let x = 0; x < game.maze.cols; x++) {
      const px = view.ox + x * tile;
      const py = view.oy + y * tile;
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(px, py, tile + 1, tile + 1);
      /* stone speckles + the odd crack, stable per cell */
      const h1 = LF.cellHash(x, y, 3);
      const h2 = LF.cellHash(x, y, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(px + h1 * tile * 0.8, py + h2 * tile * 0.8, Math.max(2, tile * 0.06), Math.max(2, tile * 0.06));
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(px + h2 * tile * 0.75, py + h1 * tile * 0.75, Math.max(2, tile * 0.09), Math.max(2, tile * 0.05));
      ctx.strokeStyle = theme.floorEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
    }
  }
  /* start pad */
  const start = LF.cellToPx(game, game.start.x + 0.5, game.start.y + 0.5);
  ctx.strokeStyle = 'rgba(255,246,221,0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(start.x, start.y, tile * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
};

LF.drawWalls = function drawWalls(ctx, game) {
  const theme = game.level.theme;
  const view = game.view;
  const tile = view.tile;
  const thick = Math.max(5, tile * LF.WALL_HALF * 2);
  const lift = Math.max(3, tile * 0.13);
  const segments = [];
  for (const cell of game.maze.cells) {
    const px = view.ox + cell.x * tile;
    const py = view.oy + cell.y * tile;
    if (cell.n) segments.push({ x: px - thick / 2, y: py - thick / 2, w: tile + thick, h: thick });
    if (cell.w) segments.push({ x: px - thick / 2, y: py - thick / 2, w: thick, h: tile + thick });
    if (cell.y === game.maze.rows - 1 && cell.s) {
      segments.push({ x: px - thick / 2, y: py + tile - thick / 2, w: tile + thick, h: thick });
    }
    if (cell.x === game.maze.cols - 1 && cell.e) {
      segments.push({ x: px + tile - thick / 2, y: py - thick / 2, w: thick, h: tile + thick });
    }
  }
  /* drop shadow, side face, then the lit top */
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  for (const s of segments) ctx.fillRect(s.x + 3, s.y + lift + 3, s.w, s.h);
  ctx.fillStyle = theme.wallSide;
  for (const s of segments) ctx.fillRect(s.x, s.y + lift, s.w, s.h);
  ctx.fillStyle = theme.wallFace;
  for (const s of segments) ctx.fillRect(s.x, s.y + lift * 0.45, s.w, s.h);
  ctx.fillStyle = theme.wallTop;
  for (const s of segments) {
    roundRect(ctx, s.x, s.y - lift * 0.55, s.w, s.h, Math.min(4, thick / 2));
    ctx.fill();
  }
  ctx.strokeStyle = theme.wallLine;
  ctx.lineWidth = 1.4;
  for (const s of segments) {
    ctx.beginPath();
    ctx.moveTo(s.x + 1, s.y - lift * 0.55 + 1);
    ctx.lineTo(s.x + s.w - 1, s.y - lift * 0.55 + 1);
    ctx.stroke();
  }
};

LF.lightRadius = function lightRadius(game) {
  const base = LF.DIFFICULTY[game.difficulty].lantern;
  return base + (game.player.flareTime > 0 ? 3.4 : 0);
};

LF.drawDarkness = function drawDarkness(ctx, game, t) {
  const view = game.view;
  const tile = view.tile;
  const radius = LF.lightRadius(game);
  const px = game.player.x;
  const py = game.player.y;
  const flicker = Math.sin(t * 9.3) * 0.05 + Math.sin(t * 23.7) * 0.03;
  for (let y = 0; y < game.maze.rows; y++) {
    for (let x = 0; x < game.maze.cols; x++) {
      const idx = LF.cellIndex(game.maze, x, y);
      const dist = Math.hypot(x + 0.5 - px, y + 0.5 - py);
      let alpha;
      if (!game.explored[idx]) {
        alpha = 0.86;
      } else {
        const lit = LF.clamp((dist - (radius - 1.1 + flicker)) / 2.6, 0, 1);
        alpha = lit * 0.4;
        for (const torch of game.torches) {
          const td = Math.hypot(x - torch.x, y - torch.y);
          if (td < 2.2) alpha = Math.min(alpha, 0.12 + td * 0.12);
        }
        const exitDist = Math.hypot(x - game.exit.x, y - game.exit.y);
        if (exitDist < 2.4) alpha = Math.min(alpha, 0.08 + exitDist * 0.1);
      }
      if (alpha > 0.01) {
        ctx.fillStyle = 'rgba(2,6,10,' + alpha.toFixed(3) + ')';
        ctx.fillRect(view.ox + x * tile - 0.5, view.oy + y * tile - 0.5, tile + 1, tile + 1);
      }
    }
  }
};

LF.drawLanternGlow = function drawLanternGlow(ctx, game, t) {
  const view = game.view;
  const theme = game.level.theme;
  const centre = LF.cellToPx(game, game.player.x, game.player.y);
  const radiusPx = LF.lightRadius(game) * view.tile * 1.15;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, radiusPx);
  grad.addColorStop(0, 'rgba(' + theme.glow + ',0.44)');
  grad.addColorStop(0.55, 'rgba(' + theme.glow + ',0.18)');
  grad.addColorStop(1, 'rgba(' + theme.glow + ',0)');
  ctx.fillStyle = grad;
  ctx.fillRect(centre.x - radiusPx, centre.y - radiusPx, radiusPx * 2, radiusPx * 2);
  if (game.player.flareTime > 0) {
    const ringR = (2.6 - game.player.flareTime) * view.tile * 1.55;
    ctx.strokeStyle = 'rgba(255,240,190,' + (game.player.flareTime / 2.6 * 0.45).toFixed(3) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, Math.max(4, ringR), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
};

LF.drawRouteLine = function drawRouteLine(ctx, game, t) {
  const player = game.player;
  if (!player.route || player.routeIndex >= player.route.length) return;
  const view = game.view;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = Math.max(3, view.tile * 0.1);
  ctx.lineCap = 'round';
  ctx.setLineDash([view.tile * 0.32, view.tile * 0.24]);
  ctx.lineDashOffset = -t * view.tile * 1.4;
  ctx.beginPath();
  const start = LF.cellToPx(game, player.x, player.y);
  ctx.moveTo(start.x, start.y);
  for (let i = player.routeIndex; i < player.route.length; i++) {
    const p = LF.cellToPx(game, player.route[i].x + 0.5, player.route[i].y + 0.5);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const targetCell = player.route[player.route.length - 1];
  const target = LF.cellToPx(game, targetCell.x + 0.5, targetCell.y + 0.5);
  const pulse = 1 + Math.sin(t * 6) * 0.15;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(target.x, target.y, view.tile * 0.34 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(target.x, target.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

LF.drawPickups = function drawPickups(ctx, game, t) {
  const view = game.view;
  const tile = view.tile;
  for (const gem of game.gems) {
    if (gem.taken) continue;
    const p = LF.cellToPx(game, gem.x + 0.5, gem.y + 0.5 + Math.sin(t * 2.6 + gem.x) * 0.05);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, tile * 0.55);
    glow.addColorStop(0, 'rgba(87,230,224,0.4)');
    glow.addColorStop(1, 'rgba(87,230,224,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - tile * 0.55, p.y - tile * 0.55, tile * 1.1, tile * 1.1);
    ctx.restore();
    const squash = 0.72 + Math.abs(Math.sin(t * 2.2 + gem.y * 1.7)) * 0.28;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(squash, 1);
    drawGemIcon(ctx, 0, 0, tile * 0.62, '#57e6e0');
    ctx.restore();
  }
  if (!game.hasKey && !game.keyTaken) {
    const p = LF.cellToPx(game, game.keyCell.x + 0.5, game.keyCell.y + 0.5 + Math.sin(t * 2.4) * 0.06);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, tile * 0.85);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - tile * 0.85, p.y - tile * 0.85, tile * 1.7, tile * 1.7);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,209,102,' + (0.55 + Math.sin(t * 4) * 0.3).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, tile * (0.4 + Math.sin(t * 4) * 0.04), 0, Math.PI * 2);
    ctx.stroke();
    drawKeyIcon(ctx, p.x, p.y, tile * 0.85, '#ffd166');
  }
};

LF.drawPortal = function drawPortal(ctx, game, t) {
  const view = game.view;
  const tile = view.tile;
  const p = LF.cellToPx(game, game.exit.x + 0.5, game.exit.y + 0.5);
  const open = game.hasKey;
  /* light beam so the way out reads from across the vault */
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(0, p.y - tile * 3.4, 0, p.y);
  beam.addColorStop(0, 'rgba(255,225,150,0)');
  beam.addColorStop(1, open ? 'rgba(255,225,150,0.4)' : 'rgba(150,180,220,0.22)');
  ctx.fillStyle = beam;
  ctx.fillRect(p.x - tile * 0.3, p.y - tile * 3.4, tile * 0.6, tile * 3.4);
  const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, tile * 1.5);
  halo.addColorStop(0, open ? 'rgba(255,214,120,0.55)' : 'rgba(140,175,225,0.35)');
  halo.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(p.x - tile * 1.5, p.y - tile * 1.5, tile * 3, tile * 3);
  ctx.restore();
  /* stone arch, deliberately larger than its cell so it reads at a glance */
  ctx.fillStyle = open ? '#a87c3a' : '#5a6e84';
  roundRect(ctx, p.x - tile * 0.56, p.y - tile * 0.5, tile * 0.24, tile * 1.05, 5);
  ctx.fill();
  roundRect(ctx, p.x + tile * 0.32, p.y - tile * 0.5, tile * 0.24, tile * 1.05, 5);
  ctx.fill();
  roundRect(ctx, p.x - tile * 0.62, p.y - tile * 0.7, tile * 1.24, tile * 0.28, 7);
  ctx.fill();
  ctx.fillStyle = open ? '#ffd166' : '#9fc0e0';
  ctx.beginPath();
  ctx.arc(p.x - tile * 0.44, p.y - tile * 0.56, tile * 0.06, 0, Math.PI * 2);
  ctx.arc(p.x + tile * 0.44, p.y - tile * 0.56, tile * 0.06, 0, Math.PI * 2);
  ctx.fill();
  /* swirling doorway */
  ctx.save();
  roundRect(ctx, p.x - tile * 0.33, p.y - tile * 0.44, tile * 0.66, tile * 1.0, tile * 0.3);
  ctx.clip();
  const door = ctx.createLinearGradient(0, p.y - tile * 0.44, 0, p.y + tile * 0.56);
  if (open) {
    door.addColorStop(0, '#fff3c4');
    door.addColorStop(0.55, '#ffc65c');
    door.addColorStop(1, '#ff8c42');
  } else {
    door.addColorStop(0, '#b9d2ee');
    door.addColorStop(0.55, '#5f83ad');
    door.addColorStop(1, '#2c4a6e');
  }
  ctx.fillStyle = door;
  ctx.fillRect(p.x - tile * 0.36, p.y - tile * 0.46, tile * 0.72, tile * 1.05);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(2, tile * 0.05);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(p.x, p.y + tile * 0.05, tile * (0.1 + i * 0.09), t * (1.6 + i * 0.5) + i * 2.1, t * (1.6 + i * 0.5) + i * 2.1 + 3.6);
    ctx.stroke();
  }
  ctx.restore();
  if (!open) {
    /* padlock: the exit is marked, but it wants the golden key first */
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, p.x - tile * 0.16, p.y - tile * 0.02, tile * 0.32, tile * 0.28, 4);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(3, tile * 0.07);
    ctx.beginPath();
    ctx.arc(p.x, p.y - tile * 0.04, tile * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#5c4310';
    ctx.beginPath();
    ctx.arc(p.x, p.y + tile * 0.1, tile * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStar(ctx, p.x - tile * 0.82, p.y - tile * 0.55, tile * 0.2, '#ffd166', true);
  /* EXIT plate */
  const labelW = tile * 1.3;
  const labelH = Math.max(19, tile * 0.46);
  const labelX = LF.clamp(p.x, view.ox + labelW / 2 + 2, view.ox + game.maze.cols * tile - labelW / 2 - 2);
  ctx.fillStyle = 'rgba(8,20,24,0.92)';
  roundRect(ctx, labelX - labelW / 2, p.y + tile * 0.56, labelW, labelH, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.8;
  roundRect(ctx, labelX - labelW / 2, p.y + tile * 0.56, labelW, labelH, 6);
  ctx.stroke();
  drawText(ctx, 'EXIT', labelX, p.y + tile * 0.56 + labelH / 2 + 1,
    Math.max(14, tile * 0.38), '#ffd166', 'center', 900);
};

LF.drawTorches = function drawTorches(ctx, game, t) {
  const tile = game.view.tile;
  for (const torch of game.torches) {
    const p = LF.cellToPx(game, torch.x + 0.5, torch.y + 0.5);
    const flick = Math.sin(t * 11 + torch.x * 3.1 + torch.y) * 0.12;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(p.x, p.y - tile * 0.18, 0, p.x, p.y - tile * 0.18, tile * 0.9);
    glow.addColorStop(0, 'rgba(255,170,80,0.4)');
    glow.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - tile * 0.9, p.y - tile * 1.08, tile * 1.8, tile * 1.8);
    ctx.restore();
    ctx.fillStyle = '#5c3a1e';
    ctx.fillRect(p.x - tile * 0.045, p.y - tile * 0.08, tile * 0.09, tile * 0.3);
    ctx.fillStyle = '#ff9d45';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - tile * (0.2 + flick * 0.3), tile * 0.11, tile * (0.2 + flick), flick * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe3a3';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - tile * 0.16, tile * 0.055, tile * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

LF.drawPlayerFigure = function drawPlayerFigure(ctx, game, t) {
  const tile = game.view.tile;
  const player = game.player;
  const p = LF.cellToPx(game, player.x, player.y);
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * tile * 0.05 : Math.sin(t * 2.2) * tile * 0.015;
  const blink = player.invulnerable > 0 && Math.floor(t * 10) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + tile * 0.4, tile * 0.3, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(player.facing * 1.14, 1.14);
  /* cloak */
  const cloak = ctx.createLinearGradient(0, -tile * 0.45, 0, tile * 0.42);
  cloak.addColorStop(0, '#e08a45');
  cloak.addColorStop(1, '#9c4a24');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -tile * 0.48);
  ctx.quadraticCurveTo(tile * 0.34, -tile * 0.3, tile * 0.3, tile * 0.4);
  ctx.quadraticCurveTo(0, tile * 0.3, -tile * 0.3, tile * 0.4);
  ctx.quadraticCurveTo(-tile * 0.34, -tile * 0.3, 0, -tile * 0.48);
  ctx.fill();
  ctx.strokeStyle = '#f3c969';
  ctx.lineWidth = Math.max(2, tile * 0.045);
  ctx.beginPath();
  ctx.moveTo(-tile * 0.3, tile * 0.4);
  ctx.quadraticCurveTo(0, tile * 0.3, tile * 0.3, tile * 0.4);
  ctx.stroke();
  /* hood + face */
  ctx.fillStyle = '#7a3a1e';
  ctx.beginPath();
  ctx.arc(0, -tile * 0.34, tile * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(tile * 0.03, -tile * 0.3, tile * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26303a';
  ctx.beginPath();
  ctx.arc(tile * 0.09, -tile * 0.32, tile * 0.028, 0, Math.PI * 2);
  ctx.arc(tile * 0.16, -tile * 0.32, tile * 0.028, 0, Math.PI * 2);
  ctx.fill();
  /* scarf */
  ctx.fillStyle = '#2ec4b6';
  roundRect(ctx, -tile * 0.17, -tile * 0.17, tile * 0.36, tile * 0.11, tile * 0.05);
  ctx.fill();
  /* arm + lantern */
  const swing = player.moving ? Math.sin(player.walkPhase) * tile * 0.06 : Math.sin(t * 2.2) * tile * 0.02;
  ctx.strokeStyle = '#7a3a1e';
  ctx.lineWidth = tile * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tile * 0.14, -tile * 0.08);
  ctx.lineTo(tile * 0.38, tile * 0.1 + swing);
  ctx.stroke();
  const lx = tile * 0.42;
  const ly = tile * 0.16 + swing;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, tile * 0.62);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - tile * 0.62, ly - tile * 0.62, tile * 1.24, tile * 1.24);
  ctx.restore();
  ctx.strokeStyle = '#3a2c14';
  ctx.lineWidth = Math.max(2, tile * 0.04);
  roundRect(ctx, lx - tile * 0.1, ly - tile * 0.13, tile * 0.2, tile * 0.27, 3);
  ctx.stroke();
  ctx.fillStyle = '#ffdf8e';
  ctx.beginPath();
  ctx.arc(lx, ly, tile * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

LF.drawWardenFigure = function drawWardenFigure(ctx, game, warden, t) {
  const tile = game.view.tile;
  const p = LF.cellToPx(game, warden.x, warden.y);
  const bob = Math.abs(Math.sin(warden.walkPhase)) * tile * 0.04;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + tile * 0.42, tile * 0.32, tile * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(p.x, p.y - bob);
  ctx.scale(warden.facing, 1);
  /* cape + armour */
  ctx.fillStyle = '#2b2135';
  ctx.beginPath();
  ctx.moveTo(-tile * 0.05, -tile * 0.42);
  ctx.quadraticCurveTo(-tile * 0.42, -tile * 0.1, -tile * 0.36, tile * 0.42);
  ctx.lineTo(tile * 0.2, tile * 0.42);
  ctx.quadraticCurveTo(tile * 0.3, -tile * 0.2, tile * 0.12, -tile * 0.42);
  ctx.closePath();
  ctx.fill();
  const armour = ctx.createLinearGradient(0, -tile * 0.4, 0, tile * 0.4);
  armour.addColorStop(0, '#5a4a72');
  armour.addColorStop(1, '#332747');
  ctx.fillStyle = armour;
  roundRect(ctx, -tile * 0.2, -tile * 0.28, tile * 0.42, tile * 0.62, tile * 0.12);
  ctx.fill();
  ctx.fillStyle = '#c9b8e8';
  ctx.fillRect(-tile * 0.2, -tile * 0.02, tile * 0.42, tile * 0.05);
  /* horned helm + burning eyes */
  ctx.fillStyle = '#45355e';
  ctx.beginPath();
  ctx.arc(0, -tile * 0.36, tile * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8c9a3';
  ctx.lineWidth = tile * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-tile * 0.16, -tile * 0.48);
  ctx.quadraticCurveTo(-tile * 0.36, -tile * 0.56, -tile * 0.34, -tile * 0.34);
  ctx.moveTo(tile * 0.16, -tile * 0.48);
  ctx.quadraticCurveTo(tile * 0.36, -tile * 0.56, tile * 0.34, -tile * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#1a1226';
  roundRect(ctx, -tile * 0.14, -tile * 0.42, tile * 0.3, tile * 0.16, tile * 0.06);
  ctx.fill();
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(tile * 0.02, -tile * 0.34, tile * 0.032, 0, Math.PI * 2);
  ctx.arc(tile * 0.13, -tile * 0.34, tile * 0.032, 0, Math.PI * 2);
  ctx.fill();
  /* spear */
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = Math.max(2, tile * 0.05);
  ctx.beginPath();
  ctx.moveTo(tile * 0.34, tile * 0.42);
  ctx.lineTo(tile * 0.4, -tile * 0.52);
  ctx.stroke();
  ctx.fillStyle = '#dfe8ee';
  ctx.beginPath();
  ctx.moveTo(tile * 0.4, -tile * 0.68);
  ctx.lineTo(tile * 0.47, -tile * 0.48);
  ctx.lineTo(tile * 0.33, -tile * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (warden.alert > 0.4) {
    drawText(ctx, '!', p.x, p.y - tile * 0.85, Math.max(20, tile * 0.55), '#ff5d5d', 'center', 900);
  }
};

LF.drawParticles = function drawParticles(ctx, game) {
  const tile = game.view.tile;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of game.particles) {
    const pos = LF.cellToPx(game, p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(1.5, p.size * tile), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
};

/* Gold arrow at the playfield edge pointing at the exit while the portal
   itself is still in darkness: the way out is always marked. */
LF.drawExitArrow = function drawExitArrow(ctx, game, t) {
  const idx = LF.cellIndex(game.maze, game.exit.x, game.exit.y);
  /* once the portal cell is on the map, its plate and star mark it;
     the arrow is only for a way out still lost in darkness */
  if (game.explored[idx]) return;
  const from = LF.cellToPx(game, game.player.x, game.player.y);
  const to = LF.cellToPx(game, game.exit.x + 0.5, game.exit.y + 0.5);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const ax = LF.clamp(from.x + Math.cos(angle) * 150, LF.PLAY.x + 34, LF.PLAY.x + LF.PLAY.w - 34);
  const ay = LF.clamp(from.y + Math.sin(angle) * 150, LF.PLAY.y + 34, LF.PLAY.y + LF.PLAY.h - 34);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(8,20,24,0.82)';
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-7, -8);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawText(ctx, 'EXIT', ax, ay + 32, 13, '#ffd166', 'center', 900);
};

LF.drawToast = function drawToast(ctx, game) {
  if (!game.toast || game.toastTime <= 0) return;
  const alpha = LF.clamp(game.toastTime, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 21px "Segoe UI", system-ui, Arial, sans-serif';
  const w = ctx.measureText(game.toast).width + 44;
  const x = LF.PLAY.x + (LF.PLAY.w - w) / 2;
  const y = LF.PLAY.y + LF.PLAY.h - 58;
  ctx.fillStyle = 'rgba(6,18,22,0.92)';
  roundRect(ctx, x, y, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = game.level.theme.accent;
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, 42, 21);
  ctx.stroke();
  drawText(ctx, game.toast, x + w / 2, y + 22, 21, '#fff6dd', 'center', 800);
  ctx.restore();
};

LF.drawFloaters = function drawFloaters(ctx, game) {
  for (const f of game.floaters) {
    const p = LF.cellToPx(game, f.x, f.y - f.age * 0.7);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    drawText(ctx, f.text, p.x, p.y, 24, f.colour, 'center', 900);
    ctx.restore();
  }
};

/* ------------------------------------------------------------------ panel */
LF.drawPanel = function drawPanel(ctx, game, t) {
  const theme = game.level.theme;
  const P = LF.PANEL;
  ctx.fillStyle = theme.panel;
  roundRect(ctx, P.x, P.y, P.w, P.h, 14);
  ctx.fill();
  ctx.strokeStyle = theme.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, P.x, P.y, P.w, P.h, 14);
  ctx.stroke();

  const exploredPct = Math.round((game.exploredCount / (game.maze.cols * game.maze.rows)) * 100);
  drawText(ctx, 'MAP', P.x + 20, P.y + 28, 22, theme.accent, 'left', 900);
  drawText(ctx, exploredPct + '% explored', P.x + P.w - 20, P.y + 28, 18, '#e8f4f0', 'right', 800);
  const mapBox = LF.drawMinimap(ctx, game, t, P.x + 17, P.y + 48, P.w - 34);

  let y = mapBox.y + mapBox.h + 26;
  drawText(ctx, 'OBJECTIVE', P.x + 20, y, 15, '#9fc6bf', 'left', 800);
  y += 26;
  const objective = game.hasKey
    ? 'Key in hand — reach the EXIT!'
    : 'Find the golden key, then escape.';
  drawText(ctx, objective, P.x + 20, y, 18, '#fff6dd', 'left', 800);
  y += 34;
  /* legend */
  const legend = [
    { draw: (x, yy) => drawStar(ctx, x, yy, 10, '#ffd166', true), label: 'Exit portal' },
    { draw: (x, yy) => drawKeyIcon(ctx, x, yy, 22, '#ffd166'), label: game.hasKey ? 'Golden key ✓' : 'Golden key' },
    { draw: (x, yy) => drawGemIcon(ctx, x, yy, 20, '#57e6e0'), label: 'Gems +' + '100' },
    {
      draw: (x, yy) => {
        ctx.fillStyle = '#ff5d5d';
        ctx.beginPath();
        ctx.arc(x, yy, 7, 0, Math.PI * 2);
        ctx.fill();
      },
      label: 'Warden — run!',
    },
  ];
  legend.forEach((item, i) => {
    const lx = P.x + 32 + (i % 2) * 162;
    const ly = y + Math.floor(i / 2) * 30;
    item.draw(lx, ly);
    drawText(ctx, item.label, lx + 19, ly + 1, 15, '#dceee9', 'left', 700);
  });
  y += 78;
  LF.drawMeter(ctx, P.x + 20, y, P.w - 40, 'SPRINT  (Shift)', game.player.stamina, '#7fe0a8');
  y += 46;
  const flareReady = game.player.flareCooldown <= 0;
  LF.drawMeter(ctx, P.x + 20, y, P.w - 40, flareReady ? 'FLARE READY  (Space)' : 'FLARE  (Space)',
    flareReady ? 1 : 1 - game.player.flareCooldown / 8, '#ffd166');
  y += 58;
  drawText(ctx, 'WASD / arrows — move', P.x + 20, y, 16, '#b9d8d2', 'left', 700);
  drawText(ctx, 'Click a corridor — walk there', P.x + 20, y + 24, 16, '#b9d8d2', 'left', 700);
  drawText(ctx, 'P pause · R restart · M mute', P.x + 20, y + 48, 16, '#b9d8d2', 'left', 700);
  y += 84;
  LF.drawButton(ctx, game, 'pause', P.x + 20, y, 92, 40, game.state === 'paused' ? '▶ Resume' : '❚❚ Pause');
  LF.drawButton(ctx, game, 'restart', P.x + 124, y, 92, 40, '↻ Restart');
  LF.drawButton(ctx, game, 'mute', P.x + 228, y, 90, 40, LF.audio.muted ? '♪ Muted' : '♪ Sound');
};

LF.drawMeter = function drawMeter(ctx, x, y, w, label, frac, colour) {
  drawText(ctx, label, x, y, 14, '#9fc6bf', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 12, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    roundRect(ctx, x, y + 12, Math.max(13, w * LF.clamp(frac, 0, 1)), 13, 6);
    ctx.fill();
  }
};

/* The map fills in cell by cell as the lantern explores: explored floors
   glow, walls stay dark, and the exit star is always marked. */
LF.drawMinimap = function drawMinimap(ctx, game, t, x, y, w) {
  const theme = game.level.theme;
  const maze = game.maze;
  const cell = w / maze.cols;
  const h = cell * maze.rows;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 8);
  ctx.fill();
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const idx = LF.cellIndex(maze, cx, cy);
      const px = x + cx * cell;
      const py = y + cy * cell;
      if (!game.explored[idx]) {
        ctx.fillStyle = theme.mapWall;
        ctx.fillRect(px, py, cell, cell);
        continue;
      }
      ctx.fillStyle = theme.mapFloor;
      ctx.fillRect(px, py, cell, cell);
      const c = maze.cells[idx];
      ctx.fillStyle = 'rgba(4,14,18,0.85)';
      const lw = Math.max(1.6, cell * 0.16);
      if (c.n) ctx.fillRect(px, py, cell, lw);
      if (c.s) ctx.fillRect(px, py + cell - lw, cell, lw);
      if (c.w) ctx.fillRect(px, py, lw, cell);
      if (c.e) ctx.fillRect(px + cell - lw, py, lw, cell);
    }
  }
  for (const gem of game.gems) {
    if (gem.taken || !game.explored[LF.cellIndex(maze, gem.x, gem.y)]) continue;
    ctx.fillStyle = '#57e6e0';
    ctx.beginPath();
    ctx.arc(x + (gem.x + 0.5) * cell, y + (gem.y + 0.5) * cell, Math.max(2.4, cell * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }
  if (!game.hasKey && game.explored[LF.cellIndex(maze, game.keyCell.x, game.keyCell.y)]) {
    drawKeyIcon(ctx, x + (game.keyCell.x + 0.5) * cell, y + (game.keyCell.y + 0.5) * cell, cell * 1.1, '#ffd166');
  }
  for (const warden of game.wardens) {
    const wx = Math.floor(warden.x);
    const wy = Math.floor(warden.y);
    if (!game.explored[LF.cellIndex(maze, wx, wy)]) continue;
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(x + warden.x * cell, y + warden.y * cell, Math.max(3, cell * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  /* exit star, always marked */
  const ex = x + (game.exit.x + 0.5) * cell;
  const ey = y + (game.exit.y + 0.5) * cell;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(ex, ey, 0, ex, ey, cell * 1.6);
  halo.addColorStop(0, 'rgba(255,209,102,0.7)');
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(ex - cell * 1.6, ey - cell * 1.6, cell * 3.2, cell * 3.2);
  ctx.restore();
  drawStar(ctx, ex, ey, Math.max(7, cell * 0.52), '#ffd166', true);
  /* player dot with a pulsing ring */
  const px = x + game.player.x * cell;
  const py = y + game.player.y * cell;
  ctx.strokeStyle = 'rgba(255,246,221,' + (0.65 + Math.sin(t * 5) * 0.3).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(6, cell * 0.5) + Math.sin(t * 5) * 1.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.4, cell * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.panelEdge;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 8);
  ctx.stroke();
  /* remembered so a click on the map can order the bearer there */
  LF.minimapBox = { x, y, w, h, cell };
  return { x, y, w, h };
};

LF.drawButton = function drawButton(ctx, game, id, x, y, w, h, label, primary) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w && game.mouse.y >= y && game.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#ffd97a' : '#f3c969') : hover ? 'rgba(255,246,221,0.22)' : 'rgba(255,246,221,0.1)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? '#a87c2a' : 'rgba(255,246,221,0.45)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  drawText(ctx, label, x + w / 2, y + h / 2 + 1, primary ? 23 : 17, primary ? '#3a2a08' : '#fff6dd', 'center', 900);
  LF.buttons.push({ id, x, y, w, h });
};

/* --------------------------------------------------------------- overlays */
function overlayPanel(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(3,10,13,0.52)';
  ctx.fillRect(0, 0, LF.STAGE_W, LF.STAGE_H);
  const x = (LF.STAGE_W - w) / 2;
  const y = (LF.STAGE_H - h) / 2;
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#10303a');
  grad.addColorStop(1, '#081c22');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = game.level.theme.accent;
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 20);
  ctx.stroke();
  return { x, y, w, h };
}

LF.drawMenu = function drawMenu(ctx, game, t) {
  const box = overlayPanel(ctx, game, 820, 616);
  const cx = LF.STAGE_W / 2;
  let y = box.y + 74;
  ctx.save();
  ctx.shadowColor = 'rgba(255,196,92,0.75)';
  ctx.shadowBlur = 26;
  drawText(ctx, 'LANTERNFALL', cx, y, 76, '#ffd166', 'center', 900);
  ctx.restore();
  y += 48;
  drawText(ctx, '—  T H E   S U N K E N   V A U L T  —', cx, y, 21, '#a8ddd4', 'center', 800);
  y += 44;
  drawText(ctx, 'Three drowned vaults. One lantern. Wardens in the dark.', cx, y, 20, '#e8f4f0', 'center', 600);
  y += 30;
  drawText(ctx, 'Find the golden key, fill your map, reach the EXIT — timed and counted.', cx, y, 18, '#c4ded8', 'center', 600);
  y += 52;
  const how = [
    ['WASD / ←↑↓→', 'move'],
    ['Mouse click', 'walk to a corridor'],
    ['Shift', 'sprint (stamina)'],
    ['Space', 'flare — burst of light'],
    ['P / Esc', 'pause'],
    ['R', 'restart level'],
  ];
  how.forEach((row, i) => {
    const hx = cx - 330 + (i % 2) * 350;
    const hy = y + Math.floor(i / 2) * 36;
    ctx.fillStyle = 'rgba(255,246,221,0.12)';
    roundRect(ctx, hx, hy - 15, 150, 30, 7);
    ctx.fill();
    drawText(ctx, row[0], hx + 75, hy + 1, 16, '#ffd166', 'center', 800);
    drawText(ctx, row[1], hx + 162, hy + 1, 17, '#e8f4f0', 'left', 600);
  });
  y += 128;
  drawText(ctx, 'DIFFICULTY', cx - 330, y, 15, '#9fc6bf', 'left', 800);
  drawText(ctx, 'START AT', cx + 60, y, 15, '#9fc6bf', 'left', 800);
  y += 14;
  ['story', 'normal', 'brave'].forEach((key, i) => {
    const bx = cx - 330 + i * 122;
    LF.drawButton(ctx, game, 'diff:' + key, bx, y, 112, 42,
      (game.difficulty === key ? '● ' : '') + LF.DIFFICULTY[key].label, game.difficulty === key);
  });
  LF.LEVELS.forEach((level, i) => {
    const bx = cx + 60 + i * 92;
    LF.drawButton(ctx, game, 'level:' + i, bx, y, 82, 42,
      (game.levelIndex === i ? '● ' : '') + (i + 1), game.levelIndex === i);
  });
  y += 74;
  LF.drawButton(ctx, game, 'start', cx - 170, y, 340, 62, '▶  ENTER THE VAULT', true);
  y += 92;
  const best = game.bestTotal ? 'Best escape: ' + LF.formatTime(game.bestTotal) : 'No escape yet — the vault is waiting.';
  drawText(ctx, best, cx, y, 17, '#9fc6bf', 'center', 700);
};

LF.drawPause = function drawPause(ctx, game) {
  const box = overlayPanel(ctx, game, 460, 380);
  const cx = LF.STAGE_W / 2;
  let y = box.y + 66;
  drawText(ctx, 'PAUSED', cx, y, 48, '#ffd166', 'center', 900);
  y += 52;
  drawText(ctx, game.level.name + ' · ' + LF.formatTime(game.elapsed) + ' · ' + game.steps + ' steps', cx, y, 19, '#e8f4f0', 'center', 700);
  y += 54;
  LF.drawButton(ctx, game, 'resume', cx - 140, y, 280, 54, '▶  Resume', true);
  y += 72;
  LF.drawButton(ctx, game, 'restart', cx - 140, y, 280, 50, '↻  Restart level');
  y += 66;
  LF.drawButton(ctx, game, 'menu', cx - 140, y, 280, 50, '☰  Main menu');
};

function drawStatRows(ctx, rows, cx, y) {
  for (const row of rows) {
    drawText(ctx, row[0], cx - 190, y, 20, '#9fc6bf', 'left', 800);
    drawText(ctx, row[1], cx + 190, y, 24, '#fff6dd', 'right', 900);
    y += 40;
  }
  return y;
}

LF.drawLevelClear = function drawLevelClear(ctx, game) {
  const box = overlayPanel(ctx, game, 620, 540);
  const cx = LF.STAGE_W / 2;
  let y = box.y + 64;
  drawText(ctx, 'LEVEL CLEAR!', cx, y, 52, '#ffd166', 'center', 900);
  y += 44;
  drawText(ctx, game.level.name + ' escaped', cx, y, 20, '#a8ddd4', 'center', 700);
  y += 58;
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx - 64 + i * 64, y, 30, '#ffd166', i < game.lastStars);
  }
  y += 62;
  y = drawStatRows(ctx, [
    ['TIME', LF.formatTime(game.elapsed)],
    ['STEPS', String(game.steps)],
    ['GEMS', game.gemsTaken + ' / ' + game.gems.length],
    ['MAP EXPLORED', Math.round((game.exploredCount / (game.maze.cols * game.maze.rows)) * 100) + '%'],
    ['SCORE', String(game.score)],
  ], cx, y);
  y += 26;
  LF.drawButton(ctx, game, 'next', cx - 160, y, 320, 58, '▶  Next vault', true);
};

LF.drawVictory = function drawVictory(ctx, game, t) {
  const box = overlayPanel(ctx, game, 680, 580);
  const cx = LF.STAGE_W / 2;
  let y = box.y + 66;
  ctx.save();
  ctx.shadowColor = 'rgba(255,196,92,0.8)';
  ctx.shadowBlur = 24;
  drawText(ctx, 'YOU ESCAPED!', cx, y, 58, '#ffd166', 'center', 900);
  ctx.restore();
  y += 46;
  drawText(ctx, 'The Sunken Vault gives up its lantern-bearer', cx, y, 20, '#a8ddd4', 'center', 700);
  y += 62;
  for (let i = 0; i < 3; i++) {
    const bounce = Math.sin(t * 4 + i * 0.9) * 4;
    drawStar(ctx, cx - 70 + i * 70, y + bounce, 33, '#ffd166', i < game.lastStars);
  }
  y += 66;
  y = drawStatRows(ctx, [
    ['TOTAL TIME', LF.formatTime(game.totalTime)],
    ['TOTAL STEPS', String(game.totalSteps)],
    ['GEMS FOUND', game.totalGems + ' / ' + game.totalGemsMax],
    ['FINAL SCORE', String(game.score)],
    ['BEST ESCAPE', game.bestTotal ? LF.formatTime(game.bestTotal) : '—'],
  ], cx, y);
  y += 28;
  LF.drawButton(ctx, game, 'again', cx - 250, y, 240, 56, '▶  Play again', true);
  LF.drawButton(ctx, game, 'menu', cx + 10, y, 240, 56, '☰  Main menu');
};
