'use strict';
/* Lanternfall — level definitions, themes and the seeded random source.
   Everything visual about a vault (stone, floor, glow) lives here so the
   renderer stays about drawing, not about colours. */

window.LF = window.LF || {};

/* Deterministic PRNG: the same seed always carves the same maze, which is
   what makes screenshot states and shared seeds reproducible. */
LF.makeRng = function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* Small integer hash for per-cell decoration (speckles, moss, cracks):
   stable across frames, no storage needed. */
LF.cellHash = function cellHash(x, y, salt) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

LF.LEVELS = [
  {
    name: 'The Sunken Vault',
    short: 'VAULT',
    cols: 21,
    rows: 15,
    wardens: 1,
    gems: 8,
    braid: 0.16,
    parSeconds: 110,
    theme: {
      page: '#07161a',
      floorA: '#216b76',
      floorB: '#1a5a64',
      floorEdge: 'rgba(6,26,30,0.45)',
      wallTop: '#45a5b0',
      wallFace: '#2a6b74',
      wallSide: '#17424b',
      wallLine: 'rgba(190,240,232,0.35)',
      accent: '#f3c969',
      glow: '255,196,92',
      panel: '#0b242b',
      panelEdge: '#2e7d86',
      mapFloor: '#7fd4c9',
      mapWall: '#0d2e35',
    },
  },
  {
    name: 'The Amethyst Deep',
    short: 'DEEP',
    cols: 27,
    rows: 19,
    wardens: 2,
    gems: 10,
    braid: 0.13,
    parSeconds: 170,
    theme: {
      page: '#120a24',
      floorA: '#4a3178',
      floorB: '#3e2866',
      floorEdge: 'rgba(16,8,36,0.45)',
      wallTop: '#8a5fc4',
      wallFace: '#5d3d96',
      wallSide: '#3a2563',
      wallLine: 'rgba(224,196,255,0.38)',
      accent: '#ffb3e2',
      glow: '255,170,220',
      panel: '#1b1038',
      panelEdge: '#6a45a8',
      mapFloor: '#c9a6ff',
      mapWall: '#1d1140',
    },
  },
  {
    name: 'The Ember Temple',
    short: 'TEMPLE',
    cols: 33,
    rows: 23,
    wardens: 3,
    gems: 12,
    braid: 0.11,
    parSeconds: 240,
    theme: {
      page: '#1c0b07',
      floorA: '#743a20',
      floorB: '#63301a',
      floorEdge: 'rgba(32,12,5,0.45)',
      wallTop: '#c46c3a',
      wallFace: '#8f4a26',
      wallSide: '#5c2e16',
      wallLine: 'rgba(255,214,170,0.38)',
      accent: '#ffd166',
      glow: '255,170,80',
      panel: '#2b120a',
      panelEdge: '#a8562f',
      mapFloor: '#ffb27d',
      mapWall: '#33150a',
    },
  },
];

LF.DIFFICULTY = {
  story: { label: 'Story', wardenSpeed: 1.55, lantern: 3.9, penalty: 3 },
  normal: { label: 'Normal', wardenSpeed: 1.95, lantern: 3.45, penalty: 5 },
  brave: { label: 'Brave', wardenSpeed: 2.35, lantern: 3.05, penalty: 8 },
};

LF.formatTime = function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0') + '.' + tenths;
};

LF.clamp = function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
};

LF.lerp = function lerp(a, b, t) {
  return a + (b - a) * t;
};
