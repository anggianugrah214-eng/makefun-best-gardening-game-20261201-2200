// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world with a scripted gardener — planting a
// spread of crops, watering them every day, harvesting what ripens — so the
// frame is what a real game looks like and the same seed always gives the same
// frame. The cover (start) shows the title over a fresh morning garden.
import { CROPS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plant a mixed bed: fast cheap crops up front, a few slow ones for variety. */
function plantMixed(world) {
  const plan = [0, 1, 2, 0, 1, 0, 2, 1, 0, 3, 1, 2, 0, 1, 4, 0, 2, 1, 0, 5, 1, 2, 0, 1,
    0, 2, 1, 0, 3, 1, 2, 0, 1, 0, 2, 1, 4, 0, 1, 2];
  const st = world.state;
  for (let i = 0; i < plan.length; i += 1) {
    const crop = CROPS[plan[i]];
    if ((st.seeds[crop.id] || 0) <= 0) world.buy('seed', crop.id);
    world.useTool('plant', plan[i], i % 8, Math.floor(i / 8));
  }
}

/** One day of tending: water every thirsty plot, harvest every ripe crop.
 *  Uses the day's real energy pool — no refill here, sleeping restores it. */
function tendDay(world, doHarvest = true) {
  const st = world.state;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const plot = world.plotAt(col, row);
      if (!plot) continue;
      if (plot.pest) world.shooPest(col, row);
      if (plot.weed) { world.useTool('hoe', 0, col, row); continue; }
      if (plot.crop >= 0 && world.isMature(plot)) {
        if (doHarvest) world.useTool('harvest', 0, col, row);
        continue;
      }
      if (plot.crop >= 0 && plot.moisture < 60) {
        if (st.can <= 0) world.refillCan();
        world.useTool('can', 0, col, row);
      }
    }
  }
}

/** Play forward `days` days, tending each one, then replant the empty beds. */
function playDays(world, days, doHarvest = true) {
  for (let d = 0; d < days; d += 1) {
    tendDay(world, doHarvest);
    if (d % 2 === 0) plantMixed(world);
    world.sellHarvest();
    const ev = world.sleep();
    if (ev === 2) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    plantMixed(world);
    playDays(world, 6);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'harvest') {
    plantMixed(world);
    playDays(world, 10);
    // The last four days the gardener only waters: ripe crops stay standing
    // in the beds for the harvest shot.
    playDays(world, 4, false);
    tendDay(world, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    plantMixed(world);
    playDays(world, 29);
    tendDay(world);
    world.sellHarvest();
    world.sleep();
    return { screen: SCREEN_OVER, best: world.score() };
  }
  // start: a fresh garden on day one, title screen over it.
  plantMixed(world);
  return { screen: SCREEN_TITLE, best: 0 };
}

// Keep STEP imported for the fixed-step contract the scenes share with main.js.
void STEP;
