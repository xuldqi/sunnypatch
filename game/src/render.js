// Sunnypatch — everything the player sees: the garden, the pond, the
// gardener, the sidebar shop, and the screen overlays. All drawing is
// plain Canvas 2D, no images, no network.
import {
  SEASONS,
  CROPS,
  CROP_BY_ID,
  CROP_ORDER,
  UPGRADES,
  FERTILIZER_PRICE,
  SPRAY_PRICE,
  GOAL_COINS,
  TOTAL_DAYS,
} from './config.js';
import { plotRect, POND_RECT, COMPOST_RECT, seasonIndex } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const SIDEBAR_X = 940;
const ROWS = {
  calLabel: 104, calRow1: 112, calRow2: 134,
  coins: 170, coinsSub: 188,
  toolsLabel: 206, toolRow1: 214, toolRow2: 258, toolH: 40,
  seedLabel: 312, seedRow0: 322, seedRowH: 21,
  harvestLabel: 462, basketText: 478, sellY: 486, sellH: 26,
  ordersLabel: 526, orderRow0: 536, orderRowH: 38, orderCardH: 34,
  upgradesLabel: 660, upRow1: 670, upRow2: 700, upH: 26,
  endDayY: 736, endDayH: 28,
};

const TOOL_ORDER = ['hoe', ...CROP_ORDER, 'can', 'fertilizer', 'spray'];
const TOOL_LABELS = {
  hoe: 'Hoe', can: 'Can', fertilizer: 'Feed', spray: 'Spray',
  radish: 'Radish', lettuce: 'Lettuce', carrot: 'Carrot',
  tomato: 'Tomato', sunflower: 'Sunflow.', pumpkin: 'Pumpkin',
};
const TOOL_KEYS = {
  hoe: '1', can: '8', fertilizer: '9', spray: '0',
  radish: '2', lettuce: '3', carrot: '4', tomato: '5', sunflower: '6', pumpkin: '7',
};

function toolRect(i) {
  const col = i % 5;
  const row = Math.floor(i / 5);
  return { x: SIDEBAR_X + col * 61, y: ROWS.toolRow1 + row * 44, width: 57, height: 40 };
}

function upgradeRect(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return {
    x: SIDEBAR_X + col * 154,
    y: row === 0 ? ROWS.upRow1 : ROWS.upRow2,
    width: 150,
    height: ROWS.upH,
  };
}

function inRect(r, x, y) {
  return x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;
}

export function hitTest(point, world) {
  const { x, y } = point;
  const s = world.state;
  for (let i = 0; i < world.plotCount(); i++) {
    if (inRect(plotRect(i), x, y)) return { kind: 'plot', index: i };
  }
  if (inRect(POND_RECT, x, y)) return { kind: 'pond' };
  if (inRect({ x: SIDEBAR_X, y: ROWS.endDayY, width: 304, height: ROWS.endDayH }, x, y)) {
    return { kind: 'end-day' };
  }
  if (inRect({ x: SIDEBAR_X, y: ROWS.sellY, width: 148, height: ROWS.sellH }, x, y)) {
    return { kind: 'sell' };
  }
  if (y >= ROWS.sellY && y < ROWS.sellY + ROWS.sellH) {
    if (x >= SIDEBAR_X + 160 && x < SIDEBAR_X + 226) return { kind: 'buy-supply', supply: 'fertilizer' };
    if (x >= SIDEBAR_X + 232 && x < SIDEBAR_X + 298) return { kind: 'buy-supply', supply: 'spray' };
  }
  for (let i = 0; i < TOOL_ORDER.length; i++) {
    if (inRect(toolRect(i), x, y)) return { kind: 'tool', tool: TOOL_ORDER[i] };
  }
  for (let i = 0; i < CROPS.length; i++) {
    const r = { x: SIDEBAR_X + 224, y: ROWS.seedRow0 + i * ROWS.seedRowH, width: 80, height: 19 };
    if (inRect(r, x, y)) return { kind: 'buy-seed', crop: CROPS[i].id };
  }
  for (let i = 0; i < s.orders.length; i++) {
    const r = { x: SIDEBAR_X + 224, y: ROWS.orderRow0 + i * ROWS.orderRowH + 4, width: 80, height: 26 };
    if (inRect(r, x, y)) return { kind: 'deliver', id: s.orders[i].id };
  }
  for (let i = 0; i < UPGRADES.length; i++) {
    if (inRect(upgradeRect(i), x, y)) return { kind: 'upgrade', id: UPGRADES[i].id };
  }
  return null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y + 4 * s, 16 * s, 0, Math.PI * 2);
  ctx.arc(x - 24 * s, y + 5 * s, 15 * s, 0, Math.PI * 2);
  ctx.arc(x + 6 * s, y - 10 * s, 15 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawScarecrow(ctx, x, y) {
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y - 60);
  ctx.lineTo(x, y + 40);
  ctx.moveTo(x - 34, y - 30);
  ctx.lineTo(x + 34, y - 30);
  ctx.stroke();
  ctx.fillStyle = '#ef8f2a';
  rr(ctx, x - 18, y - 32, 36, 52, 6);
  ctx.fill();
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 32);
  ctx.lineTo(x + 26, y - 32);
  ctx.lineTo(x, y - 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x - 30, y - 38, 60, 6);
}

function drawCrop(ctx, crop, growth, cx, cy) {
  const leaf = crop.leaf;
  const fruit = crop.fruit;
  ctx.strokeStyle = '#3e7d32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 16);
  ctx.lineTo(cx, cy - 6);
  ctx.stroke();
  ctx.fillStyle = leaf;
  ctx.beginPath();
  ctx.ellipse(cx - 9, cy - 2, 9, 4, -0.5, 0, Math.PI * 2);
  ctx.ellipse(cx + 9, cy - 2, 9, 4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (growth < 0.25) return;
  if (crop.id === 'sunflower') {
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (crop.id === 'pumpkin') {
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a1e';
    ctx.lineWidth = 2;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 2, 5, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  if (crop.id === 'lettuce') {
    ctx.fillStyle = fruit;
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, 10, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy + 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 9, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (growth < 0.6) return;
  ctx.fillStyle = fruit;
  if (crop.id === 'tomato') {
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 12, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (crop.id === 'carrot') {
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef7d2e';
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 8);
    ctx.lineTo(cx + 7, cy + 8);
    ctx.lineTo(cx, cy + 20);
    ctx.closePath();
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlot(ctx, world, i, now) {
  const s = world.state;
  const p = s.plots[i];
  const r = plotRect(i);
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  if (i >= world.plotCount()) {
    ctx.fillStyle = '#6fae56';
    rr(ctx, r.x, r.y, r.width, r.height, 10);
    ctx.fill();
    text(ctx, '🔒', cx, cy - 12, '28px sans-serif', '#ffffff', 'center');
    text(ctx, 'Extra beds', cx, cy + 22, '13px sans-serif', '#ffffff', 'center');
    return;
  }
  if (!p.tilled) {
    ctx.fillStyle = '#69a854';
    rr(ctx, r.x, r.y, r.width, r.height, 10);
    ctx.fill();
    ctx.strokeStyle = '#4e8a3e';
    ctx.lineWidth = 2;
    for (const [gx, gy] of [[r.x + 40, r.y + 70], [r.x + 100, r.y + 40], [r.x + 150, r.y + 80], [r.x + 70, r.y + 95]]) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 4, gy - 12);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 4, gy - 12);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = p.moisture > 0 ? '#5d3d22' : '#7a5230';
  rr(ctx, r.x, r.y, r.width, r.height, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  for (const fy of [r.y + 32, r.y + 60, r.y + 88]) {
    ctx.beginPath();
    ctx.moveTo(r.x + 14, fy);
    ctx.lineTo(r.x + r.width - 14, fy);
    ctx.stroke();
  }
  if (p.withered) {
    ctx.strokeStyle = '#d8c9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 14);
    ctx.lineTo(cx - 4, cy - 12);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.moveTo(cx + 16, cy + 14);
    ctx.lineTo(cx + 6, cy - 14);
    ctx.stroke();
    text(ctx, 'withered — click to clear', cx, r.y + r.height - 12, '12px sans-serif', '#f7f1dd', 'center');
    return;
  }
  if (p.crop) {
    const crop = CROP_BY_ID[p.crop];
    drawCrop(ctx, crop, p.growth, cx, cy + 6);
    if (p.growth >= 1) {
      const pulse = 1 + 0.08 * Math.sin(now / 200);
      ctx.save();
      ctx.translate(cx, r.y + 16);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#f7c531';
      rr(ctx, -34, -11, 68, 22, 11);
      ctx.fill();
      ctx.strokeStyle = '#8a6a1e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, 'READY', 0, 1, 'bold 12px sans-serif', '#5a3d00', 'center');
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      rr(ctx, cx - 40, r.y + r.height - 30, 80, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#a8d94e';
      rr(ctx, cx - 40, r.y + r.height - 30, 80 * p.growth, 7, 3);
      ctx.fill();
      text(ctx, crop.name, cx, r.y + r.height - 40, '12px sans-serif', '#ffffff', 'center');
    }
  }
  for (let d = 0; d < 2; d++) {
    const dx = r.x + 14 + d * 16;
    const dy = r.y + r.height - 14;
    ctx.fillStyle = d < p.moisture ? '#5ab8e8' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(dx, dy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.pest) {
    ctx.fillStyle = '#222222';
    for (const [px, py] of [[r.x + r.width - 30, r.y + 26], [r.x + r.width - 18, r.y + 34], [r.x + r.width - 38, r.y + 40]]) {
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e0342b';
    ctx.beginPath();
    ctx.arc(r.x + r.width - 16, r.y + 16, 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', r.x + r.width - 16, r.y + 17, 'bold 14px sans-serif', '#ffffff', 'center');
  }
}

function drawPond(ctx, s) {
  const r = POND_RECT;
  ctx.fillStyle = '#7fc4e8';
  rr(ctx, r.x, r.y, r.width, r.height, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  for (const wy of [r.y + 30, r.y + 52, r.y + 74]) {
    ctx.beginPath();
    ctx.moveTo(r.x + 24, wy);
    ctx.quadraticCurveTo(r.x + 70, wy - 7, r.x + 120, wy);
    ctx.quadraticCurveTo(r.x + 170, wy + 7, r.x + 220, wy);
    ctx.stroke();
  }
  text(ctx, 'Pond — click with the can to refill', r.x + 14, r.y + 16, '12px sans-serif', '#123a4d', 'left');
  text(ctx, `Water ${s.water}/${s.canMax}`, r.x + 14, r.y + r.height - 14, 'bold 14px sans-serif', '#123a4d', 'left');
}

function drawCompost(ctx) {
  const r = COMPOST_RECT;
  ctx.fillStyle = '#8a6a42';
  rr(ctx, r.x, r.y, r.width, r.height, 12);
  ctx.fill();
  text(ctx, 'Compost', r.x + 12, r.y + 18, 'bold 14px sans-serif', '#fff4dc', 'left');
  text(ctx, '+1 coin a clear', r.x + 12, r.y + 40, '12px sans-serif', '#fff4dc', 'left');
  text(ctx, 'withered beds', r.x + 12, r.y + 58, '12px sans-serif', '#fff4dc', 'left');
  text(ctx, 'go here', r.x + 12, r.y + 76, '12px sans-serif', '#fff4dc', 'left');
}

function drawGardener(ctx, s) {
  const x = 500;
  const y = 640;
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x - 14, y + 26, 10, 14);
  ctx.fillRect(x + 4, y + 26, 10, 14);
  ctx.fillStyle = '#4a7d3a';
  rr(ctx, x - 18, y - 12, 36, 42, 8);
  ctx.fill();
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(x, y - 22, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b93a';
  ctx.fillRect(x - 22, y - 30, 44, 5);
  ctx.fillStyle = '#7a9e4d';
  ctx.fillRect(x + 14, y - 6, 26, 12);
  if (s.selectedTool === 'can') {
    ctx.fillStyle = '#5ab8e8';
    for (const dy of [8, 20, 32]) {
      ctx.beginPath();
      ctx.arc(x + 26, y + dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, 'You, the gardener', x, y + 58, '13px sans-serif', '#1d3a1a', 'center');
}

function drawTopBar(ctx, s, season) {
  const g = ctx.createLinearGradient(0, 0, 0, 80);
  g.addColorStop(0, season.sky[0]);
  g.addColorStop(1, season.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 80);
  text(ctx, 'Sunnypatch', 36, 40, 'bold 30px sans-serif', '#1d3a1a');
  text(ctx, 'a pocket garden', 36, 62, '14px sans-serif', '#33502a');
  text(ctx, `Day ${s.day} of 12 · ${season.name}`, 330, 32, 'bold 18px sans-serif', '#1d3a1a');
  const sunX = 330 + s.dayTime * 260;
  const sunY = 72 - Math.sin(s.dayTime * Math.PI) * 26;
  ctx.fillStyle = '#f7c531';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f7c531';
  ctx.lineWidth = 2;
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(ang) * 15, sunY + Math.sin(ang) * 15);
    ctx.lineTo(sunX + Math.cos(ang) * 20, sunY + Math.sin(ang) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  rr(ctx, 660, 20, 220, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#f7c531';
  rr(ctx, 660, 20, 220 * Math.min(1, s.earned / GOAL_COINS), 14, 7);
  ctx.fill();
  text(ctx, `Goal ${s.earned}/${GOAL_COINS}`, 660, 48, '12px sans-serif', '#1d3a1a');
  const bw = Math.min(12 + s.message.length * 6.4, 340);
  ctx.fillStyle = 'rgba(20,40,16,0.85)';
  rr(ctx, 1280 - bw - 16, 14, bw, 30, 15);
  ctx.fill();
  text(ctx, s.message, 1280 - 16 - bw / 2, 30, '13px sans-serif', '#ffffff', 'center');
}

function drawSidebar(ctx, s, season) {
  ctx.fillStyle = '#f7f1dd';
  rr(ctx, 928, 84, 328, 692, 14);
  ctx.fill();
  ctx.strokeStyle = '#d8cba8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'Season calendar', SIDEBAR_X, ROWS.calLabel, 'bold 13px sans-serif', '#2c3a24');
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const col = (d - 1) % 6;
    const row = Math.floor((d - 1) / 6);
    const x = SIDEBAR_X + col * 49;
    const y = (row === 0 ? ROWS.calRow1 : ROWS.calRow2) + 9;
    const cur = d === s.day;
    ctx.fillStyle = cur ? '#3a5a2c' : '#e8dfc2';
    rr(ctx, x, y - 9, 47, 18, 4);
    ctx.fill();
    text(ctx, `D${d} ${SEASONS[seasonIndex(d)].name.slice(0, 3)}`, x + 23, y, '10px sans-serif', cur ? '#ffffff' : '#2c3a24', 'center');
  }
  text(ctx, `🪙 ${s.coins} coins`, SIDEBAR_X, ROWS.coins, 'bold 16px sans-serif', '#2c3a24');
  text(ctx, `Banked ${s.earned} of ${GOAL_COINS} goal`, SIDEBAR_X, ROWS.coinsSub, '12px sans-serif', '#6b6a55', 'left');
  text(ctx, `Water ${s.water}/${s.canMax}  ·  Feed ${s.fertilizer}  ·  Spray ${s.spray}`, SIDEBAR_X + 170, ROWS.coins, '12px sans-serif', '#6b6a55', 'left');
  text(ctx, 'Tools — click, or press 1-0', SIDEBAR_X, ROWS.toolsLabel, 'bold 13px sans-serif', '#2c3a24');
  for (let i = 0; i < TOOL_ORDER.length; i++) {
    const tool = TOOL_ORDER[i];
    const r = toolRect(i);
    const sel = s.selectedTool === tool;
    ctx.fillStyle = sel ? '#3a5a2c' : '#ffffff';
    rr(ctx, r.x, r.y, r.width, r.height, 6);
    ctx.fill();
    ctx.strokeStyle = sel ? '#f7c531' : '#d8cba8';
    ctx.lineWidth = sel ? 2.5 : 1.5;
    ctx.stroke();
    text(ctx, TOOL_LABELS[tool], r.x + r.width / 2, r.y + 15, '12px sans-serif', sel ? '#ffffff' : '#2c3a24', 'center');
    text(ctx, TOOL_KEYS[tool], r.x + r.width / 2, r.y + 30, '10px sans-serif', sel ? '#f7c531' : '#8a8a72', 'center');
  }
  text(ctx, 'Seed shop  ★ = in season: faster, +2c', SIDEBAR_X, ROWS.seedLabel, 'bold 13px sans-serif', '#2c3a24');
  for (let i = 0; i < CROPS.length; i++) {
    const c = CROPS[i];
    const y = ROWS.seedRow0 + i * ROWS.seedRowH;
    const star = c.season === seasonIndex(s.day) ? ' ★' : '';
    text(ctx, `${c.key} ${c.name}${star} · ${c.seed}c · ${c.days}d · sells ${c.sell}c · have ${s.seeds[c.id]}`, SIDEBAR_X, y + 9, '12px sans-serif', '#2c3a24');
    const afford = s.coins >= c.seed;
    ctx.fillStyle = afford ? '#4da34a' : '#b9b9a8';
    rr(ctx, SIDEBAR_X + 224, y, 80, 19, 4);
    ctx.fill();
    text(ctx, 'Buy', SIDEBAR_X + 264, y + 10, '12px sans-serif', '#ffffff', 'center');
  }
  text(ctx, 'Harvest basket', SIDEBAR_X, ROWS.harvestLabel, 'bold 13px sans-serif', '#2c3a24');
  const parts = [];
  for (const c of CROPS) if (s.harvest[c.id] > 0) parts.push(`${c.name} ×${s.harvest[c.id]}`);
  text(ctx, parts.length ? parts.join('  ') : 'empty — harvest a ripe crop', SIDEBAR_X, ROWS.basketText, '12px sans-serif', '#6b6a55');
  ctx.fillStyle = '#4da34a';
  rr(ctx, SIDEBAR_X, ROWS.sellY, 148, ROWS.sellH, 5);
  ctx.fill();
  text(ctx, 'Sell all', SIDEBAR_X + 74, ROWS.sellY + 14, '13px sans-serif', '#ffffff', 'center');
  ctx.fillStyle = '#8a6a42';
  rr(ctx, SIDEBAR_X + 160, ROWS.sellY, 66, ROWS.sellH, 5);
  ctx.fill();
  text(ctx, `Feed ${FERTILIZER_PRICE}c`, SIDEBAR_X + 193, ROWS.sellY + 14, '11px sans-serif', '#ffffff', 'center');
  rr(ctx, SIDEBAR_X + 232, ROWS.sellY, 66, ROWS.sellH, 5);
  ctx.fill();
  text(ctx, `Spray ${SPRAY_PRICE}c`, SIDEBAR_X + 265, ROWS.sellY + 14, '11px sans-serif', '#ffffff', 'center');
  text(ctx, 'Market orders', SIDEBAR_X, ROWS.ordersLabel, 'bold 13px sans-serif', '#2c3a24');
  if (s.orders.length === 0) {
    text(ctx, 'No orders yet — check back tomorrow.', SIDEBAR_X, ROWS.orderRow0 + 10, '12px sans-serif', '#6b6a55');
  }
  for (let i = 0; i < s.orders.length; i++) {
    const o = s.orders[i];
    const crop = CROP_BY_ID[o.crop];
    const y = ROWS.orderRow0 + i * ROWS.orderRowH;
    ctx.fillStyle = '#efe7cd';
    rr(ctx, SIDEBAR_X, y, 304, ROWS.orderCardH, 6);
    ctx.fill();
    text(ctx, `${o.qty}× ${crop.name}  +${o.reward}c · due day ${o.dueDay}`, SIDEBAR_X + 10, y + 18, '12px sans-serif', '#2c3a24');
    const enough = s.harvest[o.crop] >= o.qty;
    ctx.fillStyle = enough ? '#4da34a' : '#b9b9a8';
    rr(ctx, SIDEBAR_X + 224, y + 4, 80, 26, 5);
    ctx.fill();
    text(ctx, 'Deliver', SIDEBAR_X + 264, y + 18, '12px sans-serif', '#ffffff', 'center');
  }
  text(ctx, 'Upgrades', SIDEBAR_X, ROWS.upgradesLabel, 'bold 13px sans-serif', '#2c3a24');
  for (let i = 0; i < UPGRADES.length; i++) {
    const u = UPGRADES[i];
    const r = upgradeRect(i);
    const owned = s.upgrades[u.id];
    ctx.fillStyle = owned ? '#3a5a2c' : '#ffffff';
    rr(ctx, r.x, r.y, r.width, r.height, 5);
    ctx.fill();
    ctx.strokeStyle = '#d8cba8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, owned ? `✓ ${u.name}` : `${u.name} · ${u.price}c`, r.x + r.width / 2, r.y + 14, '12px sans-serif', owned ? '#ffffff' : '#2c3a24', 'center');
  }
  ctx.fillStyle = '#3a5a2c';
  rr(ctx, SIDEBAR_X, ROWS.endDayY, 304, ROWS.endDayH, 6);
  ctx.fill();
  text(ctx, 'End day  [Space] — crops rest, orders refresh', SIDEBAR_X + 152, ROWS.endDayY + 15, '13px sans-serif', '#ffffff', 'center');
}

function overlayLines(screen, s, best) {
  if (screen === SCREEN_TITLE) {
    return {
      title: 'Sunnypatch',
      lines: [
        'A pocket garden, twelve days, one season to prove yourself.',
        'Till beds with the hoe, plant seeds, water them every day.',
        'Harvest ripe crops, sell them, fill market orders for more.',
        'Bank 500 coins by the end of day 12 to win the season.',
        'Aphids love a thirsty garden — spray them, or buy a scarecrow.',
        `Best season so far: ${best} coins banked.`,
      ],
    };
  }
  if (screen === SCREEN_PAUSED) {
    return {
      title: 'Paused',
      lines: [
        'The garden waits. Nothing grows while you rest.',
        'Press P or Space to keep gardening.',
      ],
    };
  }
  if (screen === SCREEN_WIN) {
    return {
      title: 'A season well grown!',
      lines: [
        `You banked ${s.earned} coins — past the 500-coin goal.`,
        `${s.stats.planted} seeds planted · ${s.stats.harvested} crops picked · ${s.stats.ordersDone} orders filled.`,
        'The market will talk about Sunnypatch all winter.',
      ],
    };
  }
  return {
    title: 'The season ends',
    lines: [
      `You banked ${s.earned} coins — the goal was 500.`,
      `${s.stats.planted} seeds planted · ${s.stats.harvested} crops picked · ${s.stats.ordersDone} orders filled.`,
      'Plant faster next spring, and mind the water.',
    ],
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(world, screen, best) {
    const s = world.state;
    const season = SEASONS[seasonIndex(s.day)];
    const now = Date.now();
    const sky = ctx.createLinearGradient(0, 0, 0, 800);
    sky.addColorStop(0, season.sky[0]);
    sky.addColorStop(1, '#e8f5d8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#79b95e';
    ctx.fillRect(0, 80, 1280, 720);
    drawCloud(ctx, 180, 110, 1);
    drawCloud(ctx, 700, 96, 0.8);
    drawCloud(ctx, 1080, 116, 1.1);
    if (s.upgrades.scarecrow) drawScarecrow(ctx, 880, 360);
    for (let i = 0; i < 16; i++) drawPlot(ctx, world, i, now);
    drawPond(ctx, s);
    drawCompost(ctx);
    drawGardener(ctx, s);
    drawTopBar(ctx, s, season);
    drawSidebar(ctx, s, season);
    if (screen !== SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(20,40,16,0.55)';
      ctx.fillRect(0, 0, 1280, 800);
      ctx.fillStyle = '#f7f1dd';
      rr(ctx, 340, 180, 600, 440, 16);
      ctx.fill();
      ctx.strokeStyle = '#d8cba8';
      ctx.lineWidth = 2;
      ctx.stroke();
      const { title, lines } = overlayLines(screen, s, best);
      text(ctx, title, 640, 250, 'bold 34px sans-serif', '#2c3a24', 'center');
      lines.forEach((line, i) => {
        text(ctx, line, 640, 300 + i * 30, '15px sans-serif', '#2c3a24', 'center');
      });
      text(ctx, 'Click or press Space to continue', 640, 580, '14px sans-serif', '#6b6a55', 'center');
    }
  }

  return { draw, hitTest: (point, world) => hitTest(point, world) };
}
