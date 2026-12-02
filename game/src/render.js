// Kebun Lestari — all canvas drawing: HUD, season calendar, garden
// beds, crops at every growth stage, the farmer and the overlays.

import {
  BED_COLS, BED_ROWS, CROPS, DAY_SECONDS, DAYS_PER_SEASON, GARDEN_H,
  GARDEN_W, GARDEN_X, GARDEN_Y, PANEL_W, SEASONS, TARGET_COINS, TOTAL_DAYS,
  TOP_H, VIEW_H, VIEW_W, cropById, dayInSeason, seasonOfDay,
} from './config.js';
import { plotCenter, plotRect } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// --- Crops -----------------------------------------------------------------

function drawCrop(ctx, crop, stage, cx, cy, wilted, t) {
  // cy is the soil line; the plant grows upward from it.
  const sway = Math.sin(t * 2 + cx * 0.05) * (stage >= 2 ? 2 : 0);
  ctx.save();
  ctx.translate(cx + sway, cy);
  if (stage === 0) {
    // seeds: three dots in the soil
    ctx.fillStyle = wilted ? '#8a6d3b' : '#6b4423';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(dx, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const h = [0, 16, 30, 46, 58][stage];
  const leaf = wilted ? '#8a6d3b' : crop.leaf;
  const stem = wilted ? '#7a5a34' : '#2f7d32';
  // stem
  ctx.strokeStyle = stem;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -h / 2, 0, -h);
  ctx.stroke();
  // leaves
  ctx.fillStyle = leaf;
  const leafCount = stage + 1;
  for (let i = 0; i < leafCount; i++) {
    const ly = -8 - i * ((h - 8) / Math.max(1, leafCount - 1 || 1));
    const side = i % 2 === 0 ? -1 : 1;
    ctx.beginPath();
    ctx.ellipse(side * 10, ly, 11, 5, side * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage >= 3) {
    // fruit / head of the crop
    ctx.fillStyle = wilted ? '#9c7a4a' : crop.color;
    const fruits = stage === 4 ? 3 : 1;
    for (let i = 0; i < fruits; i++) {
      const fx = [-12, 0, 12][i];
      const fy = -h - 4 + (i === 1 ? -6 : 0);
      ctx.beginPath();
      ctx.arc(fx, fy, stage === 4 ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (stage >= 4 && !wilted) {
    // sparkle: ready to harvest
    const s = 0.6 + 0.4 * Math.sin(t * 5 + cx);
    ctx.fillStyle = `rgba(255, 235, 59, ${s})`;
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', cx - 22, cy - 52);
    ctx.fillText('✦', cx + 22, cy - 62);
  }
}

function drawPest(ctx, x, y, t) {
  const wob = Math.sin(t * 6 + x) * 2;
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + wob + 5, y - 2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', x + wob, y - 14);
}

// --- Farmer ------------------------------------------------------------------

function drawPlayer(ctx, state, t) {
  const p = state.player;
  const bob = state.mode === 'play' ? Math.sin(t * 8) * 1.5 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // body (overalls)
  ctx.fillStyle = '#2563eb';
  roundRect(ctx, -11, -6, 22, 20, 6);
  ctx.fill();
  // head
  ctx.fillStyle = '#fcd9a8';
  ctx.beginPath();
  ctx.arc(0, -16, 11, 0, Math.PI * 2);
  ctx.fill();
  // straw hat
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.ellipse(0, -20, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -22, 9, Math.PI, 0);
  ctx.fill();
  // watering can in the facing hand
  const hx = p.facing >= 0 ? 14 : -14;
  ctx.fillStyle = '#64748b';
  roundRect(ctx, hx - 7, -4, 14, 10, 3);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx + (p.facing >= 0 ? 7 : -7), 0);
  ctx.lineTo(hx + (p.facing >= 0 ? 14 : -14), -8);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(hx + (p.facing >= 0 ? 15 : -15), -9, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- HUD ---------------------------------------------------------------------

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW_W, TOP_H);
  text(ctx, '🌱 KEBUN LESTARI', 16, TOP_H / 2, 24, '#fef9c3');
  // Season calendar: 4 seasons x 5 day pips.
  const calX = 300;
  const calW = 560;
  const segW = calW / SEASONS.length;
  const season = seasonOfDay(state.day);
  SEASONS.forEach((s, si) => {
    const x = calX + si * segW;
    const active = s.name === season.name;
    ctx.fillStyle = active ? s.color : 'rgba(255,255,255,0.16)';
    roundRect(ctx, x + 3, 10, segW - 6, 44, 8);
    ctx.fill();
    text(ctx, s.name, x + segW / 2, 24, 12, active ? '#fff' : '#d1d5db', 'center');
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const dayNo = si * DAYS_PER_SEASON + d + 1;
      const filled = dayNo < state.day;
      const current = dayNo === state.day;
      ctx.beginPath();
      ctx.arc(x + 18 + d * 24, 42, current ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = current ? '#fde047' : filled ? '#fff' : 'rgba(255,255,255,0.35)';
      ctx.fill();
      if (current) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  });
  // Day + clock
  text(ctx, `Hari ${state.day}/${TOTAL_DAYS}`, calX + calW + 16, 22, 16, '#fff');
  const frac = state.mode === 'play' ? state.dayTime / DAY_SECONDS : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, calX + calW + 16, 36, 110, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  roundRect(ctx, calX + calW + 16, 36, 110 * Math.min(1, frac), 8, 4);
  ctx.fill();
  // Coins + score
  text(ctx, `🪙 Rp ${state.coins}`, VIEW_W - 260, 22, 18, '#fde047', 'right');
  text(ctx, `Skor ${state.score}`, VIEW_W - 260, 44, 14, '#fff', 'right');
  text(ctx, `Target Rp ${TARGET_COINS}`, VIEW_W - 16, 22, 13, '#bbf7d0', 'right');
  text(ctx, `${season.label} (hari ${dayInSeason(state.day)})`, VIEW_W - 16, 44, 13, '#bbf7d0', 'right');
}

function drawPanel(ctx, state, t) {
  ctx.fillStyle = '#1e3a24';
  ctx.fillRect(0, TOP_H, PANEL_W, VIEW_H - TOP_H);
  let y = TOP_H + 22;
  text(ctx, '🌱 BENIH (klik / tombol 1-6)', 12, y, 13, '#fef9c3');
  y += 26;
  for (const crop of CROPS) {
    const count = state.seeds[crop.id] || 0;
    const selected = state.selectedSeed === crop.id;
    ctx.fillStyle = selected ? '#166534' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, 8, y - 15, PANEL_W - 16, 30, 6);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(ctx, crop.key, 16, y, 13, '#fde047');
    text(ctx, `${crop.emoji} ${crop.name}`, 34, y, 14, '#fff');
    text(ctx, `Rp${crop.cost}`, PANEL_W - 64, y, 12, '#fde047', 'right');
    text(ctx, `×${count}`, PANEL_W - 16, y, 14, count > 0 ? '#fff' : '#f87171', 'right');
    y += 34;
  }
  y += 8;
  text(ctx, '🧺 PANEN', 12, y, 13, '#fef9c3');
  y += 24;
  let anyHarvest = false;
  for (const crop of CROPS) {
    const n = state.harvest[crop.id] || 0;
    if (n > 0) {
      anyHarvest = true;
      text(ctx, `${crop.emoji} ${crop.name} ×${n}`, 16, y, 14, '#fff');
      y += 22;
    }
  }
  if (!anyHarvest) {
    text(ctx, 'Belum ada panen.', 16, y, 13, '#9ca3af');
    y += 22;
  }
  y += 10;
  // Watering can
  text(ctx, '💧 EMBER SIRAM (klik kolam: isi ulang)', 12, y, 12, '#fef9c3');
  y += 22;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 12, y - 8, PANEL_W - 24, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  roundRect(ctx, 12, y - 8, (PANEL_W - 24) * (state.water / 10), 14, 7);
  ctx.fill();
  text(ctx, `${state.water}/10`, PANEL_W - 16, y + 16, 12, '#fff', 'right');
  y += 44;
  // Pond
  ctx.fillStyle = '#0ea5e9';
  roundRect(ctx, 12, y - 12, PANEL_W - 24, 30, 8);
  ctx.fill();
  text(ctx, '🏞️ KOLAM — klik: isi ember', PANEL_W / 2, y + 3, 13, '#fff', 'center');
  y += 44;
  text(ctx, 'Cara main:', 12, y, 13, '#fef9c3');
  y += 20;
  for (const line of [
    'WASD / panah: jalan',
    'Klik petak: tanam / siram / panen',
    'Spasi / E: pakai petak di depan',
    'N: akhiri hari • P: jeda • M: suara',
  ]) {
    text(ctx, line, 12, y, 12, '#d1d5db');
    y += 18;
  }
}

// --- Garden ------------------------------------------------------------------

function drawGarden(ctx, state, t) {
  const season = seasonOfDay(state.day);
  // grass
  const grad = ctx.createLinearGradient(0, TOP_H, 0, VIEW_H);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(0.25, '#86c06c');
  grad.addColorStop(1, '#5da24a');
  ctx.fillStyle = grad;
  ctx.fillRect(GARDEN_X - 8, GARDEN_Y - 8, GARDEN_W + 16, GARDEN_H + 16);
  // decorative flowers
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 10; i++) {
    const fx = GARDEN_X + 30 + i * 103;
    const fy = GARDEN_Y + GARDEN_H - 12 + Math.sin(i * 2.3) * 4;
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < BED_ROWS * BED_COLS; i++) {
    const plot = state.plots[i];
    const r = plotRect(i);
    // bed frame
    ctx.fillStyle = '#7c4a21';
    roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8);
    ctx.fill();
    // soil
    ctx.fillStyle = plot.watered ? '#4a2f18' : '#8b5a2b';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    // soil dots
    ctx.fillStyle = plot.watered ? '#3a2412' : '#74491f';
    for (let d = 0; d < 5; d++) {
      ctx.beginPath();
      ctx.arc(r.x + 18 + d * 28, r.y + r.h - 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (plot.crop) {
      const crop = cropById(plot.crop);
      drawCrop(ctx, crop, plot.stage, r.x + r.w / 2, r.y + r.h - 18, plot.wilted, t);
      if (plot.pest) drawPest(ctx, r.x + r.w - 22, r.y + 24, t);
      if (plot.wilted && plot.stage < crop.stages) {
        text(ctx, 'LAYU — siram!', r.x + r.w / 2, r.y + 16, 11, '#fca5a5', 'center');
      }
      if (plot.stage >= crop.stages) {
        text(ctx, 'SIAP PANEN', r.x + r.w / 2, r.y + 16, 11, '#fde047', 'center');
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('petak kosong', r.x + r.w / 2, r.y + r.h / 2);
    }
  }
  // hover highlight on the plot under the mouse
  if (state.hoverPlot >= 0 && state.mode === 'play') {
    const r = plotRect(state.hoverPlot);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 8);
    ctx.stroke();
  }
  // floating messages
  ctx.textAlign = 'center';
  for (const m of state.messages) {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, m.x, m.y - (1.6 - m.ttl) * 24);
    ctx.globalAlpha = 1;
  }
}

// --- Overlays ------------------------------------------------------------------

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(10, 40, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  text(ctx, '🌱 KEBUN LESTARI 🌱', cx, 170, 56, '#fef9c3', 'center');
  text(ctx, 'Tanam, siram, dan panen sebelum musim berakhir!', cx, 225, 22, '#fff', 'center');
  const lines = [
    'Tanam benih di petak kosong, siram setiap hari, dan panen saat matang.',
    'Setiap musim memberi bonus pada tanaman tertentu — baca kalender musim!',
    'Waspada ulat: klik untuk membasmi sebelum ia memakan tanamanmu.',
    'Raih Rp 500 sebelum Hari 20 untuk PANEN RAYA!',
  ];
  lines.forEach((l, i) => text(ctx, l, cx, 275 + i * 30, 17, '#d1fae5', 'center'));
  text(ctx, 'WASD / panah bergerak  •  Klik petak untuk beraksi  •  1-6 pilih benih', cx, 430, 17, '#fde047', 'center');
  text(ctx, 'Spasi / E pakai petak  •  N akhiri hari  •  P jeda', cx, 460, 17, '#fde047', 'center');
  const pulse = 0.65 + 0.35 * Math.sin(t * 4);
  ctx.globalAlpha = pulse;
  text(ctx, 'TEKAN SPASI ATAU KLIK UNTUK MULAI', cx, 540, 26, '#fff', 'center');
  ctx.globalAlpha = 1;
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, '⏸ JEDA', VIEW_W / 2, VIEW_H / 2 - 10, 44, '#fff', 'center');
  text(ctx, 'Tekan P untuk lanjut', VIEW_W / 2, VIEW_H / 2 + 40, 18, '#d1d5db', 'center');
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 40, 18, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  const o = state.over;
  text(ctx, o.win ? '🎉 PANEN RAYA! 🎉' : '🌾 MUSIM BERAKHIR', cx, 180, 48, '#fef9c3', 'center');
  text(ctx, o.win ? 'Target Rp 500 tercapai — kebunmu luar biasa!' : `Target Rp ${TARGET_COINS} belum tercapai — coba lagi musim depan!`, cx, 235, 20, '#fff', 'center');
  const rows = [
    `Skor akhir: Rp ${o.score}`,
    `Koin tersisa: Rp ${o.coins}`,
    `Panen: ${o.harvested} tanaman  •  Ditanam: ${o.planted} benih`,
    `Bertahan: ${TOTAL_DAYS} hari, 4 musim`,
  ];
  rows.forEach((r, i) => text(ctx, r, cx, 300 + i * 36, 20, '#d1fae5', 'center'));
  text(ctx, 'TEKAN R / SPASI UNTUK MAIN LAGI', cx, 500, 22, '#fde047', 'center');
}

export function render(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawGarden(ctx, state, t);
  drawPlayer(ctx, state, t);
  drawTopBar(ctx, state);
  drawPanel(ctx, state, t);
  if (state.mode === 'title') drawTitle(ctx, state, t);
  else if (state.mode === 'pause') drawPause(ctx);
  else if (state.mode === 'over') drawOver(ctx, state);
}
