// Ember Isle — canvas renderer. Everything is drawn procedurally:
// no images, no network, just shapes, so the game runs fully offline.
import { terrainAt, WORLD_W, WORLD_H } from './world.js';
import { RECIPES, ITEM_INFO, dayProgress, hasCost, WIN_DAY } from './game.js';

const TILE = 80;

export function makeCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(cam, g, vw, vh) {
  const p = g.player;
  cam.x = Math.max(0, Math.min(WORLD_W - vw, p.x - vw / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - vh, p.y - vh / 2));
}

function drawTerrain(ctx, cam, vw, vh) {
  // Sea background.
  ctx.fillStyle = '#1d6f8e';
  ctx.fillRect(0, 0, vw, vh);
  // Gentle waves.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  const t = performance.now() / 1400;
  for (let i = 0; i < 5; i++) {
    const wy = ((i * 173 + t * 40) % 240) - 40;
    ctx.beginPath();
    for (let x = 0; x <= vw; x += 24) {
      const y = wy + Math.sin(x / 90 + i * 2 + t) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Terrain tiles: grass / sand / water.
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(Math.ceil(WORLD_W / TILE), Math.ceil((cam.x + vw) / TILE));
  const y1 = Math.min(Math.ceil(WORLD_H / TILE), Math.ceil((cam.y + vh) / TILE));
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
      const terr = terrainAt(cx, cy);
      const sx = tx * TILE - cam.x, sy = ty * TILE - cam.y;
      if (terr === 'water') continue;
      if (terr === 'sand') {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#e6cf8f' : '#dfc47e';
      } else {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#5da24a' : '#559a44';
      }
      ctx.fillRect(sx, sy, TILE, TILE);
      // Speckles for texture.
      ctx.fillStyle = terr === 'sand' ? 'rgba(120,90,40,0.18)' : 'rgba(20,60,20,0.16)';
      ctx.fillRect(sx + ((tx * 37 + ty * 11) % 60), sy + ((tx * 13 + ty * 29) % 60), 3, 3);
      ctx.fillRect(sx + ((tx * 53 + ty * 7) % 60), sy + ((tx * 19 + ty * 41) % 60), 2, 2);
    }
  }
}

function drawTree(ctx, t, cam) {
  const x = t.x - cam.x, y = t.y - cam.y;
  if (x < -60 || x > 1340 || y < -80 || y > 800) return;
  if (t.hp <= 0) {
    // Stump of a felled tree.
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.ellipse(x, y, 14 * t.s, 8 * t.s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a4713a';
    ctx.beginPath(); ctx.ellipse(x, y - 2, 10 * t.s, 5 * t.s, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 5 * t.s, y - 18 * t.s, 10 * t.s, 22 * t.s);
  const sway = Math.sin(performance.now() / 900 + t.x) * 2;
  ctx.fillStyle = '#2f7d32';
  ctx.beginPath(); ctx.arc(x + sway, y - 34 * t.s, 26 * t.s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#388e3c';
  ctx.beginPath(); ctx.arc(x - 12 * t.s + sway, y - 22 * t.s, 17 * t.s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 13 * t.s + sway, y - 24 * t.s, 16 * t.s, 0, Math.PI * 2); ctx.fill();
  // Damage: fewer leaves as it is chopped.
  if (t.hp < 3) {
    ctx.fillStyle = 'rgba(90,50,20,0.5)';
    ctx.fillRect(x - 4 * t.s, y - 16 * t.s, 8 * t.s, 4 * t.s);
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x, y = r.y - cam.y;
  if (x < -60 || x > 1340 || y < -60 || y > 800) return;
  if (r.hp <= 0) {
    ctx.fillStyle = '#7a8288';
    ctx.beginPath(); ctx.ellipse(x, y, 12 * r.s, 6 * r.s, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = '#8d99ae';
  ctx.beginPath(); ctx.moveTo(x - 18 * r.s, y + 8); ctx.lineTo(x - 10 * r.s, y - 16 * r.s);
  ctx.lineTo(x + 8 * r.s, y - 18 * r.s); ctx.lineTo(x + 20 * r.s, y + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aab4c4';
  ctx.beginPath(); ctx.moveTo(x - 10 * r.s, y - 16 * r.s); ctx.lineTo(x + 8 * r.s, y - 18 * r.s);
  ctx.lineTo(x + 2 * r.s, y - 4); ctx.closePath(); ctx.fill();
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x, y = b.y - cam.y;
  if (x < -60 || x > 1340 || y < -60 || y > 800) return;
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath(); ctx.arc(x, y, 20 * b.s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#43a047';
  ctx.beginPath(); ctx.arc(x - 10 * b.s, y - 6, 12 * b.s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 11 * b.s, y - 4, 11 * b.s, 0, Math.PI * 2); ctx.fill();
  if (b.hp > 0 && b.berries > 0) {
    ctx.fillStyle = '#c1121f';
    for (let i = 0; i < Math.min(b.berries, 4); i++) {
      const bx = x + [-12, 4, 12, -3][i] * b.s, by = y + [-4, -12, -2, 6][i] * b.s;
      ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawFishSpot(ctx, f, cam, t) {
  const x = f.x - cam.x, y = f.y - cam.y;
  if (x < -60 || x > 1340 || y < -60 || y > 800) return;
  if (f.hp <= 0) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, 26 * f.s, 12 * f.s, 0, 0, Math.PI * 2); ctx.stroke();
  const fx = x + Math.sin(t * 2 + f.x) * 10;
  ctx.fillStyle = '#48cae4';
  ctx.beginPath(); ctx.ellipse(fx, y, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(fx - 8, y); ctx.lineTo(fx - 15, y - 6); ctx.lineTo(fx - 15, y + 6); ctx.closePath(); ctx.fill();
}

function drawFlower(ctx, f, cam) {
  const x = f.x - cam.x, y = f.y - cam.y;
  if (x < -40 || x > 1320 || y < -40 || y > 760) return;
  ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 12); ctx.stroke();
  ctx.fillStyle = '#ff8fa3';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 5, y - 14 + Math.sin(a) * 5, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath(); ctx.arc(x, y - 14, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawStructure(ctx, s, cam, t) {
  const x = s.x - cam.x, y = s.y - cam.y;
  if (s.kind === 'shelter') {
    ctx.fillStyle = '#7a5c3e';
    ctx.beginPath(); ctx.moveTo(x - 46, y + 14); ctx.lineTo(x, y - 34); ctx.lineTo(x + 46, y + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d4630';
    ctx.beginPath(); ctx.moveTo(x - 46, y + 14); ctx.lineTo(x, y - 34); ctx.lineTo(x, y + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.lineTo(x, y - 8); ctx.lineTo(x + 12, y + 14); ctx.closePath(); ctx.fill();
    return;
  }
  // Campfire / signal fire: stone ring + logs + flame.
  ctx.fillStyle = '#8d99ae';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 8 + 6, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 14, y + 4); ctx.lineTo(x + 14, y + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 14, y + 4); ctx.lineTo(x - 14, y + 10); ctx.stroke();
  const big = s.kind === 'signal';
  const fh = big ? 46 : 30;
  if (s.lit) {
    const fl = 1 + Math.sin(t * 9 + s.x) * 0.12;
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath(); ctx.moveTo(x - 12, y + 8);
    ctx.quadraticCurveTo(x - 8, y - fh * fl, x, y - fh * 1.25 * fl);
    ctx.quadraticCurveTo(x + 8, y - fh * fl, x + 12, y + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.moveTo(x - 7, y + 8);
    ctx.quadraticCurveTo(x - 4, y - fh * 0.55 * fl, x, y - fh * 0.7 * fl);
    ctx.quadraticCurveTo(x + 4, y - fh * 0.55 * fl, x + 7, y + 8);
    ctx.closePath(); ctx.fill();
    if (big) {
      // Smoke column from the signal fire.
      ctx.fillStyle = 'rgba(220,220,220,0.5)';
      for (let i = 0; i < 4; i++) {
        const sy = y - 60 - i * 26 - ((t * 14 + i * 30) % 26);
        ctx.beginPath(); ctx.arc(x + Math.sin(t + i * 2) * 10 + i * 6, sy, 9 + i * 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = '#4a3520';
    ctx.beginPath(); ctx.ellipse(x, y + 6, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (big) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SIGNAL FIRE', x, y - 78);
  }
}

function drawWolf(ctx, w, cam, t) {
  const x = w.x - cam.x, y = w.y - cam.y;
  if (x < -80 || x > 1360 || y < -80 || y > 800) return;
  const dir = w.x < 800 ? 1 : -1;
  const bob = Math.sin(t * 8 + w.x) * 2;
  // Body
  ctx.fillStyle = '#3d3d3d';
  ctx.beginPath(); ctx.ellipse(x, y + bob, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Head + ears + snout
  const hx = x + dir * 24;
  ctx.beginPath(); ctx.arc(hx, y - 8 + bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 6, y - 16 + bob); ctx.lineTo(hx - 2, y - 26 + bob); ctx.lineTo(hx + 2, y - 16 + bob); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 4, y - 16 + bob); ctx.lineTo(hx + 8, y - 26 + bob); ctx.lineTo(hx + 12, y - 16 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#555';
  ctx.beginPath(); ctx.moveTo(hx + dir * 10, y - 8 + bob); ctx.lineTo(hx + dir * 20, y - 4 + bob); ctx.lineTo(hx + dir * 10, y - 2 + bob); ctx.closePath(); ctx.fill();
  // Tail
  ctx.strokeStyle = '#3d3d3d'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - dir * 24, y + bob); ctx.lineTo(x - dir * 38, y - 12 + bob); ctx.stroke();
  // Legs
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 4;
  const lp = Math.sin(t * 10 + w.x) * 5;
  ctx.beginPath(); ctx.moveTo(x - 12, y + 8 + bob); ctx.lineTo(x - 12 + lp, y + 18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 12, y + 8 + bob); ctx.lineTo(x + 12 - lp, y + 18); ctx.stroke();
  // Glowing eyes — the threat is readable even at night.
  ctx.fillStyle = w.state === 'fear' ? '#ffd60a' : '#ff2e2e';
  ctx.beginPath(); ctx.arc(hx + dir * 4, y - 10 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + dir * 9, y - 10 + bob, 2.4, 0, Math.PI * 2); ctx.fill();
  // Health pips when hurt.
  if (w.hp < 2) {
    ctx.fillStyle = '#fff'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('♥'.repeat(w.hp), x, y - 30 + bob);
  }
}

function drawPlayer(ctx, g, cam, t) {
  const p = g.player;
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = p.moving ? Math.sin(t * 12) * 2 : Math.sin(t * 2) * 1;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Legs
  const lp = p.moving ? Math.sin(t * 12) * 6 : 0;
  ctx.strokeStyle = '#3d5a80'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, y + 2); ctx.lineTo(x - 4 + lp, y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, y + 2); ctx.lineTo(x + 4 - lp, y + 16); ctx.stroke();
  // Body — a torn red shirt.
  ctx.fillStyle = '#c1121f';
  ctx.beginPath(); ctx.roundRect(x - 11, y - 16 + bob, 22, 20, 6); ctx.fill();
  // Head + hair.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(x, y - 24 + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b2a1a';
  ctx.beginPath(); ctx.arc(x, y - 27 + bob, 11, Math.PI, Math.PI * 2); ctx.fill();
  // Tool in hand: axe swing when chopping, spear when owned.
  const swingA = p.swing > 0 ? Math.sin((0.3 - p.swing) / 0.3 * Math.PI) * 1.1 : 0;
  const hx = x + p.dir * 14, hy = y - 8 + bob;
  if (g.inv.spear > 0) {
    ctx.strokeStyle = '#8d6b4a'; ctx.lineWidth = 4;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.6 - swingA);
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -26); ctx.stroke();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-5, -24); ctx.lineTo(5, -24); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(0.5 + swingA);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(8, -20); ctx.lineTo(6, -28); ctx.lineTo(-6, -28); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Torch glow in hand at night.
  if (g.inv.torch > 0) {
    ctx.fillStyle = 'rgba(255,183,3,0.9)';
    ctx.beginPath(); ctx.arc(x - p.dir * 16, y - 14 + bob, 4 + Math.sin(t * 10) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // Name tag.
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('YOU', x, y - 42 + bob);
}

// --- the main frame ---------------------------------------------------------

let darkCanvas = null;
function getDarkCanvas(vw, vh) {
  if (!darkCanvas || darkCanvas.width !== vw || darkCanvas.height !== vh) {
    darkCanvas = document.createElement('canvas');
    darkCanvas.width = vw;
    darkCanvas.height = vh;
  }
  return darkCanvas;
}

export function render(ctx, g, cam, vw, vh) {
  const t = g.time;
  ctx.clearRect(0, 0, vw, vh);
  drawTerrain(ctx, cam, vw, vh);

  // World objects, sorted roughly by y so nearer things overlap correctly.
  const drawables = [];
  for (const tree of g.world.trees) drawables.push({ y: tree.y, fn: () => drawTree(ctx, tree, cam) });
  for (const rock of g.world.rocks) drawables.push({ y: rock.y, fn: () => drawRock(ctx, rock, cam) });
  for (const bush of g.world.bushes) drawables.push({ y: bush.y, fn: () => drawBush(ctx, bush, cam) });
  for (const spot of g.world.fishSpots) drawables.push({ y: spot.y, fn: () => drawFishSpot(ctx, spot, cam, t) });
  for (const fl of g.world.flowers) drawables.push({ y: fl.y, fn: () => drawFlower(ctx, fl, cam) });
  for (const s of g.structures) drawables.push({ y: s.y, fn: () => drawStructure(ctx, s, cam, t) });
  for (const w of g.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, t) });
  drawables.push({ y: g.player.y, fn: () => drawPlayer(ctx, g, cam, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Night: darkness with light pools around fires, the torch, and the player.
  // The darkness is built on an offscreen canvas (punching holes with
  // destination-out there), then composited — punching holes on the main
  // canvas would erase the scene itself.
  if (g.isNight) {
    const lights = [];
    for (const s of g.structures) {
      if (s.lit) lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: s.kind === 'signal' ? 320 : 210 });
    }
    if (g.inv.torch > 0) lights.push({ x: g.player.x - cam.x, y: g.player.y - cam.y, r: 150 });
    lights.push({ x: g.player.x - cam.x, y: g.player.y - cam.y, r: 70 });
    const dark = getDarkCanvas(vw, vh);
    const dctx = dark.getContext('2d');
    dctx.clearRect(0, 0, vw, vh);
    dctx.fillStyle = 'rgba(6,10,38,0.82)';
    dctx.fillRect(0, 0, vw, vh);
    dctx.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      const grad = dctx.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = grad;
      dctx.beginPath(); dctx.arc(L.x, L.y, L.r, 0, Math.PI * 2); dctx.fill();
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
    // Moonlight tint over everything that is lit.
    ctx.fillStyle = 'rgba(80,110,200,0.05)';
    ctx.fillRect(0, 0, vw, vh);
  }

  drawHud(ctx, g, vw, vh);
  if (g.phase === 'title') drawTitle(ctx, vw, vh);
  else if (g.phase === 'dead') drawEnd(ctx, vw, vh, 'You did not survive Ember Isle.', 'The island keeps its secrets. Press R to try again.', '#c1121f');
  else if (g.phase === 'rescued') drawEnd(ctx, vw, vh, 'RESCUED!', 'Your signal fire brought a ship on day ' + g.day + '. You survived Ember Isle!', '#2a9d8f');
}

// --- HUD --------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6); ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * frac), h, 4); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(icon + ' ' + label + ' ' + Math.round(frac * 100), x + 8, y + h - 4);
}

function drawHud(ctx, g, vw, vh) {
  const pad = 14;
  // Top-left: health + hunger.
  bar(ctx, pad, pad, 220, 20, g.health / 100, '#e63946', 'Health', '❤');
  bar(ctx, pad, pad + 28, 220, 20, g.hunger / 100, '#f4a261', 'Hunger', '🍗');
  // Top-right: day counter + sun/moon dial.
  const dw = 190, dx = vw - dw - pad;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(dx, pad, dw, 56, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Day ' + g.day + ' / ' + 5, dx + 12, pad + 22);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(g.isNight ? '☾ Night' : '☀ Day', dx + 12, pad + 44);
  // Dial: a dot travelling across an arc.
  const cx = dx + dw - 34, cy = pad + 30;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 18, Math.PI, 0); ctx.stroke();
  const prog = dayProgress(g);
  const ax = cx + Math.cos(Math.PI * (1 - prog)) * 18;
  const ay = cy - Math.sin(Math.PI * prog) * 18;
  ctx.fillStyle = g.isNight ? '#e0e6ff' : '#ffd60a';
  ctx.beginPath(); ctx.arc(ax, ay, 6, 0, Math.PI * 2); ctx.fill();

  // Message line under the bars.
  if (g.messageT > 0 && g.message) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const w = ctx.measureText(g.message).width + 24;
    ctx.beginPath(); ctx.roundRect(pad, pad + 64, Math.min(w, vw - 2 * pad), 28, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(g.message, pad + 12, pad + 83);
  }

  // Bottom: inventory bar (8 slots).
  const items = ['wood', 'stone', 'fiber', 'berries', 'fish', 'cooked', 'torch', 'spear'];
  const slot = 62, gap = 6;
  const totalW = items.length * slot + (items.length - 1) * gap;
  let ix = (vw - totalW) / 2;
  const iy = vh - slot - 12;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(ix - 8, iy - 8, totalW + 16, slot + 16, 10); ctx.fill();
  for (const id of items) {
    const info = ITEM_INFO[id];
    ctx.fillStyle = '#1f2a33';
    ctx.beginPath(); ctx.roundRect(ix, iy, slot, slot, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(info.icon, ix + slot / 2, iy + 34);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('×' + (g.inv[id] || 0), ix + slot / 2, iy + 54);
    ix += slot + gap;
  }

  // Craft menu (right side, toggled with C? no — Tab / click; keys 1–5 craft directly).
  if (g.craftOpen) {
    const mw = 300, mh = 40 + RECIPES.length * 52 + 26;
    const mx = vw - mw - pad, my = 90;
    ctx.fillStyle = 'rgba(10,20,28,0.88)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffd60a'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('🛠 Craft  (keys 1–5)', mx + 14, my + 26);
    RECIPES.forEach((r, i) => {
      const ry = my + 40 + i * 52;
      const dayLocked = r.id === 'signal' && g.day < WIN_DAY;
      const ok = hasCost(g, r.cost) && !dayLocked;
      ctx.fillStyle = i === g.selectedRecipe ? 'rgba(255,214,10,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.beginPath(); ctx.roundRect(mx + 8, ry, mw - 16, 46, 6); ctx.fill();
      ctx.fillStyle = ok ? '#fff' : '#999';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(r.key + '. ' + r.name, mx + 18, ry + 18);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#bbb';
      ctx.fillText(Object.entries(r.cost).map(([k, v]) => v + ' ' + k).join(' + '), mx + 18, ry + 36);
      ctx.fillStyle = ok ? '#7bd389' : '#e63946';
      ctx.fillText(dayLocked ? 'day 5 only' : ok ? '✓ ready' : '✗ need more', mx + mw - 86, ry + 26);
    });
    ctx.fillStyle = '#bbb'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Press Q or click ✕ to close', mx + 14, my + mh - 10);
  } else {
    // Craft hint chip, bottom-right above inventory.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.roundRect(vw - 250, vh - 108, 236, 26, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Press Q — craft menu  ·  E — eat', vw - 240, vh - 90);
  }

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(pad, vh - 108, 300, 26, 6); ctx.fill();
  ctx.fillStyle = '#ddd'; ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('WASD move · click gather / attack · E eat · C cook', pad + 10, vh - 90);
}

function drawTitle(ctx, vw, vh) {
  ctx.fillStyle = 'rgba(6,20,32,0.72)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('🔥 EMBER ISLE', vw / 2, vh / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Shipwrecked. Five days. One signal fire.', vw / 2, vh / 2 - 46);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8ef';
  ctx.fillText('Gather wood, stone and food by day. Survive the wolves by night.', vw / 2, vh / 2 - 8);
  ctx.fillText('Build a shelter, light a campfire, and on day 5 raise the signal fire.', vw / 2, vh / 2 + 20);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to begin', vw / 2, vh / 2 + 78);
  ctx.fillStyle = '#9db8c4'; ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to move · click to gather & fight · 1–5 to craft · E to eat · C to cook', vw / 2, vh / 2 + 112);
}

function drawEnd(ctx, vw, vh, title, sub, color) {
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(title, vw / 2, vh / 2 - 30);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, vw / 2, vh / 2 + 14);
  ctx.fillStyle = '#9db8c4'; ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R to play again', vw / 2, vh / 2 + 56);
}
