// Sunnypatch — screenshot staging and the autopilot gardener: one small
// decision per tick, always the most urgent job first, so a whole season
// can be played hands-free for the preview shots.
import { CROP_ORDER, STEP } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_OVER } from './render.js';

export const START_SECONDS = 4;
export const PLANT_SECONDS = 150;
export const END_SECONDS = 760;

export function autopilot(world, allowHarvest = true) {
  const s = world.state;
  const plots = world.activePlots();

  if (allowHarvest) {
    for (let i = 0; i < plots.length; i++) {
      if (world.isReady(plots[i])) {
        world.harvest(i);
        return;
      }
    }
  }

  if (s.water > 0) {
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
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

  for (let i = 0; i < plots.length; i++) {
    if (plots[i].pest) {
      if (s.spray <= 0) world.buySupply('spray');
      s.selectedTool = 'spray';
      world.applyTool(i);
      return;
    }
  }

  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (p.tilled && !p.crop && !p.withered) {
      const cropId = CROP_ORDER[s.stats.planted % CROP_ORDER.length];
      if (s.seeds[cropId] <= 0) world.buySeed(cropId);
      s.selectedTool = cropId;
      world.applyTool(i);
      return;
    }
  }

  for (let i = 0; i < plots.length; i++) {
    if (!plots[i].tilled) {
      s.selectedTool = 'hoe';
      world.applyTool(i);
      return;
    }
  }

  if (s.fertilizer > 0) {
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (p.crop && p.growth < 0.8 && !p.withered) {
        s.selectedTool = 'fertilizer';
        world.applyTool(i);
        return;
      }
    }
  }
}

export function playForward(world, seconds, options = {}) {
  const sell = options.sell !== undefined ? options.sell : true;
  const harvest = options.harvest !== undefined ? options.harvest : true;
  const steps = Math.floor(seconds / STEP);
  for (let n = 0; n < steps; n++) {
    if (world.state.over) break;
    autopilot(world, harvest);
    if (sell && n % 60 === 0) {
      for (const o of [...world.state.orders]) world.deliverOrder(o.id);
      world.sellAll();
    }
    if (world.state.dayTime >= 0.98) world.endDay();
    world.step(STEP);
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'start') {
    playForward(world, START_SECONDS);
    world.state.selectedTool = 'can';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'plant') {
    playForward(world, PLANT_SECONDS);
    world.state.selectedTool = 'can';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    playForward(world, 360);
    playForward(world, 100, { sell: false, harvest: false });
    let done = 0;
    for (let i = 0; i < world.plotCount() && done < 3; i++) {
      if (world.isReady(world.state.plots[i])) {
        world.harvest(i);
        done++;
      }
    }
    world.state.selectedTool = 'can';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  playForward(world, END_SECONDS);
  while (!world.state.over) {
    world.sellAll();
    world.endDay();
    world.step(STEP);
  }
  return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.earned };
}
