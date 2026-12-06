// Lantern Reach — keyboard and mouse input. The game reads this once a
// frame: held keys for thrust and turning, one-shot actions for scan, dock,
// pause, mute and confirm, and mouse clicks converted to world coordinates
// by the caller (the renderer owns the camera, so input never does).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_DOCK = 8;
export const ACTION_MUTE = 16;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyE: ACTION_SCAN,
  KeyF: ACTION_DOCK,
  KeyM: ACTION_MUTE,
};

/** Attach listeners to `canvas` and return the live input state. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let clickWorld = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      actions |= action;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    clickWorld = null;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** -1 left, 0 none, +1 right, from A/D or the arrow keys. */
    turn() {
      const left = keys.has('KeyA') || keys.has('ArrowLeft');
      const right = keys.has('KeyD') || keys.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** W / Up thrusts forward; S / Down brakes. */
    thrust() {
      return keys.has('KeyW') || keys.has('ArrowUp');
    },
    brake() {
      return keys.has('KeyS') || keys.has('ArrowDown');
    },
    /** One-shot actions since the last read; Space is both confirm and scan. */
    takeActions() {
      const taken = actions;
      actions = 0;
      if (taken & ACTION_CONFIRM) return taken | ACTION_SCAN;
      return taken;
    },
    /** The latest mouse click in screen pixels, once, then forgotten. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    setClickWorld(point) {
      clickWorld = point;
    },
    takeClickWorld() {
      const taken = clickWorld;
      clickWorld = null;
      return taken;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
