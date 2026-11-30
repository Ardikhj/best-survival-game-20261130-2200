// Ember Isle — keyboard + mouse input, translated into game actions.
import { interact, eat, cook, craft, toggleCraft, RECIPES, newGame } from './game.js';

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    onKey: null, // set by main.js: (key) => void for one-shot actions
    cam: null,   // set by main.js so clicks map to world coordinates
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); return; }
    if (e.repeat) return;
    if (input.onKey) input.onKey(e.code);
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!input.cam) return;
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    const wx = sx + input.cam.x;
    const wy = sy + input.cam.y;
    if (input.onClick) input.onClick(wx, wy, sx, sy);
  });

  return input;
}

// One-shot key actions, shared by the live game and the playtest driver.
export function handleKey(g, code) {
  if (code === 'Enter' || code === 'Space') {
    if (g.phase === 'title') { g.phase = 'play'; return true; }
    return false;
  }
  if (code === 'KeyR' && (g.phase === 'dead' || g.phase === 'rescued')) {
    const fresh = newGame(g.seed);
    Object.keys(fresh).forEach((k) => { g[k] = fresh[k]; });
    g.phase = 'play';
    return true;
  }
  if (g.phase !== 'play') return false;
  if (code === 'KeyE') { eat(g); return true; }
  if (code === 'KeyC') { cook(g); return true; }
  if (code === 'KeyQ') { toggleCraft(g); return true; }
  const recipe = RECIPES.find((r) => 'Digit' + r.key === code || 'Numpad' + r.key === code);
  if (recipe) {
    g.selectedRecipe = RECIPES.indexOf(recipe);
    craft(g, recipe.id);
    return true;
  }
  if (code === 'ArrowUp' || code === 'ArrowDown') {
    if (g.craftOpen) {
      const d = code === 'ArrowDown' ? 1 : -1;
      g.selectedRecipe = (g.selectedRecipe + d + RECIPES.length) % RECIPES.length;
      return true;
    }
  }
  return false;
}
