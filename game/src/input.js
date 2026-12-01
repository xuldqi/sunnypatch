// Sunnypatch — keyboard and pointer input, collected into action bits
// that the game loop takes and clears once per frame.
export const ACTION_CONFIRM = 1;
export const ACTION_END_DAY = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;
export const ACTION_CLICK = 16;

const TOOL_KEYS = {
  1: 'hoe',
  2: 'radish',
  3: 'lettuce',
  4: 'carrot',
  5: 'tomato',
  6: 'sunflower',
  7: 'pumpkin',
  8: 'can',
  9: 'fertilizer',
  0: 'spray',
};

export function createInput(canvas) {
  let actions = 0;
  let click = null;
  let tool = null;
  const mouse = { x: 0, y: 0, seen: false, at: 0 };

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.seen = true;
    mouse.at = performance.now();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    click = p;
    actions |= ACTION_CLICK;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      actions |= ACTION_CONFIRM | ACTION_END_DAY;
      e.preventDefault();
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (e.key === 'm' || e.key === 'M') {
      actions |= ACTION_MUTE;
    } else if (Object.hasOwn(TOOL_KEYS, e.key)) {
      tool = TOOL_KEYS[e.key];
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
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
