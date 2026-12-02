// Kebun Lestari — game loop and wiring: modes, input, day timer,
// bot smoke test and screenshot presets. The world and the drawing
// live in world.js / render.js; this file only drives them.

import { DAY_SECONDS, GARDEN_X, GARDEN_Y, GARDEN_H, GARDEN_W, PANEL_W, TOP_H, VIEW_H, VIEW_W, CROPS, cropById } from './config.js';
import { attachInput, clearPressed, moveVector, newInput, wasPressed } from './input.js';
import { render } from './render.js';
import { sfx } from './audio.js';
import { applyShot, clearGarden } from './shots.js';
import { botStep, buySeed, endDay, interactPlot, newWorld, plotAt, plotCenter, plotRect, refillCan, updateWorld } from './world.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');
const botMode = params.get('bot') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = newWorld(seed);
state.hoverPlot = -1;
const input = newInput();
attachInput(input, canvas, plotAt, true);
// Debug handle for the headless play-test (not part of gameplay).
window.__garden = { state, input };

if (shotName) {
  applyShot(state, shotName);
  document.title = `shot-${shotName}`;
} else if (botMode) {
  clearGarden(state);
  state.mode = 'play';
  state.timeScale = 1;
  document.title = 'bot-running';
} else {
  state.mode = 'title';
}

let last = performance.now();
let t = 0;
let botDone = false;

function nearestPlot(maxDist) {
  const p = state.player;
  let best = -1;
  let bestD = maxDist;
  for (let i = 0; i < state.plots.length; i++) {
    const c = plotCenter(i);
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function usePlot(index) {
  if (index < 0) return;
  const before = state.plots[index].crop;
  const result = interactPlot(state, index);
  if (result === 'plant') sfx.plant();
  else if (result === 'water') sfx.water();
  else if (result === 'harvest') { sfx.harvest(); sfx.coin(); }
  else if (result === 'pest') sfx.pest();
  else if (result === 'dry-can' || result === 'no-seed') sfx.error();
  if (before === null && result === 'plant') {
    // keep the player near the plot they just planted
  }
}

function step(dt) {
  t += dt;
  // --- global keys -------------------------------------------------------
  if (wasPressed(input, 'KeyM')) {
    state.muted = !state.muted;
  }
  if (state.mode === 'title') {
    if (wasPressed(input, 'Space') || wasPressed(input, 'Enter') || input.mouse.clicked) {
      state.mode = 'play';
      sfx.click();
    }
    input.mouse.clicked = false;
    clearPressed(input);
    return;
  }
  if (state.mode === 'over') {
    if (wasPressed(input, 'KeyR') || wasPressed(input, 'Space') || wasPressed(input, 'Enter')) {
      restart();
    }
    input.mouse.clicked = false;
    clearPressed(input);
    return;
  }
  if (wasPressed(input, 'KeyP')) {
    state.mode = state.mode === 'pause' ? 'play' : 'pause';
    sfx.click();
  }
  if (state.mode === 'pause') {
    input.mouse.clicked = false;
    clearPressed(input);
    return;
  }
  // --- play mode ---------------------------------------------------------
  if (botMode) {
    // Fast-forward: each frame advances half a game-second, so a whole
    // 20-day year simulates in about half a minute of real time.
    botStep(state, 0.5);
    updateWorld(state, 0.5);
    if (state.mode === 'over' && !botDone) {
      botDone = true;
      const result = {
        score: state.score,
        coins: state.coins,
        days: state.day - 1,
        harvested: state.stats.harvested,
        planted: state.stats.planted,
        watered: state.stats.watered,
        pestsRemoved: state.stats.pestsRemoved,
        win: state.over.win,
        mode: state.mode,
      };
      window.__botResult = result;
      document.title = 'bot-done';
    }
    input.mouse.clicked = false;
    clearPressed(input);
    return;
  }
  if (shotName) {
    // Frozen scene for the screenshot: no day timer, no input.
    input.mouse.clicked = false;
    clearPressed(input);
    return;
  }
  // movement
  const mv = moveVector(input);
  const speed = 260;
  const p = state.player;
  if (mv.x !== 0 || mv.y !== 0) {
    p.x = Math.max(GARDEN_X + 10, Math.min(GARDEN_X + GARDEN_W - 10, p.x + mv.x * speed * dt));
    p.y = Math.max(GARDEN_Y + 20, Math.min(GARDEN_Y + GARDEN_H - 10, p.y + mv.y * speed * dt));
    p.facing = mv.x !== 0 ? Math.sign(mv.x) : p.facing;
    p.tx = null;
    p.ty = null;
  } else if (p.tx !== null && p.ty !== null) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      p.tx = null;
      p.ty = null;
    } else {
      const stepLen = Math.min(dist, speed * dt);
      p.x += (dx / dist) * stepLen;
      p.y += (dy / dist) * stepLen;
      p.facing = dx !== 0 ? Math.sign(dx) : p.facing;
    }
  }
  // hover plot under the mouse
  state.hoverPlot = plotAt(input.mouse.x, input.mouse.y);
  // mouse click: panel buttons first, then garden plots
  if (input.mouse.clicked) {
    const mx = input.mouse.x;
    const my = input.mouse.y;
    input.mouse.clicked = false;
    if (mx < PANEL_W && my > TOP_H) {
      handlePanelClick(mx, my);
    } else if (state.hoverPlot >= 0) {
      const c = plotCenter(state.hoverPlot);
      p.tx = c.x;
      p.ty = c.y + 70;
      usePlot(state.hoverPlot);
    }
  }
  // seed hotkeys 1-6: select, or buy with Shift held
  for (const crop of CROPS) {
    if (wasPressed(input, `Digit${crop.key}`)) {
      if (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) {
        if (buySeed(state, crop.id)) sfx.coin();
        else sfx.error();
      } else {
        state.selectedSeed = crop.id;
        sfx.click();
      }
    }
  }
  // Space / E: use the nearest plot
  if (wasPressed(input, 'Space') || wasPressed(input, 'KeyE')) {
    const near = nearestPlot(130);
    if (near >= 0) usePlot(near);
  }
  // N: end the day early. R: refill the can at the pond.
  if (wasPressed(input, 'KeyN')) {
    endDay(state);
    sfx.day();
  }
  if (wasPressed(input, 'KeyR')) {
    refillCan(state);
    sfx.water();
  }
  updateWorld(state, dt);
  // status line for screen readers
  if (statusEl && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
    statusEl.textContent = `Hari ${state.day} dari 20, skor ${state.score}, koin Rp ${state.coins}.`;
  }
  clearPressed(input);
}

function handlePanelClick(mx, my) {
  // Seed rows: buy on click (or select when already affordable).
  let y = TOP_H + 22 + 26 - 15;
  for (const crop of CROPS) {
    if (my >= y && my < y + 30) {
      if (state.selectedSeed === crop.id) {
        if (buySeed(state, crop.id)) sfx.coin();
        else sfx.error();
      } else {
        state.selectedSeed = crop.id;
        sfx.click();
      }
      return;
    }
    y += 34;
  }
  // Pond button: refill the watering can.
  const pondTop = TOP_H + 22 + 26 + CROPS.length * 34 + 8 + 24 + 30 + 10 + 22 + 14 + 22;
  if (my >= pondTop - 12 && my < pondTop + 18) {
    refillCan(state);
    sfx.water();
  }
}

function restart() {
  const fresh = newWorld(seed + 1);
  Object.assign(state, fresh);
  state.hoverPlot = -1;
  state.mode = 'play';
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render(ctx, state, t);
  requestAnimationFrame(frame);
}

canvas.width = VIEW_W;
canvas.height = VIEW_H;
requestAnimationFrame(frame);
