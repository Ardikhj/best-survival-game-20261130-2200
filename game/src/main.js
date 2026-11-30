// Ember Isle — bootstrap: build the game, wire input, run the loop.
// Staged screenshots: ?shot=start|gather|night|signal|craft&seed=1
// freezes the simulation so the frame is reproducible.
import { newGame, update, interact, applyShot, VIEW_W, VIEW_H } from './game.js';
import { render, makeCamera, updateCamera } from './render.js';
import { createInput, handleKey } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const g = newGame(seed);
const cam = makeCamera();
const input = createInput(canvas);
input.cam = cam;

if (shot) {
  applyShot(g, shot);
  g.phase = 'play';
} else {
  g.phase = 'title';
}

input.onKey = (code) => { handleKey(g, code); };
input.onClick = (wx, wy) => {
  if (g.phase === 'title') { g.phase = 'play'; return; }
  if (g.phase === 'play') interact(g, wx, wy);
};

// Expose the game for the playtest driver and for curious players.
window.__ember = { game: g, cam };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(g, dt, input);
  else g.time += dt; // keep flame/water animation alive, but freeze rules
  updateCamera(cam, g, VIEW_W, VIEW_H);
  render(ctx, g, cam, VIEW_W, VIEW_H);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
