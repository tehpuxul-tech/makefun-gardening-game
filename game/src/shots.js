// Kebun Lestari — screenshot presets (?shot=<name>&seed=1) and the
// bot smoke-test hook. Presets stage the garden so each screenshot
// shows a different, complete moment of the game.

import { cropById } from './config.js';
import { newPlot, plotCenter } from './world.js';

function setPlot(state, index, cropId, stage, opts = {}) {
  const crop = cropById(cropId);
  const plot = state.plots[index];
  plot.crop = cropId;
  plot.stage = Math.min(stage, crop.stages);
  plot.progress = opts.progress ?? 0.4;
  plot.watered = opts.watered ?? false;
  plot.pest = opts.pest ?? false;
  plot.wilted = opts.wilted ?? false;
  plot.dryDays = opts.dryDays ?? 0;
  plot.readyDays = 0;
  return plot;
}

function placePlayer(state, plotIndex, dx = 0, dy = 40) {
  const c = plotCenter(plotIndex);
  state.player.x = c.x + dx;
  state.player.y = c.y + dy + 60;
  state.player.tx = null;
  state.player.ty = null;
}

export const SHOT_NAMES = ['start', 'plant', 'water', 'harvest'];

// Stage a fixed scene for a screenshot. The world keeps its own seed
// so the scene is identical every time it is taken.
export function applyShot(state, name) {
  state.mode = 'play';
  state.dayTime = 12; // mid-morning light for every shot
  state.messages = [];
  if (name === 'start') {
    state.mode = 'title';
    return;
  }
  if (name === 'plant') {
    state.day = 1;
    state.coins = 30;
    state.score = 0;
    state.selectedSeed = 'cabai';
    setPlot(state, 0, 'bayam', 1, { progress: 0.6 });
    setPlot(state, 1, 'wortel', 0, { progress: 0.3 });
    setPlot(state, 2, 'cabai', 1, { progress: 0.8 });
    setPlot(state, 3, 'tomat', 0, { progress: 0.1 });
    setPlot(state, 7, 'padi', 1, { progress: 0.5 });
    setPlot(state, 8, 'jagung', 0, { progress: 0.2 });
    placePlayer(state, 2, -10, 30);
    return;
  }
  if (name === 'water') {
    state.day = 6; // KEMARAU, day 1
    state.coins = 145;
    state.score = 145;
    state.water = 6;
    state.selectedSeed = 'tomat';
    state.harvest = { bayam: 2, wortel: 1 };
    setPlot(state, 0, 'bayam', 2, { watered: true, progress: 0.5 });
    setPlot(state, 1, 'wortel', 3, { watered: true, progress: 0.2 });
    setPlot(state, 2, 'cabai', 2, { progress: 0.7 });
    setPlot(state, 3, 'tomat', 3, { watered: true, progress: 0.9 });
    setPlot(state, 6, 'padi', 2, { watered: true, progress: 0.4 });
    setPlot(state, 7, 'jagung', 1, { progress: 0.6 });
    setPlot(state, 8, 'tomat', 2, { watered: true, progress: 0.3, pest: true });
    setPlot(state, 9, 'cabai', 3, { progress: 0.8 });
    setPlot(state, 12, 'wortel', 1, { watered: true, progress: 0.5 });
    setPlot(state, 13, 'bayam', 3, { progress: 0.4 });
    placePlayer(state, 3, 0, 30);
    return;
  }
  if (name === 'harvest') {
    state.day = 11; // PANCAROBA, day 1
    state.coins = 320;
    state.score = 320;
    state.water = 8;
    state.selectedSeed = 'jagung';
    state.harvest = { bayam: 6, wortel: 4, tomat: 5, cabai: 2 };
    setPlot(state, 0, 'bayam', 2, { watered: true, progress: 0.5 });
    setPlot(state, 1, 'wortel', 2, { progress: 0.9 });
    setPlot(state, 2, 'cabai', 3, { watered: true, progress: 0.6 });
    setPlot(state, 3, 'tomat', 3, { watered: true, progress: 0.2 });
    setPlot(state, 6, 'padi', 4, { progress: 0 });
    setPlot(state, 7, 'jagung', 3, { progress: 0.7 });
    setPlot(state, 8, 'tomat', 3, { progress: 0 });
    setPlot(state, 9, 'cabai', 3, { progress: 0 });
    setPlot(state, 12, 'wortel', 2, { watered: true, progress: 0.8 });
    setPlot(state, 13, 'bayam', 2, { progress: 0 });
    setPlot(state, 14, 'jagung', 5, { progress: 0 });
    placePlayer(state, 8, 10, 30);
    return;
  }
}

// Reset every plot (used by the bot smoke test to start clean).
export function clearGarden(state) {
  for (let i = 0; i < state.plots.length; i++) state.plots[i] = newPlot();
}
