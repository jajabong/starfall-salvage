// Keyboard and pointer input. Held keys give a thrust vector and a held mine flag;
// one-shot presses (start, pause, scan, sell, refuel, repair, mute) are queued as
// bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. A click on the star map sets a navigation target
// the ship steers toward on its own.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_SELL = 8;
export const ACTION_BUY_FUEL = 16;
export const ACTION_REPAIR = 32;
export const ACTION_MUTE = 64;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, mine: false };
  let actions = 0;
  let target = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'Space') {
      held.mine = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_SCAN;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_SELL;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_BUY_FUEL;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_REPAIR;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (event.code === 'Space') held.mine = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    held.mine = false;
  });
  // Click to navigate: convert the click to playfield coordinates and steer there.
  // The same click also confirms on the title and end screens.
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const scale = Math.min((rect.width * ratio) / 1280, (rect.height * ratio) / 720);
    const offsetX = (rect.width * ratio - 1280 * scale) / 2;
    const offsetY = (rect.height * ratio - 720 * scale) / 2;
    target = {
      x: (event.clientX * ratio - rect.left * ratio - offsetX) / scale,
      y: (event.clientY * ratio - rect.top * ratio - offsetY) / scale,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Thrust vector, each component in -1..1. */
    thrust() {
      return {
        tx: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        ty: (held.down ? 1 : 0) - (held.up ? 1 : 0),
      };
    },
    mineHeld() {
      return held.mine;
    },
    /** The click navigation target, or null. */
    navTarget() {
      return target;
    },
    clearTarget() {
      target = null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
