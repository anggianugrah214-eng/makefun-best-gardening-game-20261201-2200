// Mouse and keyboard input, in logical 1280x720 coordinates. The canvas is
// scaled to the window, so pointer positions are unscaled back into the field.
import { FIELD, TOOLS } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SLEEP = 'sleep';
export const ACTION_MUTE = 'mute';
export const ACTION_SELL = 'sell';

export function createInput(canvas, onAction) {
  const keys = new Set();
  const state = { x: 0, y: 0, down: false, clicked: null, tool: 'can', crop: 0 };
  let cursor = { col: 3, row: 2 };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onPointerDown(event) {
    const p = toLogical(event);
    state.x = p.x;
    state.y = p.y;
    state.down = true;
    state.clicked = p;
    event.preventDefault();
  }
  function onPointerMove(event) {
    const p = toLogical(event);
    state.x = p.x;
    state.y = p.y;
  }
  function onPointerUp() { state.down = false; }

  function onKeyDown(event) {
    const k = event.key.toLowerCase();
    if (k === ' ' || k === 'enter') { onAction(ACTION_CONFIRM); event.preventDefault(); return; }
    if (k === 'p' || k === 'escape') { onAction(ACTION_PAUSE); return; }
    if (k === 'n') { onAction(ACTION_SLEEP); return; }
    if (k === 'm') { onAction(ACTION_MUTE); return; }
    if (k === 's') { onAction(ACTION_SELL); return; }
    if (k === 'r') { onAction('refill'); return; }
    if (k >= '1' && k <= '6') {
      state.tool = 'plant';
      state.crop = Number(k) - 1;
      onAction('tool');
      return;
    }
    if (k === '7' || k === 'q') { state.tool = 'can'; onAction('tool'); return; }
    if (k === '8' || k === 'e') { state.tool = 'harvest'; onAction('tool'); return; }
    if (k === '9' || k === 'h') { state.tool = 'hoe'; onAction('tool'); return; }
    if (k === '0' || k === 'f') { state.tool = 'fertilizer'; onAction('tool'); return; }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 'd'].includes(k)) {
      // WASD up/left/right move the cursor; down is ArrowDown only, because
      // S sells the harvest.
      if (k === 'arrowup' || k === 'w') cursor.row = Math.max(0, cursor.row - 1);
      if (k === 'arrowdown') cursor.row = Math.min(4, cursor.row + 1);
      if (k === 'arrowleft' || k === 'a') cursor.col = Math.max(0, cursor.col - 1);
      if (k === 'arrowright' || k === 'd') cursor.col = Math.min(7, cursor.col + 1);
      keys.add(k);
      event.preventDefault();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  return {
    state,
    get cursor() { return cursor; },
    setCursor(col, row) { cursor = { col, row }; },
    takeClick() {
      const c = state.clicked;
      state.clicked = null;
      return c;
    },
    setTool(tool) { state.tool = tool; },
    setCrop(i) { state.crop = i; state.tool = 'plant'; },
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}

/** Tool button hit areas, shared by the renderer and the click handler. */
export function toolButtons() {
  return TOOLS.map((t, i) => ({ tool: t.id, x: 24, y: 150 + i * 56, w: 150, h: 48 }));
}
