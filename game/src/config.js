// Kebun Lestari — configuration: crops, seasons, economy and layout.
// All tuning lives here so the rest of the game reads one source of truth.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOP_H = 64; // top HUD bar height
export const PANEL_W = 216; // left inventory panel width
export const GARDEN_X = PANEL_W + 16;
export const GARDEN_Y = TOP_H + 16;
export const GARDEN_W = VIEW_W - GARDEN_X - 16;
export const GARDEN_H = VIEW_H - GARDEN_Y - 16;

// A game year is 20 days: 4 seasons of 5 days each.
export const DAYS_PER_SEASON = 5;
export const TOTAL_DAYS = 20;
export const DAY_SECONDS = 45; // one in-game day lasts 45 real seconds
export const TARGET_COINS = 500; // reach this by day 20 for a PANEN RAYA!

export const SEASONS = [
  { name: 'HUJAN', label: 'Musim Hujan', color: '#3b82f6', sky: '#bfe3ff', bonus: ['wortel', 'tomat', 'padi'] },
  { name: 'KEMARAU', label: 'Musim Kemarau', color: '#f59e0b', sky: '#ffe9b8', bonus: ['cabai'] },
  { name: 'PANCAROBA', label: 'Musim Pancaroba', color: '#a855f7', sky: '#e6d6ff', bonus: ['bayam'] },
  { name: 'PANEN', label: 'Musim Panen', color: '#22c55e', sky: '#c8f5d2', bonus: ['jagung'] },
];

// Crops: growthDays = days of watered growth to reach maturity (stage 4).
// A watered plot advances one stage per day; a dry plot half a stage
// (a quarter in KEMARAU). A crop in its bonus season grows twice as fast.
export const CROPS = [
  { id: 'bayam', name: 'Bayam', key: '1', cost: 5, sell: 12, stages: 2, color: '#16a34a', leaf: '#4ade80', emoji: '🥬' },
  { id: 'wortel', name: 'Wortel', key: '2', cost: 8, sell: 18, stages: 2, color: '#ea580c', leaf: '#fb923c', emoji: '🥕' },
  { id: 'cabai', name: 'Cabai', key: '3', cost: 12, sell: 30, stages: 3, color: '#dc2626', leaf: '#f87171', emoji: '🌶️' },
  { id: 'tomat', name: 'Tomat', key: '4', cost: 10, sell: 26, stages: 3, color: '#e11d48', leaf: '#fb7185', emoji: '🍅' },
  { id: 'padi', name: 'Padi', key: '5', cost: 15, sell: 45, stages: 4, color: '#ca8a04', leaf: '#facc15', emoji: '🌾' },
  { id: 'jagung', name: 'Jagung', key: '6', cost: 20, sell: 60, stages: 5, color: '#eab308', leaf: '#fde047', emoji: '🌽' },
];

export const BED_ROWS = 4;
export const BED_COLS = 6;
export const CAN_CAPACITY = 10; // watering-can units; 1 per watering
export const START_COINS = 30;
export const START_SEEDS = { bayam: 3, wortel: 2, cabai: 1, tomat: 2, padi: 1, jagung: 1 };
export const PEST_CHANCE = 0.14; // per growing crop, each morning
export const PEST_PENALTY_DAYS = 1; // an infested crop loses a day of growth

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

export function seasonOfDay(day) {
  const idx = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[idx];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}
