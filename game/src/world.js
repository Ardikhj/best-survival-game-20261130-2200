// Ember Isle world: a small island generated from a seed. Everything the
// player can gather, build on, or be threatened by lives here.
import { mulberry32, range, rangeInt } from './rng.js';

export const WORLD_W = 1600;
export const WORLD_H = 1200;

// Island is an ellipse in the middle of the sea; the beach ring is sand,
// the interior is grass. Anything outside the ellipse is water.
export function islandAt(x, y) {
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  const dx = (x - cx) / 640, dy = (y - cy) / 460;
  return dx * dx + dy * dy;
}

export function terrainAt(x, y) {
  const d = islandAt(x, y);
  if (d > 1.0) return 'water';
  if (d > 0.82) return 'sand';
  return 'grass';
}

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const fishSpots = [];
  const flowers = [];

  function scatter(count, minD, maxD, out) {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < 4000) {
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      const d = islandAt(x, y);
      if (d < minD || d > maxD) continue;
      // Keep the landing clearing near the spawn free of clutter.
      const sdx = x - 800, sdy = y - 760;
      if (sdx * sdx + sdy * sdy < 120 * 120) continue;
      out.push({ x, y, s: range(rng, 0.8, 1.25), hp: 0 });
      placed++;
    }
  }

  scatter(46, 0.05, 0.78, trees);
  scatter(20, 0.05, 0.80, rocks);
  scatter(16, 0.10, 0.78, bushes);
  scatter(10, 0.05, 0.70, flowers);

  // Fish live in the shallows just off the beach, in the water ring.
  let placed = 0, guard = 0;
  while (placed < 7 && guard++ < 2000) {
    const x = range(rng, 60, WORLD_W - 60);
    const y = range(rng, 60, WORLD_H - 60);
    const d = islandAt(x, y);
    if (d < 1.02 || d > 1.35) continue;
    fishSpots.push({ x, y, s: range(rng, 0.9, 1.2), hp: 0 });
    placed++;
  }

  for (const t of trees) t.hp = 3;
  for (const r of rocks) r.hp = 3;
  for (const b of bushes) { b.hp = 2; b.berries = rangeInt(rng, 2, 4); }
  for (const f of fishSpots) f.hp = 2;

  return { seed, trees, rocks, bushes, fishSpots, flowers };
}

// Nearest gatherable within reach of (x, y); returns {kind, item, dist} or null.
export function nearestGatherable(world, x, y, reach) {
  let best = null;
  const consider = (list, kind) => {
    for (const it of list) {
      if (it.hp <= 0) continue;
      const dx = it.x - x, dy = it.y - y;
      const d = Math.hypot(dx, dy);
      if (d < reach && (!best || d < best.dist)) best = { kind, item: it, dist: d };
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  consider(world.fishSpots, 'fish');
  return best;
}

export function countRemaining(world) {
  let n = 0;
  for (const list of [world.trees, world.rocks, world.bushes, world.fishSpots]) {
    for (const it of list) if (it.hp > 0) n++;
  }
  return n;
}
