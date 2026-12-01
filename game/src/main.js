// Sunnypatch — entry point: wires input, world, renderer and audio
// together, runs the frame loop, and stages the four screenshot scenes
// when ?shot= is present.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createInput,
  ACTION_CONFIRM,
  ACTION_END_DAY,
  ACTION_PAUSE,
  ACTION_MUTE,
  ACTION_CLICK,
} from './input.js';
import {
  createWorld,
  EVENT_TILL,
  EVENT_PLANT,
  EVENT_WATER,
  EVENT_HARVEST,
  EVENT_COIN,
  EVENT_PEST,
  EVENT_WITHER,
  EVENT_ORDER,
  EVENT_WIN,
  EVENT_OVER,
} from './world.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_WIN, SCREEN_OVER } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');
const MAX_FRAME = 0.25;

function randomSeed() {
  return Math.floor(Math.random() * 2 ** 32);
}

function runShot(name) {
  const seed = seedParam === null ? randomSeed() : Number(seedParam);
  const world = createWorld(createRandom(seed));
  const scene = stageShot(name, world);
  const renderer = createRenderer(canvas);
  renderer.draw(world, scene.screen, scene.best);
  renderer.draw(world, scene.screen, scene.best);
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  const renderer = createRenderer(canvas);
  const audio = createAudio();
  const world = createWorld(createRandom(randomSeed()));
  let screen = SCREEN_TITLE;
  let best = 0;
  try {
    best = Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    best = 0;
  }
  let acc = 0;
  let last = performance.now();

  function announce(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    acc = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant a seed, keep it watered.');
  }

  function endSeason() {
    screen = world.state.won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // best score is a nicety; a blocked store must not break the game.
      }
    }
    if (world.state.won) {
      announce(`A season well grown. ${world.state.earned} coins banked. Best ${best}.`);
    } else {
      announce(`The season ends. ${world.state.earned} coins banked. Best ${best}.`);
    }
  }

  function handleClick(point) {
    const hit = renderer.hitTest(point, world);
    if (!hit) return 0;
    const s = world.state;
    if (hit.kind === 'plot') {
      if (world.isReady(s.plots[hit.index])) return world.harvest(hit.index);
      return world.applyTool(hit.index);
    }
    if (hit.kind === 'pond') return world.refillCan();
    if (hit.kind === 'tool') {
      s.selectedTool = hit.tool;
      return 0;
    }
    if (hit.kind === 'buy-seed') return world.buySeed(hit.crop);
    if (hit.kind === 'buy-supply') return world.buySupply(hit.supply);
    if (hit.kind === 'sell') return world.sellAll();
    if (hit.kind === 'deliver') return world.deliverOrder(hit.id);
    if (hit.kind === 'upgrade') return world.buyUpgrade(hit.id);
    if (hit.kind === 'end-day') return world.endDay();
    return 0;
  }

  function playEvents(events) {
    if (events & EVENT_TILL) audio.till();
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_COIN) audio.coin();
    if (events & EVENT_PEST) audio.pest();
    if (events & EVENT_WITHER) audio.wither();
    if (events & EVENT_ORDER) audio.order();
    if (events & EVENT_WIN) audio.victory();
    if (events & EVENT_OVER) audio.defeat();
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    playEvents(events);
    if (events) announce(world.state.message);
    if (world.state.over) endSeason();
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const off = audio.toggleMute();
      announce(off ? 'Sound off.' : 'Sound on.');
    }
    if ((actions & ACTION_CONFIRM) && screen !== SCREEN_PLAY) {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      input.takeClick();
      return;
    }
    if ((actions & ACTION_CLICK) && (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER)) {
      input.takeClick();
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const tool = input.takeTool();
    if (tool) world.state.selectedTool = tool;
    const click = input.takeClick();
    if (click) {
      audio.unlock();
      const events = handleClick(click);
      playEvents(events);
      if (events) announce(world.state.message);
    }
    if (actions & ACTION_END_DAY) {
      const events = world.endDay();
      playEvents(events);
      if (events) announce(world.state.message);
      if (world.state.over) endSeason();
    }
    if (actions & ACTION_CLICK) input.takeClick();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += dt;
    handleActions(input.takeActions());
    if (screen === SCREEN_PLAY) {
      while (acc >= STEP) {
        step();
        acc -= STEP;
      }
    } else {
      acc = 0;
    }
    renderer.draw(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunnypatch. Press Space or click to step into the garden.');
  requestAnimationFrame(frame);
}

if (shotParam) runShot(shotParam);
else runGame();
