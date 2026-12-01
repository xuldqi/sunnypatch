// The screenshot scenes behind ?shot=start|plant|harvest|end. Each one plays
// the real rules forward from a fresh garden for a fixed number of steps,
// steered by a simple autopilot (till every bed, plant a spread of crops,
// water anything thirsty, spray aphids, harvest what is ripe, sell and fill
// orders when the basket is full, and end the day when the sun sets), so every
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { CROP_ORDER, DAY_SECONDS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 4;
const PLANT_SECONDS = 150;
const END_SECONDS = 760;

/** One autopilot tick: pick the best next chore, then do it. */
function autopilot(world, allowHarvest = true) {
  const s = world.state;
  // Ripe first — a ready crop left standing withers.
  if (allowHarvest) {
    for (let i = 0; i < world.plotCount(); i++) {
      if (world.isReady(s.plots[i])) {
        world.harvest(i);
        return;
      }
    }
  }
  // Water anything thirsty that is growing.
  if (s.water > 0) {
    for (let i = 0; i < world.plotCount(); i++) {
      const p = s.plots[i];
      if (p.crop && !p.withered && p.moisture < 2) {
        s.selectedTool = 'can';
        world.applyTool(i);
        return;
      }
    }
  }
  if (s.water <= 0) {
    world.refillCan();
    return;
  }
  // Spray the aphids.
  for (let i = 0; i < world.plotCount(); i++) {
    if (s.plots[i].pest) {
      if (s.spray <= 0) world.buySupply('spray');
      s.selectedTool = 'spray';
      world.applyTool(i);
      return;
    }
  }
  // Plant an empty tilled bed, rotating through the crops.
  const planted = s.stats.planted;
  for (let i = 0; i < world.plotCount(); i++) {
    const p = s.plots[i];
    if (p.tilled && !p.crop && !p.withered) {
      const crop = CROP_ORDER[planted % CROP_ORDER.length];
      if (s.seeds[crop] <= 0) world.buySeed(crop);
      s.selectedTool = `seed:${crop}`;
      world.applyTool(i);
      return;
    }
  }
  // Till the next untilled bed.
  for (let i = 0; i < world.plotCount(); i++) {
    if (!s.plots[i].tilled) {
      s.selectedTool = 'hoe';
      world.applyTool(i);
      return;
    }
  }
  // Feed a slow crop when there is fertilizer to spare.
  if (s.fertilizer > 0) {
    for (let i = 0; i < world.plotCount(); i++) {
      const p = s.plots[i];
      if (p.crop && p.growth < 0.8 && !p.withered) {
        s.selectedTool = 'fertilizer';
        world.applyTool(i);
        return;
      }
    }
  }
}

function playForward(world, seconds, options = {}) {
  const { sell = true, harvest = true } = options;
  const steps = Math.floor(seconds / STEP);
  for (let n = 0; n < steps; n++) {
    if (world.state.over) break;
    autopilot(world, harvest);
    // Sell the basket and fill orders whenever they are ready.
    if (sell && n % 60 === 0) {
      for (const order of [...world.state.orders]) world.deliverOrder(order.id);
      world.sellAll();
    }
    if (world.state.dayTime >= 0.98) world.endDay();
    world.step(STEP);
  }
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'start') {
    // A half-grown garden behind the title, so the cover shows the game.
    playForward(world, START_SECONDS);
    s.selectedTool = 'can';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'plant') {
    playForward(world, PLANT_SECONDS);
    s.selectedTool = 'can';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    playForward(world, 360);
    // Let the next wave ripen without picking it, then pick some of it:
    // the frame shows READY beds and a stocked harvest basket.
    playForward(world, 100, { sell: false, harvest: false });
    let picked = 0;
    for (let i = 0; i < world.plotCount() && picked < 3; i++) {
      if (world.isReady(s.plots[i])) {
        world.harvest(i);
        picked += 1;
      }
    }
    s.selectedTool = 'can';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play the whole season out and show how it finished.
  playForward(world, END_SECONDS);
  while (!world.state.over) {
    world.sellAll();
    world.endDay();
    world.step(STEP);
  }
  return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.earned };
}
