// Ember Isle — core game state and rules. Vanilla JS, no libraries.
// Goal: survive 5 days, then build and light a signal fire to be rescued.
import { generateWorld, nearestGatherable, terrainAt, WORLD_W, WORLD_H } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const DAY_LEN = 90;   // seconds of daylight
export const NIGHT_LEN = 45; // seconds of night
export const WIN_DAY = 5;

export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light + cook fish. Keeps wolves back.' },
  { key: '2', id: 'shelter', name: 'Shelter', cost: { wood: 8, fiber: 4 }, desc: 'Rest here: slow heal, safe nights.' },
  { key: '3', id: 'torch', name: 'Torch', cost: { wood: 1, fiber: 1 }, desc: 'Carry light. Wolves keep their distance.' },
  { key: '4', id: 'spear', name: 'Spear', cost: { wood: 2, stone: 1 }, desc: 'Fight wolves. Longer reach, more damage.' },
  { key: '5', id: 'signal', name: 'Signal Fire', cost: { wood: 10, stone: 5 }, desc: 'Light it on day 5 to be rescued!' },
];

export const ITEM_INFO = {
  wood:   { label: 'Wood',   color: '#8b5a2b', icon: '🪵' },
  stone:  { label: 'Stone',  color: '#8d99ae', icon: '🪨' },
  fiber:  { label: 'Fiber',  color: '#a3b18a', icon: '🌿' },
  berries:{ label: 'Berries',color: '#c1121f', icon: '🫐' },
  fish:   { label: 'Fish',   color: '#48cae4', icon: '🐟' },
  cooked: { label: 'Cooked Fish', color: '#e07a2f', icon: '🍖' },
  torch:  { label: 'Torch',  color: '#ffb703', icon: '🔥' },
  spear:  { label: 'Spear',  color: '#b08968', icon: '🔱' },
};

export function newGame(seed) {
  return {
    seed,
    world: generateWorld(seed),
    player: {
      x: 800, y: 760, vx: 0, vy: 0, dir: 1, moving: false,
      swing: 0, swingTarget: null, speed: 210,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berries: 0, fish: 0, cooked: 0, torch: 0, spear: 0 },
    health: 100, hunger: 100,
    day: 1, clock: 8,            // clock: seconds into the current day/night period
    isNight: false,
    structures: [],              // {kind:'campfire'|'shelter'|'signal', x, y, lit}
    wolves: [],                  // {x, y, hp, state, t}
    log: [],
    phase: 'title',              // title | play | dead | rescued
    message: '',
    messageT: 0,
    craftOpen: false,
    selectedRecipe: 0,
    time: 0,                     // total seconds played
    gathered: 0,
    built: 0,
    kills: 0,
    nightSpawned: false,
    shelterHealT: 0,
    stats: { chops: 0, eats: 0 },
  };
}

export function isNightNow(g) { return g.isNight; }

export function dayProgress(g) {
  return g.clock / (g.isNight ? NIGHT_LEN : DAY_LEN);
}

export function hasCost(g, cost) {
  for (const k of Object.keys(cost)) if ((g.inv[k] || 0) < cost[k]) return false;
  return true;
}

export function payCost(g, cost) {
  for (const k of Object.keys(cost)) g.inv[k] -= cost[k];
}

export function say(g, text) {
  g.message = text;
  g.messageT = 3.5;
  g.log.push(text);
  if (g.log.length > 6) g.log.shift();
}

export function nearStructure(g, kind, dist) {
  for (const s of g.structures) {
    if (kind && s.kind !== kind) continue;
    if (Math.hypot(s.x - g.player.x, s.y - g.player.y) < dist) return s;
  }
  return null;
}

export function update(g, dt, input) {
  if (g.phase !== 'play') return;
  g.time += dt;
  if (g.messageT > 0) g.messageT -= dt;

  // --- day / night clock ---
  g.clock += dt;
  const period = g.isNight ? NIGHT_LEN : DAY_LEN;
  if (g.clock >= period) {
    g.clock = 0;
    g.isNight = !g.isNight;
    if (g.isNight) {
      say(g, 'Night falls… something stirs in the trees.');
      g.nightSpawned = false;
    } else {
      g.day += 1;
      say(g, 'Day ' + g.day + ' — the sun rises over Ember Isle.');
      if (g.day > WIN_DAY) g.day = WIN_DAY;
    }
  }

  // --- movement (WASD / arrows), clamped to the island + shallows ---
  const p = g.player;
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx || my) {
    p.moveTarget = null; // keyboard overrides a click destination
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * p.speed * dt;
    p.y += (my / len) * p.speed * dt;
    p.dir = mx < 0 ? -1 : mx > 0 ? 1 : p.dir;
    p.moving = true;
  } else if (p.moveTarget) {
    // Click-to-move: walk toward the clicked point, stop on arrival.
    const dx = p.moveTarget.x - p.x, dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) { p.moveTarget = null; p.moving = false; }
    else {
      p.x += (dx / d) * p.speed * dt;
      p.y += (dy / d) * p.speed * dt;
      p.dir = dx < 0 ? -1 : dx > 0 ? 1 : p.dir;
      p.moving = true;
    }
  } else p.moving = false;
  p.x = Math.max(40, Math.min(WORLD_W - 40, p.x));
  p.y = Math.max(40, Math.min(WORLD_H - 40, p.y));
  // Deep water slows you to a wade.
  if (terrainAt(p.x, p.y) === 'water') {
    p.x = Math.max(40, Math.min(WORLD_W - 40, p.x));
  }
  if (p.swing > 0) p.swing -= dt;

  // --- hunger drains; starving hurts ---
  g.hunger = Math.max(0, g.hunger - dt * 0.55);
  if (g.hunger <= 0) {
    g.health = Math.max(0, g.health - dt * 2.2);
    if (Math.floor(g.time) % 5 === 0 && g.health > 0) say(g, 'You are starving! Eat berries or fish.');
  }

  // --- shelter rest heals slowly at night ---
  const shelter = nearStructure(g, 'shelter', 90);
  if (shelter && g.isNight) {
    g.shelterHealT += dt;
    if (g.shelterHealT > 1) { g.shelterHealT = 0; g.health = Math.min(100, g.health + 1); }
  }

  // --- wolves: spawn after dark, stalk, attack, fear fire ---
  if (g.isNight && !g.nightSpawned) {
    g.nightSpawned = true;
    const n = 2 + Math.min(2, g.day - 1);
    for (let i = 0; i < n; i++) spawnWolf(g, i);
  }
  updateWolves(g, dt);

  // --- campfire light keeps wolves at bay; unlit fires stay cold ---
  for (const s of g.structures) {
    if (s.kind === 'campfire' && !s.lit && nearStructure(g, 'campfire', 60) === s) {
      // lighting is a click action, handled in interact()
    }
  }

  if (g.health <= 0) {
    g.phase = 'dead';
    say(g, 'You did not survive Ember Isle.');
  }
}

function spawnWolf(g, i) {
  const ang = (i / 3) * Math.PI * 2 + g.time;
  const r = 420 + i * 40;
  g.wolves.push({
    x: Math.max(60, Math.min(WORLD_W - 60, g.player.x + Math.cos(ang) * r)),
    y: Math.max(60, Math.min(WORLD_H - 60, g.player.y + Math.sin(ang) * r)),
    hp: 2, state: 'stalk', t: 0, biteT: 0,
  });
}

function updateWolves(g, dt) {
  const p = g.player;
  const fire = nearestLitFire(g);
  const hasTorch = g.inv.torch > 0;
  for (const w of g.wolves) {
    w.t += dt;
    const dx = p.x - w.x, dy = p.y - w.y;
    const d = Math.hypot(dx, dy);
    const fireD = fire ? Math.hypot(fire.x - w.x, fire.y - w.y) : 1e9;
    if (w.hp <= 0) continue;
    // Wolves fear lit fire and a carried torch: they circle at a distance.
    if (fireD < 170 || (hasTorch && d < 130)) {
      w.state = 'fear';
      const away = Math.atan2(w.y - (fire ? fire.y : p.y), w.x - (fire ? fire.x : p.x));
      w.x += Math.cos(away) * 95 * dt;
      w.y += Math.sin(away) * 95 * dt;
      continue;
    }
    w.state = 'stalk';
    const speed = 105 + g.day * 6;
    if (d > 46) {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    } else {
      // Bite!
      w.biteT -= dt;
      if (w.biteT <= 0) {
        w.biteT = 1.4;
        g.health = Math.max(0, g.health - 8);
        say(g, 'A wolf bites you! (-8 health)');
        if (g.health <= 0) { g.phase = 'dead'; return; }
      }
    }
  }
  g.wolves = g.wolves.filter((w) => w.hp > 0);
}

export function nearestLitFire(g) {
  let best = null;
  for (const s of g.structures) {
    if ((s.kind === 'campfire' || s.kind === 'signal') && s.lit) {
      if (!best || Math.hypot(s.x - g.player.x, s.y - g.player.y) < Math.hypot(best.x - g.player.x, best.y - g.player.y)) best = s;
    }
  }
  return best;
}

// --- player actions ---------------------------------------------------------

// Click at world coordinates: gather the nearest resource, attack a wolf,
// light a campfire, or place a selected structure.
export function interact(g, wx, wy) {
  if (g.phase !== 'play') return;
  const p = g.player;

  // Attack a wolf in reach first (spear = longer reach, 2 damage).
  const reach = g.inv.spear > 0 ? 95 : 70;
  let wolf = null, wd = 1e9;
  for (const w of g.wolves) {
    if (w.hp <= 0) continue;
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < reach && d < wd) { wolf = w; wd = d; }
  }
  if (wolf) {
    p.swing = 0.28;
    wolf.hp -= g.inv.spear > 0 ? 2 : 1;
    if (wolf.hp <= 0) {
      g.kills += 1;
      say(g, 'Wolf driven off! (+1 fiber from its den)');
      g.inv.fiber = Math.min(99, g.inv.fiber + 1);
    } else say(g, 'You strike the wolf!');
    return;
  }

  // Light an unlit campfire / signal fire by clicking it.
  for (const s of g.structures) {
    if (!s.lit && Math.hypot(s.x - wx, s.y - wy) < 55) {
      s.lit = true;
      if (s.kind === 'signal') {
        if (g.day >= WIN_DAY) {
          g.phase = 'rescued';
          say(g, 'The signal fire blazes — a ship turns toward the island!');
        } else {
          say(g, 'Signal fire lit — but rescue only comes on day ' + WIN_DAY + '. Survive until then!');
        }
      } else say(g, 'Campfire lit. Warmth and light.');
      return;
    }
  }

  // Gather the nearest resource within reach of the click.
  const target = nearestGatherable(g.world, wx, wy, 90);
  const pDist = target ? Math.hypot(target.item.x - p.x, target.item.y - p.y) : 1e9;
  if (target && pDist < 130) {
    p.swing = 0.3;
    p.swingTarget = target.kind;
    gather(g, target);
    return;
  }
  // Clicked far away: just walk toward it (handled by input click-to-move).
  p.moveTarget = { x: wx, y: wy };
}

function gather(g, target) {
  const it = target.item;
  it.hp -= 1;
  g.gathered += 1;
  g.stats.chops += 1;
  if (target.kind === 'tree') {
    g.inv.wood = Math.min(99, g.inv.wood + 2);
    if (it.hp <= 0) { g.inv.wood = Math.min(99, g.inv.wood + 2); g.inv.fiber = Math.min(99, g.inv.fiber + 1); say(g, 'Tree felled! +4 wood, +1 fiber.'); }
    else say(g, 'Chop! +2 wood.');
  } else if (target.kind === 'rock') {
    g.inv.stone = Math.min(99, g.inv.stone + 2);
    say(g, it.hp <= 0 ? 'Rock mined out! +2 stone.' : 'Chip! +2 stone.');
  } else if (target.kind === 'bush') {
    const n = Math.min(it.berries, 2);
    it.berries -= n;
    g.inv.berries = Math.min(99, g.inv.berries + n);
    g.inv.fiber = Math.min(99, g.inv.fiber + 1);
    say(g, 'Picked ' + n + ' berries, +1 fiber.');
    if (it.hp <= 0 || it.berries <= 0) it.hp = 0;
  } else if (target.kind === 'fish') {
    g.inv.fish = Math.min(99, g.inv.fish + 1);
    say(g, 'Caught a fish! Cook it at a campfire.');
    if (it.hp <= 0) say(g, 'The fishing spot is fished out.');
  }
}

export function eat(g) {
  if (g.phase !== 'play') return;
  if (g.inv.cooked > 0) {
    g.inv.cooked -= 1; g.hunger = Math.min(100, g.hunger + 35); g.health = Math.min(100, g.health + 4);
    g.stats.eats += 1; say(g, 'Ate cooked fish. +35 hunger, +4 health.');
  } else if (g.inv.berries > 0) {
    g.inv.berries -= 1; g.hunger = Math.min(100, g.hunger + 14);
    g.stats.eats += 1; say(g, 'Ate berries. +14 hunger.');
  } else say(g, 'Nothing to eat — gather berries or fish first.');
}

export function cook(g) {
  if (g.phase !== 'play') return;
  const fire = nearStructure(g, 'campfire', 110);
  if (!fire || !fire.lit) { say(g, 'Stand by a lit campfire to cook.'); return; }
  if (g.inv.fish <= 0) { say(g, 'No raw fish to cook.'); return; }
  g.inv.fish -= 1; g.inv.cooked = Math.min(99, g.inv.cooked + 1);
  say(g, 'Cooked a fish over the fire. (+1 cooked fish)');
}

export function craft(g, id) {
  if (g.phase !== 'play') return false;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return false;
  if (id === 'signal' && g.day < WIN_DAY) {
    say(g, 'The signal fire is for day ' + WIN_DAY + ' — build it then, or stockpile wood now.');
    return false;
  }
  if (!hasCost(g, recipe.cost)) {
    const need = Object.entries(recipe.cost).map(([k, v]) => v + ' ' + k).join(', ');
    say(g, 'Need ' + need + ' to craft ' + recipe.name + '.');
    return false;
  }
  if (id === 'torch' || id === 'spear') {
    payCost(g, recipe.cost);
    g.inv[id] = 1;
    say(g, recipe.name + ' crafted!');
    return true;
  }
  // Structures are placed just in front of the player.
  const p = g.player;
  const ang = p.dir >= 0 ? 0 : Math.PI;
  const x = p.x + Math.cos(ang) * 70;
  const y = p.y + 55;
  payCost(g, recipe.cost);
  g.structures.push({ kind: id, x, y, lit: id !== 'shelter' ? false : true });
  g.built += 1;
  say(g, recipe.name + ' built! Click it to light it.');
  return true;
}

export function toggleCraft(g) { g.craftOpen = !g.craftOpen; }

// --- staged screenshot states (?shot=) --------------------------------------

export function applyShot(g, shot) {
  const p = g.player;
  g.phase = 'play';
  if (shot === 'start') {
    g.day = 1; g.clock = 6; g.isNight = false;
    p.x = 800; p.y = 760;
  } else if (shot === 'gather') {
    g.day = 1; g.clock = 20; g.isNight = false;
    // Stand by a tree, mid-swing, wood already in the pack.
    const tree = g.world.trees.find((t) => t.hp > 0);
    if (tree) { p.x = tree.x - 46; p.y = tree.y + 18; p.swing = 0.3; p.swingTarget = 'tree'; }
    g.inv.wood = 6; g.inv.stone = 2; g.inv.fiber = 1; g.inv.berries = 3;
    g.hunger = 86; g.health = 100;
    say(g, 'Chop! +2 wood.');
  } else if (shot === 'night') {
    g.day = 2; g.clock = 12; g.isNight = true;
    p.x = 800; p.y = 760;
    g.structures.push({ kind: 'campfire', x: 800, y: 830, lit: true });
    g.structures.push({ kind: 'shelter', x: 700, y: 830, lit: true });
    g.inv.wood = 4; g.inv.stone = 3; g.inv.torch = 1; g.inv.berries = 2; g.inv.cooked = 1;
    g.hunger = 62; g.health = 78;
    g.wolves.push({ x: 960, y: 700, hp: 2, state: 'stalk', t: 0, biteT: 0 });
    g.wolves.push({ x: 640, y: 660, hp: 2, state: 'stalk', t: 0, biteT: 0 });
    g.nightSpawned = true;
    say(g, 'Night falls… something stirs in the trees.');
  } else if (shot === 'signal') {
    g.day = 5; g.clock = 30; g.isNight = false;
    p.x = 800; p.y = 760;
    g.structures.push({ kind: 'shelter', x: 690, y: 830, lit: true });
    g.structures.push({ kind: 'campfire', x: 790, y: 850, lit: true });
    g.structures.push({ kind: 'signal', x: 880, y: 800, lit: true });
    g.inv.wood = 8; g.inv.stone = 4; g.inv.fiber = 3; g.inv.berries = 5; g.inv.cooked = 2;
    g.inv.torch = 1; g.inv.spear = 1;
    g.hunger = 74; g.health = 92;
    g.built = 3; g.gathered = 41;
    say(g, 'Signal fire lit — a ship turns toward the island!');
  } else if (shot === 'craft') {
    g.day = 2; g.clock = 45; g.isNight = false;
    p.x = 800; p.y = 760;
    g.inv.wood = 12; g.inv.stone = 7; g.inv.fiber = 6; g.inv.berries = 4; g.inv.fish = 2;
    g.craftOpen = true;
    g.hunger = 80; g.health = 96;
    say(g, 'Open the craft menu (keys 1–5) to build.');
  }
}
