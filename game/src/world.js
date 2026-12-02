// Kebun Lestari — world state and rules: planting, watering, growth,
// pests, seasons, days and the harvest economy. No drawing here.

import {
  BED_COLS, BED_ROWS, CAN_CAPACITY, CROPS, DAY_SECONDS, DAYS_PER_SEASON,
  GARDEN_H, GARDEN_W, GARDEN_X, GARDEN_Y, PEST_CHANCE, SEASONS,
  START_COINS, START_SEEDS, TARGET_COINS, TOTAL_DAYS, cropById,
  dayInSeason, seasonOfDay,
} from './config.js';
import { makeRng } from './random.js';

export const PLOT_W = Math.floor((GARDEN_W - (BED_COLS - 1) * 14) / BED_COLS);
export const PLOT_H = Math.floor((GARDEN_H - (BED_ROWS - 1) * 14) / BED_ROWS);

export function plotRect(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  return {
    x: GARDEN_X + col * (PLOT_W + 14),
    y: GARDEN_Y + row * (PLOT_H + 14),
    w: PLOT_W,
    h: PLOT_H,
  };
}

export function plotAt(px, py) {
  for (let i = 0; i < BED_ROWS * BED_COLS; i++) {
    const r = plotRect(i);
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
  }
  return -1;
}

export function plotCenter(index) {
  const r = plotRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function newPlot() {
  return { crop: null, stage: 0, progress: 0, watered: false, dryDays: 0, pest: false, wilted: false, readyDays: 0 };
}

export function newWorld(seed) {
  const rng = makeRng(seed);
  const plots = [];
  for (let i = 0; i < BED_ROWS * BED_COLS; i++) plots.push(newPlot());
  return {
    mode: 'title',
    seed,
    rng,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    score: 0,
    seeds: { ...START_SEEDS },
    harvest: {},
    water: CAN_CAPACITY,
    selectedSeed: 'bayam',
    plots,
    player: { x: GARDEN_X + GARDEN_W / 2, y: GARDEN_Y + GARDEN_H - 60, tx: null, ty: null, facing: 1 },
    stats: { planted: 0, watered: 0, harvested: 0, pestsRemoved: 0, coinsEarned: 0, daysPlayed: 0 },
    messages: [],
    over: null,
    muted: false,
    timeScale: 1,
  };
}

export function seasonNow(state) {
  return seasonOfDay(state.day);
}

export function isBonusSeason(state, cropId) {
  return seasonNow(state).bonus.includes(cropId);
}

// What happens when the player uses the current tool on a plot.
// Returns a short label for the popup / sound, or null when nothing applies.
export function interactPlot(state, index) {
  const plot = state.plots[index];
  if (!plot) return null;
  if (plot.pest) {
    plot.pest = false;
    state.stats.pestsRemoved++;
    addMessage(state, 'Ulat dibasmi!', plotCenter(index));
    return 'pest';
  }
  if (plot.crop) {
    const crop = cropById(plot.crop);
    if (plot.stage >= crop.stages) {
      // Harvest: produce goes to the harvest inventory and sells at once.
      state.harvest[plot.crop] = (state.harvest[plot.crop] || 0) + 1;
      state.coins += crop.sell;
      state.score += crop.sell;
      state.stats.coinsEarned += crop.sell;
      state.stats.harvested++;
      addMessage(state, `+Rp${crop.sell} ${crop.name}`, plotCenter(index));
      state.plots[index] = newPlot();
      return 'harvest';
    }
    if (!plot.watered) {
      if (state.water <= 0) {
        addMessage(state, 'Ember kosong! Klik kolam untuk isi ulang.', plotCenter(index));
        return 'dry-can';
      }
      state.water -= 1;
      plot.watered = true;
      plot.wilted = false;
      plot.dryDays = 0;
      state.stats.watered++;
      addMessage(state, 'Disiram 💧', plotCenter(index));
      return 'water';
    }
    return null; // already watered, nothing to do
  }
  // Empty plot: plant the selected seed.
  const seed = state.selectedSeed;
  if ((state.seeds[seed] || 0) <= 0) {
    addMessage(state, `Benih ${cropById(seed).name} habis — beli dulu (tombol 1-6).`, plotCenter(index));
    return 'no-seed';
  }
  state.seeds[seed]--;
  plot.crop = seed;
  plot.stage = 0;
  plot.progress = 0;
  plot.watered = false;
  plot.dryDays = 0;
  plot.pest = false;
  plot.wilted = false;
  plot.readyDays = 0;
  state.stats.planted++;
  addMessage(state, `${cropById(seed).name} ditanam 🌱`, plotCenter(index));
  return 'plant';
}

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop) return false;
  if (state.coins < crop.cost) return false;
  state.coins -= crop.cost;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  return true;
}

export function refillCan(state) {
  state.water = CAN_CAPACITY;
}

export function addMessage(state, text, at) {
  state.messages.push({ text, x: at.x, y: at.y, ttl: 1.6 });
  if (state.messages.length > 8) state.messages.shift();
}

export function endDay(state) {
  const season = seasonNow(state);
  const dryRate = season.name === 'KEMARAU' ? 0.25 : 0.5;
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    const crop = cropById(plot.crop);
    if (plot.pest) {
      // Pests eat a day of growth; the crop stays put.
      plot.watered = false;
      continue;
    }
    if (plot.stage >= crop.stages) {
      plot.readyDays++;
      plot.watered = false;
      continue;
    }
    let gain = plot.watered ? 1 : dryRate;
    if (plot.watered && isBonusSeason(state, plot.crop)) gain *= 2;
    if (!plot.watered) {
      plot.dryDays++;
      if (plot.dryDays >= 2) plot.wilted = true;
    }
    plot.progress += gain;
    while (plot.progress >= 1 && plot.stage < crop.stages) {
      plot.progress -= 1;
      plot.stage++;
    }
    if (plot.stage >= crop.stages) {
      plot.stage = crop.stages;
      plot.progress = 0;
      plot.readyDays = 0;
    }
    plot.watered = false;
  }
  // New pests arrive with the morning.
  for (const plot of state.plots) {
    if (plot.crop && !plot.pest && state.rng.chance(PEST_CHANCE)) plot.pest = true;
  }
  state.day++;
  state.dayTime = 0;
  state.water = CAN_CAPACITY;
  state.stats.daysPlayed++;
  if (state.day > TOTAL_DAYS) {
    state.mode = 'over';
    state.over = {
      win: state.score >= TARGET_COINS,
      score: state.score,
      coins: state.coins,
      harvested: state.stats.harvested,
      planted: state.stats.planted,
    };
  }
}

export function updateWorld(state, dt) {
  if (state.mode !== 'play') return;
  state.dayTime += dt;
  for (const m of state.messages) m.ttl -= dt;
  state.messages = state.messages.filter((m) => m.ttl > 0);
  if (state.dayTime >= DAY_SECONDS) endDay(state);
}

// --- Bot driver (smoke test): plays the garden on its own. -------------
// Picks the best job each tick: harvest ready crops, clear pests, water
// thirsty plots, plant empty beds, buy seeds when broke on stock.

export function botStep(state, dt) {
  const speed = 420;
  const p = state.player;
  const ready = [];
  const pests = [];
  const thirsty = [];
  const empty = [];
  state.plots.forEach((plot, i) => {
    if (!plot.crop) { empty.push(i); return; }
    const crop = cropById(plot.crop);
    if (plot.pest) pests.push(i);
    else if (plot.stage >= crop.stages) ready.push(i);
    else if (!plot.watered) thirsty.push(i);
  });

  // Buy seeds when the pouch is empty and coins allow it.
  const seedTotal = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  if (seedTotal === 0 && empty.length > 0) {
    const affordable = CROPS.filter((c) => state.coins >= c.cost);
    if (affordable.length > 0) {
      const pick = affordable.sort((a, b) => a.stages - b.stages)[0];
      buySeed(state, pick.id);
      state.selectedSeed = pick.id;
    }
  }

  let target = null;
  let job = null;
  if (ready.length > 0) { target = ready[0]; job = 'harvest'; }
  else if (pests.length > 0) { target = pests[0]; job = 'pest'; }
  else if (thirsty.length > 0 && state.water > 0) { target = thirsty[0]; job = 'water'; }
  else if (empty.length > 0 && seedTotal > 0) {
    // Plant the fastest crop we hold that likes this season.
    const held = CROPS.filter((c) => (state.seeds[c.id] || 0) > 0);
    held.sort((a, b) => (isBonusSeason(state, b.id) - isBonusSeason(state, a.id)) || (a.stages - b.stages));
    state.selectedSeed = held[0].id;
    target = empty[0];
    job = 'plant';
  }
  if (state.water === 0 && thirsty.length > 0) {
    refillCan(state); // the bot tops up at the pond between jobs
  }
  if (target === null) {
    // Nothing to do: end the day early.
    if (state.dayTime > 5) endDay(state);
    return;
  }
  const c = plotCenter(target);
  const dx = c.x - p.x;
  const dy = c.y - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 70) {
    interactPlot(state, target);
    return;
  }
  const step = Math.min(dist, speed * dt);
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  p.facing = dx >= 0 ? 1 : -1;
}
