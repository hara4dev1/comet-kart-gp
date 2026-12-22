// The circuit: a closed Catmull-Rom loop sampled into a ribbon, with
// start grid, item-box rows, boost pads, scenery and a hidden shortcut.
import { TRACK_HALF } from './config.js';

// Control points of "Palm Loop" — long straights, a hairpin, an S-bend.
const CONTROL = [
  [0, -980], [620, -1020], [1080, -820], [1220, -380], [980, -60],
  [1180, 300], [980, 640], [520, 560], [300, 880], [-140, 980],
  [-560, 760], [-520, 360], [-900, 180], [-1180, -160], [-980, -560],
  [-520, -700], [-300, -1020],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = 720;
export const points = [];   // {x,y,tx,ty,nx,ny,curve}
for (let i = 0; i < SAMPLES; i++) {
  const seg = Math.floor(i / SAMPLES * CONTROL.length);
  const t = (i / SAMPLES * CONTROL.length) - seg;
  const n = CONTROL.length;
  const [x, y] = catmull(CONTROL[(seg + n - 1) % n], CONTROL[seg], CONTROL[(seg + 1) % n], CONTROL[(seg + 2) % n], t);
  points.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
}
for (let i = 0; i < SAMPLES; i++) {
  const a = points[(i + SAMPLES - 2) % SAMPLES], b = points[(i + 2) % SAMPLES], p = points[i];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  p.tx = dx / len; p.ty = dy / len; p.nx = -p.ty; p.ny = p.tx;
}
for (let i = 0; i < SAMPLES; i++) {
  const a = points[(i + SAMPLES - 14) % SAMPLES], b = points[(i + 14) % SAMPLES];
  points[i].curve = Math.abs(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
  if (points[i].curve > Math.PI) points[i].curve = 2 * Math.PI - points[i].curve;
}

export const at = (i) => points[((Math.round(i) % SAMPLES) + SAMPLES) % SAMPLES];
export function posAt(index, lateral) {
  const p = at(index);
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: Math.atan2(p.ty, p.tx) };
}

// Nearest sample to a kart, searching a window around its last index.
export function nearestIndex(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let d = -46; d <= 46; d++) {
    const i = ((hint + d) % SAMPLES + SAMPLES) % SAMPLES;
    const p = points[i], dd = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (dd < bestD) { bestD = dd; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}
export function lateralOf(x, y, index) {
  const p = at(index);
  return (x - p.x) * p.nx + (y - p.y) * p.ny;
}

// Start/finish sits at sample 0; the grid stacks six karts behind it.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  return posAt(-14 - row * 15, col === 0 ? -42 : 42);
}

// Item boxes in rows of four across the asphalt; boost pads on exits.
export const itemBoxRows = [70, 190, 315, 430, 545, 655];
export function freshItemBoxes() {
  const boxes = [];
  for (const idx of itemBoxRows)
    for (const lat of [-58, -20, 20, 58]) {
      const p = posAt(idx, lat);
      boxes.push({ x: p.x, y: p.y, index: idx, taken: 0, spin: Math.random() * 6 });
    }
  return boxes;
}
// Red-cross health pickups: drive through one to repair 50 health.
export function freshRepairs() {
  return [118, 252, 378, 505, 618].map((idx, i) => {
    const p = posAt(idx, i % 2 ? -34 : 34);
    return { x: p.x, y: p.y, index: idx, taken: 0, spin: i * 1.7 };
  });
}
export const boostPads = [128, 262, 492, 608].map((idx) => {
  const p = posAt(idx, 0);
  return { x: p.x, y: p.y, angle: p.angle, index: idx };
});

// A dirt shortcut cuts the hairpin near sample 300: slower surface,
// shorter line — brave drivers gain, greedy ones slide into the palms.
export const shortcut = (() => {
  const a = posAt(282, 0), b = posAt(338, 0);
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y };
})();
export function onShortcut(x, y) {
  const { ax, ay, bx, by } = shortcut;
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  let t = ((x - ax) * dx + (y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t, py = ay + dy * t;
  return Math.hypot(x - px, y - py) < 52;
}

// Deterministic scenery: palms, pines, rocks, tents, flags, grandstand.
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const scenery = (() => {
  const rnd = seeded(20261222), items = [];
  for (let i = 0; i < 260; i++) {
    const idx = Math.floor(rnd() * SAMPLES);
    const side = rnd() < 0.5 ? -1 : 1;
    const lat = side * (TRACK_HALF + 85 + rnd() * 400);
    const p = posAt(idx, lat);
    const kind = rnd();
    items.push({
      x: p.x, y: p.y, r: 16 + rnd() * 30, seed: rnd() * 10,
      kind: kind < 0.42 ? 'palm' : kind < 0.72 ? 'pine' : kind < 0.88 ? 'rock' : 'bush',
    });
  }
  // Grandstand + tents by the start straight, banners on the hairpin.
  const stand = posAt(6, -(TRACK_HALF + 120));
  items.push({ x: stand.x, y: stand.y, r: 90, seed: 1, kind: 'stand', angle: stand.angle });
  for (const [idx, lat] of [[40, 170], [360, -180], [560, 175], [690, -170]]) {
    const p = posAt(idx, lat);
    items.push({ x: p.x, y: p.y, r: 44, seed: idx, kind: 'tent', angle: p.angle });
  }
  return items;
})();

export const WORLD = { minX: -1750, maxX: 1750, minY: -1550, maxY: 1500 };
