// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and season over.
//
// ?seed=N fixes the weather and the overnight weeds and pests.
// ?shot=start|play|harvest|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_INVALID, EVENT_OVER } from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, ACTION_SLEEP,
  createInput,
} from './input.js';
import { toolButtons } from './input.js';
import {
  createRenderer, plotFromPoint, pondRect, SCREEN_OVER, SCREEN_PAUSED,
  SCREEN_PLAY, SCREEN_TITLE, shopRowAt,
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
// Test hook: lets an automated play-test (and the maker) read the garden
// state from the console without touching the game. Not used by the game.
window.__world = world;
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
  } catch { /* private windows: best lasts this visit only */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Park the pointer over the beds so the watering can in hand is visible.
  input.state.x = 560;
  input.state.y = 320;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world, input, scene.screen, scene.best, 'can', 0, 1 / 60);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }
  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    if (world.score() > best) {
      best = world.score();
      saveBest(best);
      audio.win();
    }
    announce(`Season over. Score ${world.score()}. Best ${best}.`);
  }

  function handleAction(action) {
    if (action === ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (action === ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (action === 'tool') return;
    if (screen === SCREEN_TITLE) {
      if (action === ACTION_CONFIRM) { audio.unlock(); startGame(); }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (action === ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    if (action === ACTION_CONFIRM) {
      // Keyboard: apply the held tool to the cursor's plot.
      const c = input.cursor;
      applyTool(c.col, c.row);
      return;
    }
    if (action === ACTION_SLEEP) {
      const ev = world.sleep();
      audio.day();
      if (ev === EVENT_OVER) endGame();
      else announce(`Day ${world.state.day}. ${world.state.log[0] || ''}`);
      return;
    }
    if (action === ACTION_SELL) {
      const got = world.sellHarvest();
      if (got > 0) audio.coin();
      else audio.error();
      return;
    }
    if (action === 'refill') world.refillCan();
  }

  const input = createInput(canvas, handleAction);

  function applyTool(col, row) {
    const plot = world.plotAt(col, row);
    if (!plot) return;
    if (plot.pest) {
      world.shooPest(col, row);
      audio.pest();
      return;
    }
    const tool = input.state.tool;
    const ev = world.useTool(tool, input.state.crop, col, row);
    if (ev === EVENT_INVALID) { audio.error(); return; }
    if (tool === 'plant') audio.plant();
    else if (tool === 'can') audio.water();
    else if (tool === 'harvest') audio.harvest();
    else if (tool === 'hoe') audio.hoe();
    else if (tool === 'fertilizer') audio.plant();
  }

  /** One click: tools, shop, pond, sell button, sleep button, or a plot. */
  function handleClick(p) {
    audio.unlock();
    if (screen === SCREEN_TITLE) { startGame(); return; }
    if (screen === SCREEN_OVER) { startGame(); return; }
    if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; return; }
    // Sleep button.
    if (p.x >= 1150 && p.x < 1256 && p.y >= 16 && p.y < 48) { handleAction(ACTION_SLEEP); return; }
    // Tool buttons.
    for (const b of toolButtons()) {
      if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h) {
        input.setTool(b.tool);
        return;
      }
    }
    // Seed shop rows: buy one seed (and select it for planting).
    const row = shopRowAt(p.x, p.y);
    if (row >= 0) {
      const bought = world.buy('seed', ['sunpetal', 'starcarrot', 'frostlettuce', 'moonberry', 'honeycorn', 'emberpumpkin'][row]);
      if (bought) { input.setCrop(row); audio.coin(); }
      else audio.error();
      return;
    }
    // Fertilizer buy line.
    if (p.x >= 24 && p.x < 260 && p.y >= 672 && p.y < 696) {
      if (world.buy('fertilizer')) audio.coin();
      else audio.error();
      return;
    }
    // Sell button.
    if (p.x >= 1020 && p.x < 1236 && p.y >= 400 && p.y < 432) { handleAction(ACTION_SELL); return; }
    // Pond: refill the can.
    const pond = pondRect();
    if (p.x >= pond.x && p.x < pond.x + pond.w && p.y >= pond.y && p.y < pond.y + pond.h) {
      if (world.refillCan()) audio.water();
      else audio.error();
      return;
    }
    // A garden plot.
    const plot = plotFromPoint(p.x, p.y);
    if (plot) {
      input.setCursor(plot.col, plot.row);
      applyTool(plot.col, plot.row);
    }
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const click = input.takeClick();
    if (click) handleClick(click);
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        for (const plot of world.state.plots) {
          if (plot.sparkle > 0) plot.sparkle = Math.max(0, plot.sparkle - STEP);
        }
      }
    }
    renderer.draw(world.state, world, input, screen, best, input.state.tool, input.state.crop, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Shot mode is staged before the loop starts, so the frame is deterministic.
const input = shot ? createInput(canvas, () => {}) : null;
if (shot) runShot(shot);
else runGame();
