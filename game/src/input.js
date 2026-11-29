// Keyboard + mouse for two players on one keyboard, with a small input
// buffer so a move pressed a few frames early still comes out.
// P1: A/D move, W jump, S block, F jab, G kick, H special.
// P2: arrows move/jump/block, "," jab, "." kick, "/" special.
// Mouse: click to start / pause / rematch. Enter also confirms.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

const P1_KEYS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'jab',
  KeyG: 'kick',
  KeyH: 'special',
};

const P2_KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  Comma: 'jab',
  Period: 'kick',
  Slash: 'special',
};

/** Frames an attack press stays buffered before it expires. */
const BUFFER_FRAMES = 9;

/**
 * One player's live input: held directions plus a queue of buffered attack
 * presses (each with its age in frames). `consume()` returns the oldest
 * buffered attack and drops it; `tick()` ages the buffer each frame.
 */
export function createPlayerInput() {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    buffer: [],
    press(action) {
      if (action === 'jab' || action === 'kick' || action === 'special') {
        this.buffer.push({ action, age: 0 });
        if (this.buffer.length > 3) this.buffer.shift();
      }
    },
    consume() {
      const next = this.buffer.shift();
      return next ? next.action : null;
    },
    tick() {
      for (const entry of this.buffer) entry.age += 1;
      while (this.buffer.length > 0 && this.buffer[0].age > BUFFER_FRAMES) this.buffer.shift();
    },
  };
}

export function createInput(canvas) {
  const p1 = createPlayerInput();
  const p2 = createPlayerInput();
  let confirmPressed = false;
  let pausePressed = false;
  let clickCount = 0;

  function apply(code, down) {
    const a1 = P1_KEYS[code];
    if (a1) {
      if (a1 === 'jump') p1.jump = down;
      else if (a1 === 'block') p1.block = down;
      else if (a1 === 'left') p1.left = down;
      else if (a1 === 'right') p1.right = down;
      else if (down) p1.press(a1);
      return true;
    }
    const a2 = P2_KEYS[code];
    if (a2) {
      if (a2 === 'jump') p2.jump = down;
      else if (a2 === 'block') p2.block = down;
      else if (a2 === 'left') p2.left = down;
      else if (a2 === 'right') p2.right = down;
      else if (down) p2.press(a2);
      return true;
    }
    return false;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') {
      confirmPressed = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      pausePressed = true;
      event.preventDefault();
      return;
    }
    if (apply(event.code, true)) event.preventDefault();
  }

  function onKeyUp(event) {
    apply(event.code, false);
  }

  function onClick() {
    clickCount += 1;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onClick);

  return {
    p1,
    p2,
    /** True once since the last call when confirm was pressed or clicked. */
    takeConfirm() {
      const hit = confirmPressed || clickCount > 0;
      confirmPressed = false;
      clickCount = 0;
      return hit;
    },
    /** True once since the last call when pause was pressed. */
    takePause() {
      const hit = pausePressed;
      pausePressed = false;
      return hit;
    },
  };
}
