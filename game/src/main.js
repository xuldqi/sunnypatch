// Boot and the one loop: clicks are read every frame, the garden advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, season won and season over.
//
// ?seed=N fixes the garden. ?shot=start|plant|harvest|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CLICK, ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  createRenderer, hitTest,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best season then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till a bed, plant a seed, keep it watered.');
  }

  function endSeason() {
    screen = world.state.won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(world.state.won
      ? `A season well grown. ${world.state.earned} coins banked. Best ${best}.`
      : `The season ends. ${world.state.earned} coins banked. Best ${best}.`);
  }

  /** One click: a bed, the pond, or a sidebar button. Returns audio events. */
  function handleClick(point) {
    const hit = hitTest(world.state, point.x, point.y);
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
    // world.js event bits, in the same order as world.js defines them.
    if (events & 1) audio.till();
    if (events & 2) audio.plant();
    if (events & 4) audio.water();
    if (events & 8) audio.harvest();
    if (events & 16) audio.coin();
    if (events & 32) audio.pest();
    if (events & 64) audio.wither();
    if (events & 128) audio.order();
    if (events & 256) audio.victory();
    if (events & 512) audio.defeat();
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    playEvents(events);
    if (world.state.over) endSeason();
  }

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && screen !== SCREEN_PLAY) {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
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
      playEvents(handleClick(click));
    }
    if (actions & ACTION_END_DAY) {
      playEvents(world.endDay());
      if (world.state.over) endSeason();
    }
    if (actions & ACTION_CLICK) input.takeClick();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input.takeActions());
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_TITLE) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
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

if (shot) runShot(shot);
else runGame();
