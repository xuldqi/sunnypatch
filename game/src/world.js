// Sunnypatch — the whole garden simulation: beds, crops, water, aphids,
// market orders, upgrades, and the twelve-day season. Pure rules, no
// drawing and no sound here, so it can be driven headless too.
import {
  CROPS,
  CROP_BY_ID,
  CROP_ORDER,
  UPGRADES,
  START_COINS,
  CAN_CAPACITY,
  BIG_CAN_CAPACITY,
  MAX_MOISTURE,
  READY_DAYS_BEFORE_WITHER,
  PEST_EVERY_SECONDS,
  PEST_YIELD,
  FERTILIZER_PRICE,
  SPRAY_PRICE,
  COMPOST_VALUE,
  GOAL_COINS,
  TOTAL_DAYS,
  DAY_SECONDS,
  START_PLOTS,
  EXTRA_PLOTS,
} from './config.js';

export const EVENT_TILL = 1;
export const EVENT_PLANT = 2;
export const EVENT_WATER = 4;
export const EVENT_HARVEST = 8;
export const EVENT_COIN = 16;
export const EVENT_PEST = 32;
export const EVENT_WITHER = 64;
export const EVENT_ORDER = 128;
export const EVENT_WIN = 256;
export const EVENT_OVER = 512;

export const GARDEN = { x: 36, y: 96, cols: 4, rows: 4, plotWidth: 196, plotHeight: 118, colGap: 14, rowGap: 14 };
export const POND_RECT = { x: 36, y: 640, width: 250, height: 116 };
export const COMPOST_RECT = { x: 300, y: 640, width: 130, height: 116 };

export function plotRect(i) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  return { x: 36 + col * 210, y: 96 + row * 132, width: 196, height: 118 };
}

export function seasonIndex(day) {
  return Math.min(Math.floor((day - 1) / 4), 3);
}

export function cropSellPrice(crop, day) {
  return crop.sell + (crop.season === seasonIndex(day) ? 2 : 0);
}

function freshPlot(tilled) {
  return { tilled, crop: null, growth: 0, moisture: 0, pest: false, readyDays: 0, withered: false };
}

export function createWorld(random) {
  const state = {
    orderSeq: 0,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    earned: 0,
    water: CAN_CAPACITY,
    canMax: CAN_CAPACITY,
    seeds: {},
    harvest: {},
    fertilizer: 1,
    spray: 1,
    plots: [],
    upgrades: { beds: false, can: false, sprinkler: false, scarecrow: false },
    orders: [],
    stats: { planted: 0, harvested: 0, sold: 0, ordersDone: 0 },
    selectedTool: 'hoe',
    message: 'Till a bed, plant a seed, keep it watered.',
    messageAt: 0,
    pestTimer: PEST_EVERY_SECONDS * 0.7,
    over: false,
    won: false,
    elapsed: 0,
  };
  for (const c of CROPS) {
    state.seeds[c.id] = 0;
    state.harvest[c.id] = 0;
  }

  function newOrder() {
    const crop = random.pick(CROPS);
    const qty = random.int(2, 4);
    const reward = Math.round(qty * cropSellPrice(crop, state.day) * 1.5);
    state.orderSeq += 1;
    state.orders.push({
      id: state.orderSeq,
      crop: crop.id,
      qty,
      reward,
      dueDay: Math.min(state.day + 2, TOTAL_DAYS),
    });
  }

  function reset() {
    state.orderSeq = 0;
    state.day = 1;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.earned = 0;
    state.water = CAN_CAPACITY;
    state.canMax = CAN_CAPACITY;
    for (const c of CROPS) {
      state.seeds[c.id] = 0;
      state.harvest[c.id] = 0;
    }
    state.seeds.radish = 2;
    state.seeds.lettuce = 1;
    state.fertilizer = 1;
    state.spray = 1;
    state.plots = [];
    for (let i = 0; i < 16; i++) state.plots.push(freshPlot(false));
    state.upgrades = { beds: false, can: false, sprinkler: false, scarecrow: false };
    state.orders = [];
    state.stats = { planted: 0, harvested: 0, sold: 0, ordersDone: 0 };
    state.selectedTool = 'hoe';
    state.message = 'Till a bed, plant a seed, keep it watered.';
    state.messageAt = 0;
    state.pestTimer = PEST_EVERY_SECONDS * 0.7;
    state.over = false;
    state.won = false;
    state.elapsed = 0;
    newOrder();
    newOrder();
    newOrder();
  }

  function plotCount() {
    return state.upgrades.beds ? START_PLOTS + EXTRA_PLOTS : START_PLOTS;
  }

  function activePlots() {
    return state.plots.slice(0, plotCount());
  }

  function isReady(plot) {
    return !!plot.crop && plot.growth >= 1 && !plot.withered;
  }

  function growthRate(plot) {
    if (!plot.crop || plot.withered || plot.moisture <= 0) return 0;
    const crop = CROP_BY_ID[plot.crop];
    let rate = 1 / (crop.days * DAY_SECONDS);
    if (crop.season === seasonIndex(state.day)) rate *= 1.33;
    if (plot.pest) rate *= 0.5;
    return rate;
  }

  function spawnPest() {
    if (state.upgrades.scarecrow) return 0;
    const plots = activePlots();
    const candidates = [];
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.crop && !p.pest && !p.withered) candidates.push(i);
    }
    if (candidates.length === 0) return 0;
    const i = random.pick(candidates);
    state.plots[i].pest = true;
    state.message = 'Aphids! Spray the crawling bed before they eat the crop.';
    return EVENT_PEST;
  }

  function dawn() {
    let events = 0;
    const plots = activePlots();
    for (const p of plots) p.moisture = Math.max(0, p.moisture - 1);
    for (const p of plots) {
      if (isReady(p)) {
        p.readyDays += 1;
        if (p.readyDays > READY_DAYS_BEFORE_WITHER) {
          p.withered = true;
          p.crop = null;
          p.growth = 0;
          p.readyDays = 0;
          events |= EVENT_WITHER;
        }
      }
    }
    if (state.upgrades.sprinkler) {
      for (const p of plots) if (p.tilled) p.moisture = MAX_MOISTURE;
    }
    state.day += 1;
    state.dayTime = 0;
    state.orders = state.orders.filter((o) => o.dueDay >= state.day);
    while (state.orders.length < 3 && state.day <= TOTAL_DAYS) newOrder();
    if (state.orders.length > 0) events |= EVENT_ORDER;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.won = state.earned >= GOAL_COINS;
      events |= state.won ? EVENT_WIN : EVENT_OVER;
    }
    return events;
  }

  function step(dt) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.dayTime += dt / DAY_SECONDS;
    for (const p of activePlots()) {
      if (p.crop && !p.withered && p.growth < 1) {
        p.growth = Math.min(1, p.growth + growthRate(p) * dt);
      }
    }
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      state.pestTimer = random.range(PEST_EVERY_SECONDS * 0.8, PEST_EVERY_SECONDS * 1.4);
      events |= spawnPest();
    }
    if (state.dayTime >= 1) events |= dawn();
    return events;
  }

  function applyTool(index) {
    if (state.over) return 0;
    const plot = state.plots[index];
    if (!plot || index >= plotCount()) return 0;
    if (plot.withered) {
      state.plots[index] = freshPlot(false);
      state.coins += COMPOST_VALUE;
      state.earned += COMPOST_VALUE;
      state.message = 'Cleared the withered bed. +1 coin of compost.';
      return EVENT_COIN;
    }
    const tool = state.selectedTool;
    if (tool === 'hoe') {
      if (plot.tilled) {
        state.message = 'Already tilled. Pick a seed and plant it.';
        return 0;
      }
      plot.tilled = true;
      plot.moisture = 0;
      state.message = 'Bed tilled. Now plant a seed.';
      return EVENT_TILL;
    }
    if (tool === 'can') {
      if (!plot.tilled) {
        state.message = 'Nothing to water on untilled grass.';
        return 0;
      }
      if (state.water <= 0) {
        state.message = 'The can is empty — refill it at the pond.';
        return 0;
      }
      if (plot.moisture >= MAX_MOISTURE) {
        state.message = 'This bed is soaked already.';
        return 0;
      }
      state.water -= 1;
      plot.moisture = Math.min(MAX_MOISTURE, plot.moisture + 1);
      state.message = plot.crop ? `Watered the ${CROP_BY_ID[plot.crop].name}.` : 'Watered the bed.';
      return EVENT_WATER;
    }
    if (tool === 'fertilizer') {
      if (!plot.crop || plot.withered) {
        state.message = 'Fertilizer only helps a growing crop.';
        return 0;
      }
      if (state.fertilizer <= 0) {
        state.message = 'No fertilizer left — buy some in the shop.';
        return 0;
      }
      state.fertilizer -= 1;
      plot.growth = Math.min(1, plot.growth + 0.25);
      state.message = 'Fertilizer! The crop jumps ahead.';
      return EVENT_PLANT;
    }
    if (tool === 'spray') {
      if (!plot.pest) {
        state.message = 'No aphids on this bed.';
        return 0;
      }
      if (state.spray <= 0) {
        state.message = 'No spray left — buy some in the shop.';
        return 0;
      }
      state.spray -= 1;
      plot.pest = false;
      state.message = 'Aphids gone. The crop can breathe again.';
      return EVENT_PLANT;
    }
    const crop = CROP_BY_ID[tool];
    if (crop) {
      if (!plot.tilled) {
        state.message = 'Till the bed with the hoe first.';
        return 0;
      }
      if (plot.crop) {
        state.message = 'Something already grows here.';
        return 0;
      }
      if (state.seeds[crop.id] <= 0) {
        state.message = `No ${crop.name} seeds left — buy some in the shop.`;
        return 0;
      }
      state.seeds[crop.id] -= 1;
      plot.crop = crop.id;
      plot.growth = 0;
      plot.readyDays = 0;
      state.stats.planted += 1;
      state.message = `${crop.name} planted. Keep it watered and it will be ready in ${crop.days} days.`;
      return EVENT_PLANT;
    }
    return 0;
  }

  function harvest(index) {
    if (state.over) return 0;
    const plot = state.plots[index];
    if (!plot || !isReady(plot)) return 0;
    const crop = CROP_BY_ID[plot.crop];
    const amount = plot.pest ? Math.round(2 * PEST_YIELD) : 2;
    state.harvest[crop.id] += amount;
    state.stats.harvested += amount;
    state.plots[index] = freshPlot(true);
    state.message = `Harvested ${amount} ${crop.name}${amount > 1 ? 's' : ''}. Sell them, or fill a market order.`;
    return EVENT_HARVEST;
  }

  function refillCan() {
    if (state.over) return 0;
    if (state.water >= state.canMax) {
      state.message = 'The can is already full.';
      return 0;
    }
    state.water = state.canMax;
    state.message = 'Can refilled at the pond.';
    return EVENT_WATER;
  }

  function buySeed(cropId) {
    if (state.over) return 0;
    const crop = CROP_BY_ID[cropId];
    if (!crop) return 0;
    if (state.coins < crop.seed) {
      state.message = `A ${crop.name} seed costs ${crop.seed} coins — not enough yet.`;
      return 0;
    }
    state.coins -= crop.seed;
    state.seeds[crop.id] += 1;
    state.message = `Bought a ${crop.name} seed.`;
    return EVENT_COIN;
  }

  function buySupply(kind) {
    if (state.over) return 0;
    const price = kind === 'fertilizer' ? FERTILIZER_PRICE : kind === 'spray' ? SPRAY_PRICE : 0;
    if (!price) return 0;
    if (state.coins < price) {
      state.message = `Not enough coins for ${kind}.`;
      return 0;
    }
    state.coins -= price;
    if (kind === 'fertilizer') state.fertilizer += 1;
    else state.spray += 1;
    state.message = `Bought ${kind}.`;
    return EVENT_COIN;
  }

  function sellAll() {
    if (state.over) return 0;
    let qty = 0;
    let total = 0;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id];
      if (n > 0) {
        qty += n;
        total += n * cropSellPrice(crop, state.day);
      }
    }
    if (qty === 0) {
      state.message = 'Nothing to sell — harvest a ripe crop first.';
      return 0;
    }
    for (const crop of CROPS) state.harvest[crop.id] = 0;
    state.coins += total;
    state.earned += total;
    state.stats.sold += qty;
    state.message = `Sold ${qty} crops for ${total} coins.`;
    return EVENT_COIN;
  }

  function deliverOrder(id) {
    const order = state.orders.find((o) => o.id === id);
    if (!order) return 0;
    const crop = CROP_BY_ID[order.crop];
    const have = state.harvest[order.crop];
    if (have < order.qty) {
      state.message = `Need ${order.qty} ${crop.name} — you have ${have}.`;
      return 0;
    }
    state.harvest[order.crop] -= order.qty;
    state.coins += order.reward;
    state.earned += order.reward;
    state.stats.ordersDone += 1;
    state.orders = state.orders.filter((o) => o.id !== id);
    state.message = `Order filled! +${order.reward} coins.`;
    return EVENT_COIN | EVENT_ORDER;
  }

  function buyUpgrade(id) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up || state.upgrades[id]) return 0;
    if (state.coins < up.price) {
      state.message = `${up.name} costs ${up.price} coins — not yet.`;
      return 0;
    }
    state.coins -= up.price;
    state.upgrades[id] = true;
    if (id === 'can') {
      state.canMax = BIG_CAN_CAPACITY;
      state.water = BIG_CAN_CAPACITY;
    }
    if (id === 'sprinkler') {
      for (const p of activePlots()) if (p.tilled) p.moisture = MAX_MOISTURE;
    }
    state.message = `${up.name} bought. ${up.desc}`;
    return EVENT_COIN;
  }

  function endDay() {
    if (state.over) return 0;
    return dawn();
  }

  reset();

  return {
    state,
    reset,
    step,
    applyTool,
    harvest,
    refillCan,
    buySeed,
    buySupply,
    sellAll,
    deliverOrder,
    buyUpgrade,
    plotCount,
    activePlots,
    isReady,
    seasonOf: (day) => seasonIndex(day === undefined ? state.day : day),
    endDay,
    spawnPest,
    dawn,
    growthRate,
  };
}
