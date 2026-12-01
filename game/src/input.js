// Mouse and keyboard, read once a frame: the garden is played by clicking
// beds and pressing 1-0 to pick a tool, Space to end the day, P to pause.
import { CROP_ORDER } from './config.js';

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_END_DAY = 1 << 1;
export const ACTION_PAUSE = 1 << 2;
export const ACTION_MUTE = 1 << 3;
export const ACTION_CLICK = 1 << 4;

/** Tool keys: 1 hoe, 2-7 the six seeds, 8 can, 9 fertilizer, 0 spray. */
const TOOL_KEYS = {
  Digit1: 'hoe',
  Digit8: 'can',
  Digit9: 'fertilizer',
  Digit0: 'spray',
};
for (const id of CROP_ORDER) {
  const cropKey = { radish: 'Digit2', lettuce: 'Digit3', carrot: 'Digit4', tomato: 'Digit5', sunflower: 'Digit6', pumpkin: 'Digit7' }[id];
  TOOL_KEYS[cropKey] = `seed:${id}`;
}

export function createInput(canvas) {
  let actions = 0;
  let click = null;
  let mouse = { x: 0, y: 0, seen: false, at: 0 };
  let tool = null;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    mouse = { x: p.x, y: p.y, seen: true, at: performance.now() };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    mouse = { x: p.x, y: p.y, seen: true, at: performance.now() };
    click = { x: p.x, y: p.y };
    actions |= ACTION_CLICK;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM | ACTION_END_DAY;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
    } else if (TOOL_KEYS[event.code]) {
      tool = TOOL_KEYS[event.code];
    }
  });

  return {
    /** One-shot actions since the last call, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click point since the last call, then cleared. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** A tool key pressed since the last call, then cleared. */
    takeTool() {
      const taken = tool;
      tool = null;
      return taken;
    },
    mouse() {
      return mouse;
    },
  };
}
