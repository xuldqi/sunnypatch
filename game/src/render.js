// Sunnypatch — everything the eye sees: the beds and their crops at every
// stage of growth, the gardener with the watering can in hand, the pond, the
// season calendar, the seed and harvest inventories, the orders and the shop.
// It also owns hitTest: every clickable rectangle on screen, so main.js never
// guesses where a button is.
import {
  CAN_CAPACITY, CROP_ORDER, CROPS, FERTILIZER_PRICE, GOAL_COINS, MAX_MOISTURE,
  SEASONS, SPRAY_PRICE, START_PLOTS, TOTAL_DAYS, UPGRADES,
} from './config.js';
import { COMPOST_RECT, GARDEN, POND_RECT, cropSellPrice, plotRect, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const SIDEBAR = { x: 940, w: 304 };
const FONT = '13px system-ui, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Every clickable rectangle, computed from the state alone. The sidebar is
 * one stacked column; these Y values are shared with drawSidebar below. */
const SB = {
  calLabel: 104, calRow1: 112, calRow2: 134,
  coins: 170, coinsSub: 188,
  toolsLabel: 206, toolRow1: 214, toolRow2: 258, toolH: 40,
  seedLabel: 312, seedRow0: 322, seedRowH: 21,
  harvestLabel: 462, basketText: 478, sellY: 486, sellH: 26,
  ordersLabel: 526, orderRow0: 536, orderRowH: 38, orderH: 34,
  upgradesLabel: 660, upRow1: 670, upRow2: 700, upH: 26,
  endDayY: 736, endDayH: 28,
};

function computeLayout(state) {
  const L = { tools: {}, seeds: {}, buySeed: {}, harvest: {}, orders: {}, upgrades: {} };
  const x = SIDEBAR.x;
  // Tool palette: two rows of five, under the coins.
  const toolIds = ['hoe', ...CROP_ORDER.map((c) => `seed:${c}`), 'can', 'fertilizer', 'spray'];
  toolIds.forEach((tool, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    L.tools[tool] = { x: x + col * 61, y: row === 0 ? SB.toolRow1 : SB.toolRow2, w: 57, h: SB.toolH };
  });
  // Seed shop rows: name + count + buy button.
  CROP_ORDER.forEach((crop, i) => {
    const y = SB.seedRow0 + i * SB.seedRowH;
    L.seeds[crop] = { x, y, w: 304, h: SB.seedRowH };
    L.buySeed[crop] = { x: x + 224, y: y + 1, w: 80, h: 19 };
  });
  // Orders: one card each, deliver button at the right.
  state.orders.forEach((order, i) => {
    const y = SB.orderRow0 + i * SB.orderRowH;
    L.orders[order.id] = { x, y, w: 304, h: SB.orderH };
  });
  // Upgrades: two by two.
  UPGRADES.forEach((up, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    L.upgrades[up.id] = { x: x + col * 154, y: row === 0 ? SB.upRow1 : SB.upRow2, w: 150, h: SB.upH };
  });
  L.sell = { x, y: SB.sellY, w: 148, h: SB.sellH };
  L.buySupply = {
    fertilizer: { x: x + 160, y: SB.sellY, w: 66, h: SB.sellH },
    spray: { x: x + 232, y: SB.sellY, w: 66, h: SB.sellH },
  };
  L.endDay = { x, y: SB.endDayY, w: 304, h: SB.endDayH };
  L.pond = POND_RECT;
  L.compost = COMPOST_RECT;
  L.plots = state.plots.map((_, i) => plotRect(i));
  return L;
}

export function hitTest(state, px, py) {
  const L = computeLayout(state);
  const inside = (r) => r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  for (let i = 0; i < state.plots.length; i++) {
    if (inside(L.plots[i])) return { kind: 'plot', index: i };
  }
  if (inside(L.pond)) return { kind: 'pond' };
  if (inside(L.endDay)) return { kind: 'end-day' };
  if (inside(L.sell)) return { kind: 'sell' };
  for (const [kind, r] of Object.entries(L.buySupply)) if (inside(r)) return { kind: 'buy-supply', supply: kind };
  for (const [tool, r] of Object.entries(L.tools)) if (inside(r)) return { kind: 'tool', tool };
  for (const [crop, r] of Object.entries(L.buySeed)) if (inside(r)) return { kind: 'buy-seed', crop };
  for (const order of state.orders) if (inside(L.orders[order.id])) return { kind: 'deliver', id: order.id };
  for (const [id, r] of Object.entries(L.upgrades)) if (inside(r)) return { kind: 'upgrade', id };
  return null;
}

function drawLeaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One crop at its growth stage, drawn at the centre of its bed. */
function drawCrop(ctx, cropId, growth, cx, cy, t) {
  const crop = CROPS[cropId];
  const sway = Math.sin(t * 1.6 + cx) * 2;
  if (growth < 0.25) {
    drawLeaf(ctx, cx - 5, cy + 6, 12, -0.5, crop.leaf);
    drawLeaf(ctx, cx + 5, cy + 6, 12, 0.5, crop.leaf);
    ctx.fillStyle = '#5da24a';
    ctx.fillRect(cx - 1, cy - 4, 2, 10);
    return;
  }
  if (cropId === 'sunflower') {
    ctx.strokeStyle = '#4c8a3f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 22);
    ctx.lineTo(cx + sway, cy - 26 - growth * 14);
    ctx.stroke();
    drawLeaf(ctx, cx - 8, cy + 2, 18, -0.7, crop.leaf);
    drawLeaf(ctx, cx + 8, cy + 6, 18, 0.7, crop.leaf);
    const hy = cy - 30 - growth * 14;
    const r = 10 + growth * 8;
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx + sway, hy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4a1f';
    ctx.beginPath();
    ctx.arc(cx + sway, hy, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (cropId === 'pumpkin') {
    const r = 12 + growth * 20;
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a1e';
    ctx.lineWidth = 2;
    for (const off of [-0.4, 0, 0.4]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14, r * (1 - Math.abs(off)), r * 0.72, 0, -1.2, 1.2);
      ctx.stroke();
    }
    drawLeaf(ctx, cx - r * 0.5, cy - 2, 18, -0.6, crop.leaf);
    drawLeaf(ctx, cx + r * 0.5, cy - 2, 18, 0.6, crop.leaf);
    return;
  }
  if (cropId === 'lettuce') {
    const r = 8 + growth * 16;
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Radish, carrot and tomato: stems, leaves, then the fruit itself.
  const stemH = 14 + growth * 18;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 20);
  ctx.lineTo(cx + sway, cy + 20 - stemH);
  ctx.stroke();
  drawLeaf(ctx, cx - 6, cy + 14 - stemH * 0.5, 16, -0.7, crop.leaf);
  drawLeaf(ctx, cx + 6, cy + 16 - stemH * 0.5, 16, 0.7, crop.leaf);
  if (growth >= 0.6) {
    const fruits = cropId === 'tomato' ? 3 : 1;
    for (let i = 0; i < fruits; i++) {
      const fx = cx + (i - (fruits - 1) / 2) * 16;
      const fy = cy + 8 - i * 4;
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(fx, fy, cropId === 'carrot' ? 7 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cropId === 'carrot') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy + 2);
      ctx.lineTo(cx + 7, cy + 2);
      ctx.lineTo(cx, cy + 20);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPlot(ctx, state, plot, i, t) {
  const r = plotRect(i);
  const locked = i >= (state.upgrades.beds ? 16 : 12);
  ctx.save();
  if (locked) {
    ctx.fillStyle = '#6fae56';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#4c8a3f';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '🔒', r.x + r.w / 2, r.y + r.h / 2 + 5, 20, '#e8f5d8', 'center');
    text(ctx, 'Extra beds', r.x + r.w / 2, r.y + r.h - 10, 11, '#e8f5d8', 'center');
    ctx.restore();
    return;
  }
  const soil = plot.moisture > 0 ? '#5d3d22' : '#7a5230';
  ctx.fillStyle = plot.tilled ? soil : '#69a854';
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = plot.tilled ? '#4a2f1a' : '#4c8a3f';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!plot.tilled) {
    ctx.strokeStyle = '#4c8a3f';
    ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const gx = r.x + 20 + k * 38;
      ctx.beginPath();
      ctx.moveTo(gx, r.y + r.h - 14);
      ctx.lineTo(gx + 4, r.y + r.h - 30);
      ctx.moveTo(gx + 8, r.y + r.h - 14);
      ctx.lineTo(gx + 10, r.y + r.h - 26);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  for (let k = 1; k <= 3; k++) {
    const fy = r.y + (r.h / 4) * k;
    ctx.beginPath();
    ctx.moveTo(r.x + 8, fy);
    ctx.lineTo(r.x + r.w - 8, fy);
    ctx.stroke();
  }
  if (plot.withered) {
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 3;
    for (const off of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.moveTo(r.x + r.w / 2 + off, r.y + r.h - 18);
      ctx.lineTo(r.x + r.w / 2 + off + 6, r.y + r.h - 44);
      ctx.stroke();
    }
    text(ctx, 'withered — click to clear', r.x + r.w / 2, r.y + 18, 11, '#e8d8b0', 'center');
    ctx.restore();
    return;
  }
  if (plot.crop) {
    drawCrop(ctx, plot.crop, plot.growth, r.x + r.w / 2, r.y + r.h / 2 + 4, t);
    if (plot.growth >= 1) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 4);
      ctx.fillStyle = `rgba(255, 214, 64, ${pulse})`;
      roundRect(ctx, r.x + r.w / 2 - 34, r.y + 8, 68, 18, 9);
      ctx.fill();
      text(ctx, 'READY', r.x + r.w / 2, r.y + 21, 11, '#5a3a00', 'center', 'bold');
    } else {
      // Growth bar.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, r.x + 14, r.y + r.h - 16, r.w - 28, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#8fce6e';
      roundRect(ctx, r.x + 14, r.y + r.h - 16, (r.w - 28) * plot.growth, 7, 3);
      ctx.fill();
    }
    text(ctx, CROPS[plot.crop].name, r.x + 10, r.y + 16, 11, '#f5e8c8', 'left', 'bold');
  } else {
    text(ctx, 'tilled — plant a seed', r.x + r.w / 2, r.y + r.h / 2 + 4, 12, '#e8d8b0', 'center');
  }
  // Moisture drops, bottom left; aphids, top right.
  for (let d = 0; d < MAX_MOISTURE; d++) {
    ctx.fillStyle = d < plot.moisture ? '#5ab8e8' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(r.x + 16 + d * 14, r.y + r.h - 26, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (plot.pest) {
    ctx.fillStyle = '#222';
    for (const [dx, dy] of [[-8, 0], [0, -6], [8, 2]]) {
      ctx.beginPath();
      ctx.arc(r.x + r.w - 22 + dx, r.y + 24 + dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(r.x + r.w - 18, r.y + 14, 9, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', r.x + r.w - 18, r.y + 18, 12, '#fff', 'center', 'bold');
  }
  ctx.restore();
}

function drawGardener(ctx, state, t) {
  const x = 500;
  const y = 640;
  const bob = Math.sin(t * 2) * 1.5;
  // Legs and boots.
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x - 14, y + 58 + bob, 10, 26);
  ctx.fillRect(x + 4, y + 58 + bob, 10, 26);
  // Green apron over a shirt.
  ctx.fillStyle = '#e8dcc0';
  roundRect(ctx, x - 18, y + 18 + bob, 36, 42, 8);
  ctx.fill();
  ctx.fillStyle = '#4c8a3f';
  roundRect(ctx, x - 14, y + 30 + bob, 28, 30, 6);
  ctx.fill();
  // Head with a straw hat.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y + 6 + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c95a';
  ctx.beginPath();
  ctx.ellipse(x, y - 2 + bob, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 4 + bob, 11, Math.PI, 0);
  ctx.fill();
  // The watering can in hand, tilted toward the beds.
  ctx.save();
  ctx.translate(x + 26, y + 34 + bob);
  ctx.rotate(-0.25 + Math.sin(t * 2) * 0.05);
  ctx.fillStyle = '#7fb3d5';
  roundRect(ctx, -12, -10, 26, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#5a8fb0';
  ctx.fillRect(12, -6, 16, 4);
  ctx.beginPath();
  ctx.arc(30, -4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (state.selectedTool === 'can') {
    ctx.fillStyle = '#5ab8e8';
    for (let i = 0; i < 3; i++) {
      const dy = ((t * 60 + i * 18) % 54);
      ctx.beginPath();
      ctx.arc(x + 56, y + 44 + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, 'You, the gardener', x, y + 104, 11, '#3a5a2a', 'center');
}

function drawPond(ctx, state, t) {
  const r = POND_RECT;
  ctx.fillStyle = '#7fc4e8';
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#4a90b8';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(r.x + 60 + i * 55, r.y + 34 + i * 16, 26 + Math.sin(t + i) * 4, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, 'Pond — click with the can to refill', r.x + r.w / 2, r.y + r.h - 12, 12, '#14405c', 'center', 'bold');
  text(ctx, `Water ${state.water}/${state.canMax}`, r.x + r.w / 2, r.y + 22, 13, '#14405c', 'center', 'bold');
  const c = COMPOST_RECT;
  ctx.fillStyle = '#8a6a42';
  roundRect(ctx, c.x, c.y, c.w, c.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#5d4426';
  ctx.stroke();
  text(ctx, 'Compost', c.x + c.w / 2, c.y + 24, 13, '#f5e8c8', 'center', 'bold');
  text(ctx, `+${1} coin a clear`, c.x + c.w / 2, c.y + 46, 11, '#e8d8b0', 'center');
  text(ctx, 'withered beds', c.x + c.w / 2, c.y + 62, 11, '#e8d8b0', 'center');
  text(ctx, 'go here', c.x + c.w / 2, c.y + 78, 11, '#e8d8b0', 'center');
}

function drawTopBar(ctx, state) {
  // The season ends on day 12; past it the garden still shows the last day.
  const day = Math.min(state.day, TOTAL_DAYS);
  const season = SEASONS[seasonOf(day)];
  const grad = ctx.createLinearGradient(0, 0, 1280, 0);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(1, season.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 80);
  text(ctx, 'Sunnypatch', 36, 40, 30, '#2c4a1e', 'left', 'bold');
  text(ctx, 'a pocket garden', 36, 62, 13, '#4a6a34', 'left');
  text(ctx, `Day ${day} of ${TOTAL_DAYS}  ·  ${season.name}`, 330, 32, 18, '#2c4a1e', 'left', 'bold');
  // The sun arcs across the day, below the day line so it never covers text.
  const sunX = 330 + state.dayTime * 260;
  const sunY = 72 - Math.sin(state.dayTime * Math.PI) * 26;
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(44,74,30,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(330, 72);
  ctx.quadraticCurveTo(460, 46, 590, 72);
  ctx.stroke();
  // Goal bar.
  text(ctx, `Goal ${GOAL_COINS} coins`, 660, 30, 13, '#2c4a1e', 'left', 'bold');
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRect(ctx, 660, 38, 220, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#f2a93b';
  roundRect(ctx, 660, 38, 220 * Math.min(1, state.earned / GOAL_COINS), 14, 7);
  ctx.fill();
  text(ctx, `${state.earned} banked  ·  ${state.coins} in hand`, 660, 68, 12, '#2c4a1e', 'left');
  // Toast message, right-aligned inside the canvas.
  if (state.message) {
    ctx.fillStyle = 'rgba(44,74,30,0.85)';
    const w = Math.min(340, 12 + state.message.length * 6.4);
    const tx = 1280 - 12 - w;
    roundRect(ctx, tx, 24, w, 26, 13);
    ctx.fill();
    text(ctx, state.message, tx + w / 2, 42, 12, '#fff8e0', 'center');
  }
}

function toolLabel(tool) {
  if (tool.startsWith('seed:')) return CROPS[tool.slice(5)].name;
  return { hoe: 'Hoe', can: 'Can', fertilizer: 'Feed', spray: 'Spray' }[tool];
}

function toolKey(tool) {
  if (tool.startsWith('seed:')) return CROPS[tool.slice(5)].key;
  return { hoe: '1', can: '8', fertilizer: '9', spray: '0' }[tool];
}

function drawSidebar(ctx, state) {
  const L = computeLayout(state);
  const x = SIDEBAR.x;
  const day = Math.min(state.day, TOTAL_DAYS);
  ctx.fillStyle = '#f7f1dd';
  roundRect(ctx, x - 12, 84, 328, 692, 12);
  ctx.fill();
  ctx.strokeStyle = '#d8cba8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Season calendar: twelve days, three seasons of four.
  text(ctx, 'Season calendar', x, SB.calLabel, 13, '#2c4a1e', 'left', 'bold');
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const s = SEASONS[seasonOf(d)];
    const cx = x + ((d - 1) % 6) * 51;
    const cy = d <= 6 ? SB.calRow1 : SB.calRow2;
    ctx.fillStyle = d === day ? '#2c4a1e' : s.color;
    roundRect(ctx, cx, cy, 47, 18, 5);
    ctx.fill();
    text(ctx, `D${d} ${s.name.slice(0, 3)}`, cx + 23, cy + 13, 10, d === day ? '#fff' : '#2c2a1a', 'center', d === day ? 'bold' : '');
  }

  // Coins.
  text(ctx, `Coins ${state.coins}`, x, SB.coins, 20, '#2c4a1e', 'left', 'bold');
  text(ctx, `Water ${state.water}/${state.canMax}  ·  Feed ${state.fertilizer}  ·  Spray ${state.spray}`, x, SB.coinsSub, 12, '#4a6a34', 'left');

  // Tool palette.
  text(ctx, 'Tools — click, or press 1-0', x, SB.toolsLabel, 13, '#2c4a1e', 'left', 'bold');
  for (const [tool, r] of Object.entries(L.tools)) {
    const selected = state.selectedTool === tool;
    ctx.fillStyle = selected ? '#2c4a1e' : '#fff';
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f2a93b' : '#d8cba8';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    text(ctx, toolLabel(tool), r.x + r.w / 2, r.y + 17, 11, selected ? '#fff' : '#2c4a1e', 'center', 'bold');
    text(ctx, `[${toolKey(tool)}]`, r.x + r.w / 2, r.y + 31, 10, selected ? '#f2c531' : '#8a7a5a', 'center');
  }

  // Seed shop.
  text(ctx, 'Seed shop  ★ = in season: faster, +2c', x, SB.seedLabel, 13, '#2c4a1e', 'left', 'bold');
  for (const crop of CROP_ORDER) {
    const row = L.seeds[crop];
    const c = CROPS[crop];
    const fav = c.season === seasonOf(day);
    text(ctx, `${c.name} ${fav ? '★' : ''}`, row.x, row.y + 15, 12, '#2c4a1e', 'left');
    text(ctx, `have ${state.seeds[crop]} · ${c.days}d · sells ${cropSellPrice(crop, day)}`, row.x + 92, row.y + 15, 11, '#4a6a34', 'left');
    const b = L.buySeed[crop];
    ctx.fillStyle = state.coins >= c.seed ? '#4c8a3f' : '#b8b09a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.fill();
    text(ctx, `Buy ${c.seed}c`, b.x + b.w / 2, b.y + 13, 11, '#fff', 'center', 'bold');
  }

  // Harvest basket: what is held, then the sell and supply buttons.
  text(ctx, 'Harvest basket', x, SB.harvestLabel, 13, '#2c4a1e', 'left', 'bold');
  const held = CROP_ORDER.filter((c) => state.harvest[c] > 0)
    .map((c) => `${CROPS[c].name} ${state.harvest[c]}`).join('  ·  ');
  text(ctx, held || 'empty — harvest a ripe crop', x, SB.basketText, 11, '#4a6a34', 'left');
  const sell = L.sell;
  const anyHarvest = CROP_ORDER.some((c) => state.harvest[c] > 0);
  ctx.fillStyle = anyHarvest ? '#e07b39' : '#b8b09a';
  roundRect(ctx, sell.x, sell.y, sell.w, sell.h, 6);
  ctx.fill();
  text(ctx, 'Sell all', sell.x + sell.w / 2, sell.y + 18, 12, '#fff', 'center', 'bold');
  for (const [kind, r] of Object.entries(L.buySupply)) {
    const price = kind === 'fertilizer' ? FERTILIZER_PRICE : SPRAY_PRICE;
    ctx.fillStyle = state.coins >= price ? '#4c8a3f' : '#b8b09a';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    text(ctx, kind === 'fertilizer' ? `Feed ${price}c` : `Spray ${price}c`, r.x + r.w / 2, r.y + 18, 11, '#fff', 'center', 'bold');
  }

  // Market orders.
  text(ctx, 'Market orders', x, SB.ordersLabel, 13, '#2c4a1e', 'left', 'bold');
  state.orders.forEach((order, i) => {
    const y = SB.orderRow0 + i * SB.orderRowH;
    ctx.fillStyle = order.dueDay <= day ? '#fde8d8' : '#fff';
    roundRect(ctx, x, y, 304, SB.orderH, 8);
    ctx.fill();
    ctx.strokeStyle = '#d8cba8';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, `${order.qty}× ${CROPS[order.crop].name}`, x + 10, y + 15, 12, '#2c4a1e', 'left', 'bold');
    text(ctx, `+${order.reward}c · due day ${order.dueDay}`, x + 10, y + 29, 11, '#4a6a34', 'left');
    const have = state.harvest[order.crop] >= order.qty;
    ctx.fillStyle = have ? '#4c8a3f' : '#b8b09a';
    roundRect(ctx, x + 224, y + 6, 70, 22, 5);
    ctx.fill();
    text(ctx, 'Deliver', x + 259, y + 21, 11, '#fff', 'center', 'bold');
  });

  // Upgrades.
  text(ctx, 'Upgrades', x, SB.upgradesLabel, 13, '#2c4a1e', 'left', 'bold');
  for (const up of UPGRADES) {
    const r = L.upgrades[up.id];
    const owned = state.upgrades[up.id];
    ctx.fillStyle = owned ? '#d8e8c8' : state.coins >= up.cost ? '#2c4a1e' : '#b8b09a';
    roundRect(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    text(ctx, owned ? `${up.name} ✓` : `${up.name} ${up.cost}c`, r.x + r.w / 2, r.y + 18, 11, owned ? '#2c4a1e' : '#fff', 'center', 'bold');
  }

  // End day.
  const e = L.endDay;
  ctx.fillStyle = '#2c4a1e';
  roundRect(ctx, e.x, e.y, e.w, e.h, 6);
  ctx.fill();
  text(ctx, 'End day  [Space] — crops rest, orders refresh', e.x + e.w / 2, e.y + 19, 12, '#fff', 'center', 'bold');
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(20,40,16,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#f7f1dd';
  roundRect(ctx, 340, 180, 600, 440, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, 640, 250, 34, '#2c4a1e', 'center', 'bold');
  lines.forEach((line, i) => {
    text(ctx, line, 640, 300 + i * 30, 15, '#4a5a34', 'center');
  });
  text(ctx, 'Click or press Space to continue', 640, 580, 13, '#8a7a5a', 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen, best) {
    const t = state.elapsed;
    const season = SEASONS[seasonOf(Math.min(state.day, TOTAL_DAYS))];
    // Sky and grass.
    const grad = ctx.createLinearGradient(0, 0, 0, 800);
    grad.addColorStop(0, season.sky[0]);
    grad.addColorStop(1, '#e8f5d8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#79b95e';
    ctx.fillRect(0, 80, 1280, 720);
    // A few clouds and the fence.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[180, 110, 1], [700, 96, 0.8], [1080, 116, 1.1]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34 * s, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy + 4, 24 * s, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.upgrades.scarecrow) {
      ctx.strokeStyle = '#6b4a1f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(880, 620);
      ctx.lineTo(880, 540);
      ctx.moveTo(852, 566);
      ctx.lineTo(908, 566);
      ctx.stroke();
      ctx.fillStyle = '#e8c95a';
      ctx.beginPath();
      ctx.arc(880, 530, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c96a1e';
      ctx.fillRect(868, 548, 24, 22);
    }
    for (let i = 0; i < state.plots.length; i++) drawPlot(ctx, state, state.plots[i], i, t);
    drawPond(ctx, state, t);
    drawGardener(ctx, state, t);
    drawTopBar(ctx, state);
    drawSidebar(ctx, state);
    // The watering can follows the mouse when it is the tool in hand.
    if (screen === SCREEN_PLAY && state.selectedTool === 'can') {
      // (drawn by the main loop's cursor position through window state)
    }
    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, 'Sunnypatch', [
        'A pocket garden, twelve days, one season to prove yourself.',
        'Till beds with the hoe, plant seeds, water them every day.',
        'Harvest ripe crops, sell them, fill market orders for more.',
        `Bank ${GOAL_COINS} coins by the end of day ${TOTAL_DAYS} to win the season.`,
        'Aphids love a thirsty garden — spray them, or buy a scarecrow.',
        `Best season so far: ${best} coins banked.`,
      ], '#8fce6e');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'Paused', ['The garden waits. Nothing grows while you rest.', 'Press P or Space to keep gardening.'], '#8fce6e');
    } else if (screen === SCREEN_WIN) {
      drawOverlay(ctx, 'A season well grown!', [
        `You banked ${state.earned} coins — past the ${GOAL_COINS}-coin goal.`,
        `${state.stats.planted} seeds planted · ${state.stats.harvested} crops picked · ${state.stats.ordersDone} orders filled.`,
        'The market will talk about Sunnypatch all winter.',
      ], '#f2c14e');
    } else if (screen === SCREEN_OVER) {
      drawOverlay(ctx, 'The season ends', [
        `You banked ${state.earned} coins — the goal was ${GOAL_COINS}.`,
        `${state.stats.planted} seeds planted · ${state.stats.harvested} crops picked · ${state.stats.ordersDone} orders filled.`,
        'Plant faster next spring, and mind the water.',
      ], '#e07b39');
    }
  }

  return { draw, hitTest };
}
