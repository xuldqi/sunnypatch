// Sunnypatch — the garden itself: beds, crops, water, pests, orders, the shop
// and the season. No drawing here, no input here: main.js calls applyTool and
// applyUi for clicks, step() advances the day, and render.js paints the state.
//
// A day is DAY_SECONDS of play. Crops grow only while their bed is moist;
// at dawn moisture drops, ready crops age toward withering, the sprinkler
// (if bought) waters everything, and a new market order arrives. Twelve days
// make the season; banking GOAL_COINS by the last dawn wins it.
import {
  BIG_CAN_CAPACITY, CAN_CAPACITY, COMPOST_VALUE, CROP_ORDER, CROPS, DAYS_PER_SEASON,
  DAY_SECONDS, EXTRA_PLOTS, FERTILIZER_PRICE, GOAL_COINS, MAX_MOISTURE, PEST_EVERY_SECONDS,
  PEST_YIELD, READY_DAYS_BEFORE_WITHER, SEASONS, SPRAY_PRICE, START_COINS, START_PLOTS,
  TOTAL_DAYS, UPGRADES,
} from './config.js';

export const EVENT_TILL = 1 << 0;
export const EVENT_PLANT = 1 << 1;
export const EVENT_WATER = 1 << 2;
export const EVENT_HARVEST = 1 << 3;
export const EVENT_COIN = 1 << 4;
export const EVENT_PEST = 1 << 5;
export const EVENT_WITHER = 1 << 6;
export const EVENT_ORDER = 1 << 7;
export const EVENT_WIN = 1 << 8;
export const EVENT_OVER = 1 << 9;

/** Garden geometry, shared with render.js and its hit test. */
export const GARDEN = { x: 36, y: 96, cols: 4, rows: 4, w: 196, h: 118, gapX: 14, gapY: 14 };
export const POND_RECT = { x: 36, y: 640, w: 250, h: 116 };
export const COMPOST_RECT = { x: 300, y: 640, w: 130, h: 116 };

export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  return {
    x: GARDEN.x + col * (GARDEN.w + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.h + GARDEN.gapY),
    w: GARDEN.w,
    h: GARDEN.h,
  };
}

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function cropSellPrice(cropId, day) {
  const crop = CROPS[cropId];
  return crop.sell + (crop.season === seasonOf(day) ? 2 : 0);
}

function emptySeeds() {
  const seeds = {};
  for (const id of CROP_ORDER) seeds[id] = 0;
  return seeds;
}

function freshPlot() {
  return { tilled: false, crop: null, growth: 0, moisture: 0, pest: false, readyDays: 0, withered: false };
}

export function createWorld(random) {
  let orderSeq = 0;
  const state = {};

  function newOrder() {
    const crop = random.pick(CROP_ORDER);
    const qty = random.int(2, 4);
    const reward = Math.round(qty * cropSellPrice(crop, state.day) * 1.5);
    orderSeq += 1;
    return { id: orderSeq, crop, qty, reward, dueDay: Math.min(state.day + 2, TOTAL_DAYS) };
  }

  function reset() {
    orderSeq = 0;
    state.day = 1;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.earned = 0;
    state.water = CAN_CAPACITY;
    state.canMax = CAN_CAPACITY;
    state.seeds = emptySeeds();
    state.seeds.radish = 2;
    state.seeds.lettuce = 1;
    state.harvest = emptySeeds();
    state.fertilizer = 1;
    state.spray = 1;
    state.plots = [];
    for (let i = 0; i < START_PLOTS + EXTRA_PLOTS; i++) state.plots.push(freshPlot());
    state.upgrades = { beds: false, can: false, sprinkler: false, scarecrow: false };
    state.orders = [newOrder(), newOrder(), newOrder()];
    state.stats = { planted: 0, harvested: 0, sold: 0, ordersDone: 0 };
    state.selectedTool = 'hoe';
    state.message = 'Till a bed, plant a seed, keep it watered.';
    state.messageAt = 0;
    state.pestTimer = PEST_EVERY_SECONDS * 0.7;
    state.over = false;
    state.won = false;
    state.elapsed = 0;
  }

  function say(message) {
    state.message = message;
    state.messageAt = state.elapsed;
  }

  function plotCount() {
    return state.upgrades.beds ? START_PLOTS + EXTRA_PLOTS : START_PLOTS;
  }

  function activePlots() {
    return state.plots.slice(0, plotCount());
  }

  function isReady(plot) {
    return plot.crop !== null && plot.growth >= 1 && !plot.withered;
  }

  function growthRate(plot) {
    if (!plot.crop || plot.withered) return 0;
    if (plot.moisture <= 0) return 0;
    const crop = CROPS[plot.crop];
    let rate = 1 / (crop.days * DAY_SECONDS);
    if (crop.season === seasonOf(state.day)) rate *= 1.33;
    if (plot.pest) rate *= 0.5;
    return rate;
  }

  function spawnPest() {
    if (state.upgrades.scarecrow) return 0;
    const candidates = activePlots().filter((p) => p.crop && !p.pest && !p.withered);
    if (candidates.length === 0) return 0;
    random.pick(candidates).pest = true;
    say('Aphids! Spray the crawling bed before they eat the crop.');
    return EVENT_PEST;
  }

  function dawn() {
    let events = 0;
    for (const plot of activePlots()) {
      plot.moisture = Math.max(0, plot.moisture - 1);
      if (isReady(plot)) {
        plot.readyDays += 1;
        if (plot.readyDays > READY_DAYS_BEFORE_WITHER) {
          plot.withered = true;
          plot.crop = null;
          plot.growth = 0;
          events |= EVENT_WITHER;
        }
      }
    }
    if (state.upgrades.sprinkler) {
      for (const plot of activePlots()) if (plot.tilled) plot.moisture = MAX_MOISTURE;
    }
    state.day += 1;
    state.dayTime = 0;
    state.orders = state.orders.filter((o) => o.dueDay >= state.day);
    while (state.orders.length < 3 && state.day <= TOTAL_DAYS) state.orders.push(newOrder());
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
    for (const plot of activePlots()) {
      if (plot.crop && !plot.withered && plot.growth < 1) {
        plot.growth = Math.min(1, plot.growth + growthRate(plot) * dt);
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

  /** One click on a bed with the selected tool. Returns an event bitmask. */
  function applyTool(index) {
    if (state.over) return 0;
    const plot = state.plots[index];
    if (!plot || index >= plotCount()) return 0;
    const tool = state.selectedTool;
    if (plot.withered) {
      state.plots[index] = freshPlot();
      state.coins += COMPOST_VALUE;
      state.earned += COMPOST_VALUE;
      say(`Cleared the withered bed. +${COMPOST_VALUE} coin of compost.`);
      return EVENT_COIN;
    }
    if (tool === 'hoe') {
      if (plot.tilled) {
        say('Already tilled. Pick a seed and plant it.');
        return 0;
      }
      plot.tilled = true;
      plot.moisture = 0;
      say('Bed tilled. Now plant a seed.');
      return EVENT_TILL;
    }
    if (tool.startsWith('seed:')) {
      const crop = tool.slice(5);
      if (!plot.tilled) {
        say('Till the bed with the hoe first.');
        return 0;
      }
      if (plot.crop) {
        say('Something already grows here.');
        return 0;
      }
      if (state.seeds[crop] <= 0) {
        say(`No ${CROPS[crop].name} seeds left — buy some in the shop.`);
        return 0;
      }
      state.seeds[crop] -= 1;
      plot.crop = crop;
      plot.growth = 0;
      plot.readyDays = 0;
      state.stats.planted += 1;
      say(`${CROPS[crop].name} planted. Keep it watered and it will be ready in ${CROPS[crop].days} days.`);
      return EVENT_PLANT;
    }
    if (tool === 'can') {
      if (!plot.tilled) {
        say('Nothing to water on untilled grass.');
        return 0;
      }
      if (state.water <= 0) {
        say('The can is empty — refill it at the pond.');
        return 0;
      }
      if (plot.moisture >= MAX_MOISTURE) {
        say('This bed is soaked already.');
        return 0;
      }
      state.water -= 1;
      plot.moisture = Math.min(MAX_MOISTURE, plot.moisture + 1);
      say(plot.crop ? `Watered the ${CROPS[plot.crop].name}.` : 'Watered the bed.');
      return EVENT_WATER;
    }
    if (tool === 'fertilizer') {
      if (!plot.crop || plot.withered) {
        say('Fertilizer only helps a growing crop.');
        return 0;
      }
      if (state.fertilizer <= 0) {
        say('No fertilizer left — buy some in the shop.');
        return 0;
      }
      state.fertilizer -= 1;
      plot.growth = Math.min(1, plot.growth + 0.25);
      say('Fertilizer! The crop jumps ahead.');
      return EVENT_PLANT;
    }
    if (tool === 'spray') {
      if (!plot.pest) {
        say('No aphids on this bed.');
        return 0;
      }
      if (state.spray <= 0) {
        say('No spray left — buy some in the shop.');
        return 0;
      }
      state.spray -= 1;
      plot.pest = false;
      say('Aphids gone. The crop can breathe again.');
      return EVENT_PLANT;
    }
    return 0;
  }

  /** A click on a ready bed always harvests, whatever tool is held. */
  function harvest(index) {
    if (state.over) return 0;
    const plot = state.plots[index];
    if (!plot || !isReady(plot)) return 0;
    const crop = plot.crop;
    const units = plot.pest ? 1 : 2;
    state.harvest[crop] += units;
    state.stats.harvested += units;
    state.plots[index] = { ...freshPlot(), tilled: true };
    say(`Harvested ${units} ${CROPS[crop].name}${units > 1 ? 's' : ''}. Sell them, or fill a market order.`);
    return EVENT_HARVEST;
  }

  function refillCan() {
    if (state.over) return 0;
    if (state.water >= state.canMax) {
      say('The can is already full.');
      return 0;
    }
    state.water = state.canMax;
    say('Can refilled at the pond.');
    return EVENT_WATER;
  }

  function buySeed(crop) {
    if (state.over) return 0;
    const price = CROPS[crop].seed;
    if (state.coins < price) {
      say(`A ${CROPS[crop].name} seed costs ${price} coins — not enough yet.`);
      return 0;
    }
    state.coins -= price;
    state.seeds[crop] += 1;
    say(`Bought a ${CROPS[crop].name} seed.`);
    return EVENT_COIN;
  }

  function buySupply(kind) {
    if (state.over) return 0;
    const price = kind === 'fertilizer' ? FERTILIZER_PRICE : SPRAY_PRICE;
    if (state.coins < price) {
      say(`Not enough coins for ${kind}.`);
      return 0;
    }
    state.coins -= price;
    if (kind === 'fertilizer') state.fertilizer += 1;
    else state.spray += 1;
    say(`Bought ${kind}.`);
    return EVENT_COIN;
  }

  function sellAll() {
    if (state.over) return 0;
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id];
      if (n > 0) {
        total += n * cropSellPrice(id, state.day);
        count += n;
        state.harvest[id] = 0;
      }
    }
    if (count === 0) {
      say('Nothing to sell — harvest a ripe crop first.');
      return 0;
    }
    state.coins += total;
    state.earned += total;
    state.stats.sold += count;
    say(`Sold ${count} crops for ${total} coins.`);
    return EVENT_COIN;
  }

  function deliverOrder(orderId) {
    if (state.over) return 0;
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return 0;
    if (state.harvest[order.crop] < order.qty) {
      say(`Need ${order.qty} ${CROPS[order.crop].name} — you have ${state.harvest[order.crop]}.`);
      return 0;
    }
    state.harvest[order.crop] -= order.qty;
    state.coins += order.reward;
    state.earned += order.reward;
    state.stats.ordersDone += 1;
    state.orders = state.orders.filter((o) => o.id !== orderId);
    say(`Order filled! +${order.reward} coins.`);
    return EVENT_COIN | EVENT_ORDER;
  }

  function buyUpgrade(id) {
    if (state.over) return 0;
    const upgrade = UPGRADES.find((u) => u.id === id);
    if (!upgrade || state.upgrades[id]) return 0;
    if (state.coins < upgrade.cost) {
      say(`${upgrade.name} costs ${upgrade.cost} coins — not yet.`);
      return 0;
    }
    state.coins -= upgrade.cost;
    state.upgrades[id] = true;
    if (id === 'can') {
      state.canMax = BIG_CAN_CAPACITY;
      state.water = BIG_CAN_CAPACITY;
    }
    if (id === 'sprinkler') {
      for (const plot of activePlots()) if (plot.tilled) plot.moisture = MAX_MOISTURE;
    }
    say(`${upgrade.name} bought. ${upgrade.desc}.`);
    return EVENT_COIN;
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
    isReady,
    seasonOf: () => seasonOf(state.day),
    endDay() {
      if (state.over) return 0;
      return dawn();
    },
  };
}
