'use strict';
/* Lanternfall — maze carving and route finding.
   A maze is a grid of cells; each cell owns four walls. The recursive
   backtracker carves a perfect maze, then braiding knocks out a few
   dead-end walls so chases have loops to escape through. */

window.LF = window.LF || {};

LF.DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

LF.cellIndex = function cellIndex(maze, x, y) {
  return y * maze.cols + x;
};

LF.inMaze = function inMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
};

LF.generateMaze = function generateMaze(cols, rows, rng, braidRatio) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  const maze = { cols, rows, cells };
  const stack = [cells[0]];
  cells[0].seen = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of LF.DIRS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (LF.inMaze(maze, nx, ny) && !cells[LF.cellIndex(maze, nx, ny)].seen) {
        options.push({ dir, cell: cells[LF.cellIndex(maze, nx, ny)] });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    current[pick.dir.wall] = false;
    pick.cell[pick.dir.opposite] = false;
    pick.cell.seen = true;
    stack.push(pick.cell);
  }
  LF.carveLoops(maze, rng, braidRatio);
  return maze;
};

/* Knock out a share of dead-end walls: a perfect maze has exactly one
   route everywhere, which makes warden chases unfair and backtracking
   dull. Loops give the player a choice of escape. */
LF.deadEndCells = function deadEndCells(maze) {
  return maze.cells.filter((cell) => LF.wallCount(cell) === 3);
};

LF.carveLoops = function carveLoops(maze, rng, braidRatio) {
  const deadEnds = LF.deadEndCells(maze);
  for (const cell of deadEnds) {
    if (rng() > braidRatio) continue;
    const closed = LF.DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return cell[dir.wall] && LF.inMaze(maze, nx, ny);
    });
    if (closed.length === 0) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell[dir.wall] = false;
    maze.cells[LF.cellIndex(maze, cell.x + dir.dx, cell.y + dir.dy)][dir.opposite] = false;
  }
};

LF.wallCount = function wallCount(cell) {
  return (cell.n ? 1 : 0) + (cell.e ? 1 : 0) + (cell.s ? 1 : 0) + (cell.w ? 1 : 0);
};

LF.openNeighbours = function openNeighbours(maze, x, y) {
  const cell = maze.cells[LF.cellIndex(maze, x, y)];
  const out = [];
  for (const dir of LF.DIRS) {
    if (!cell[dir.wall]) out.push({ x: x + dir.dx, y: y + dir.dy });
  }
  return out;
};

/* Breadth-first distances from one cell to every reachable cell. */
LF.cellDistances = function cellDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[LF.cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist[LF.cellIndex(maze, cur.x, cur.y)];
    for (const next of LF.openNeighbours(maze, cur.x, cur.y)) {
      const idx = LF.cellIndex(maze, next.x, next.y);
      if (dist[idx] === -1) {
        dist[idx] = d + 1;
        queue.push(next);
      }
    }
  }
  return dist;
};

/* Shortest route between two cells, as a list of cells including both
   ends, or null when the target cannot be reached. Used for click-to-walk,
   warden patrols and the dashed route line. */
LF.bfsPath = function bfsPath(maze, sx, sy, tx, ty) {
  if (!LF.inMaze(maze, tx, ty)) return null;
  const parent = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  parent[LF.cellIndex(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur.x === tx && cur.y === ty) break;
    for (const next of LF.openNeighbours(maze, cur.x, cur.y)) {
      const idx = LF.cellIndex(maze, next.x, next.y);
      if (parent[idx] === -2) {
        parent[idx] = LF.cellIndex(maze, cur.x, cur.y);
        queue.push(next);
      }
    }
  }
  const targetIdx = LF.cellIndex(maze, tx, ty);
  if (parent[targetIdx] === -2) return null;
  const path = [];
  let idx = targetIdx;
  while (idx !== -1) {
    path.push({ x: idx % maze.cols, y: Math.floor(idx / maze.cols) });
    idx = parent[idx];
  }
  path.reverse();
  return path;
};

/* Pick a cell that forces a detour: far from the start, and as far from
   the exit as possible, so the golden key is never on the direct route. */
LF.pickKeyCell = function pickKeyCell(maze, start, exit, rng) {
  const fromStart = LF.cellDistances(maze, start.x, start.y);
  const fromExit = LF.cellDistances(maze, exit.x, exit.y);
  const exitDist = fromStart[LF.cellIndex(maze, exit.x, exit.y)];
  let best = null;
  let bestScore = -1;
  for (const cell of maze.cells) {
    const idx = LF.cellIndex(maze, cell.x, cell.y);
    if (fromStart[idx] < exitDist * 0.45) continue;
    if (cell.x === exit.x && cell.y === exit.y) continue;
    const score = fromExit[idx] + rng() * 6 + (LF.wallCount(cell) === 3 ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = cell;
    }
  }
  return { x: best.x, y: best.y };
};

/* Scatter pickups on cells worth visiting: dead ends and far corners,
   never on the start, key or exit, never two on one cell. */
LF.scatterCells = function scatterCells(maze, count, rng, banned, minStartDist, start) {
  const fromStart = LF.cellDistances(maze, start.x, start.y);
  const taken = new Set(banned.map((c) => LF.cellIndex(maze, c.x, c.y)));
  const candidates = maze.cells
    .filter((cell) => {
      const idx = LF.cellIndex(maze, cell.x, cell.y);
      return !taken.has(idx) && fromStart[idx] >= minStartDist;
    })
    .map((cell) => ({
      cell,
      score: (LF.wallCount(cell) === 3 ? 10 : 0) + rng() * 12,
    }))
    .sort((a, b) => b.score - a.score);
  const picked = [];
  for (const entry of candidates) {
    if (picked.length >= count) break;
    const idx = LF.cellIndex(maze, entry.cell.x, entry.cell.y);
    if (taken.has(idx)) continue;
    taken.add(idx);
    picked.push({ x: entry.cell.x, y: entry.cell.y });
  }
  return picked;
};
