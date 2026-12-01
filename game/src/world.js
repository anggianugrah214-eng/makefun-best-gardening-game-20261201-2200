// The garden's rules: plots, crops, water, weeds, pests, weather and days.
// Everything the renderer draws comes from this state, and every action the
// player takes goes through here first, so a screenshot scene can drive the
// same rules with a scripted autopilot.
import {
  BED, CAN_MAX, CROPS, ENERGY_MAX, GOAL_COINS, MOISTURE_MIN, SEASONS, SEASON_DAYS,
  TOTAL_DAYS, WATER_ADD, WEATHER,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DAY = 1;
export const EVENT_OVER = 2;
export const EVENT_INVALID = 4;

/** A fresh empty plot. */
function emptyPlot() {
  return { crop: -1, growth: 0, moisture: 40, weed: false, pest: false, wilted: false, sparkle: 0 };
}

export function seasonOf(day) {
  return Math.min(2, Math.floor((day - 1) / SEASON_DAYS));
}

export function cropById(id) {
  return CROPS.findIndex((c) => c.id === id);
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: 30,
    energy: ENERGY_MAX,
    can: CAN_MAX,
    fertilizer: 2,
    seeds: { sunpetal: 4, starcarrot: 3, frostlettuce: 2, moonberry: 0, honeycorn: 0, emberpumpkin: 0 },
    harvest: { sunpetal: 0, starcarrot: 0, frostlettuce: 0, moonberry: 0, honeycorn: 0, emberpumpkin: 0 },
    harvestedTotal: 0,
    earnedTotal: 0,
    plantedTotal: 0,
    plots: [],
    weather: [],
    log: [],
    over: false,
    won: false,
    rank: '',
  };
  for (let i = 0; i < BED.cols * BED.rows; i += 1) state.plots.push(emptyPlot());

  // Roll the whole season's forecast up front so the calendar can show it.
  for (let d = 1; d <= TOTAL_DAYS; d += 1) {
    const roll = random.next();
    state.weather.push(roll < 0.55 ? 0 : roll < 0.85 ? 1 : 2);
  }

  function season() { return seasonOf(state.day); }
  function weatherToday() { return WEATHER[state.weather[Math.min(state.day, TOTAL_DAYS) - 1]]; }
  function plotAt(col, row) {
    if (col < 0 || row < 0 || col >= BED.cols || row >= BED.rows) return null;
    return state.plots[row * BED.cols + col];
  }
  function note(text) {
    state.log.unshift(text);
    if (state.log.length > 4) state.log.length = 4;
  }
  function isMature(plot) {
    return plot.crop >= 0 && !plot.wilted && plot.growth >= 1;
  }
  function inSeason(crop) {
    return crop.seasons.includes(season());
  }

  /** Spend one energy; false when the player is spent for the day. */
  function spendEnergy() {
    if (state.energy <= 0) { note('Out of energy — sleep to start a new day.'); return false; }
    state.energy -= 1;
    return true;
  }

  /**
   * Use a tool on a plot. Returns an event mask; EVENT_INVALID when nothing
   * happened (wrong tool, not enough coins, empty can, no energy).
   */
  function useTool(tool, cropIndex, col, row) {
    if (state.over) return EVENT_INVALID;
    const plot = plotAt(col, row);
    if (!plot) return EVENT_INVALID;

    if (tool === 'plant') {
      if (plot.crop >= 0) return EVENT_INVALID;
      if (plot.weed) { note('Clear the weeds first (hoe).'); return EVENT_INVALID; }
      const crop = CROPS[cropIndex];
      if (!crop || (state.seeds[crop.id] || 0) <= 0) { note(`No ${crop ? crop.name : ''} seeds — buy some in the shop.`); return EVENT_INVALID; }
      if (!spendEnergy()) return EVENT_INVALID;
      state.seeds[crop.id] -= 1;
      plot.crop = cropIndex;
      plot.growth = 0;
      plot.wilted = false;
      state.plantedTotal += 1;
      note(`Planted ${crop.name}.`);
      return EVENT_NONE;
    }
    if (tool === 'can') {
      if (plot.crop < 0) return EVENT_INVALID;
      if (state.can <= 0) { note('The can is empty — click the pond to refill.'); return EVENT_INVALID; }
      if (!spendEnergy()) return EVENT_INVALID;
      state.can -= 1;
      plot.moisture = Math.min(100, plot.moisture + WATER_ADD);
      plot.sparkle = 0.6;
      return EVENT_NONE;
    }
    if (tool === 'harvest') {
      if (!isMature(plot)) return EVENT_INVALID;
      if (!spendEnergy()) return EVENT_INVALID;
      const crop = CROPS[plot.crop];
      state.harvest[crop.id] += crop.yield;
      state.harvestedTotal += crop.yield;
      state.plots[row * BED.cols + col] = { ...emptyPlot(), moisture: plot.moisture };
      note(`Harvested ${crop.yield}× ${crop.name}.`);
      return EVENT_NONE;
    }
    if (tool === 'hoe') {
      if (!plot.weed && !plot.wilted && plot.crop < 0) return EVENT_INVALID;
      if (!spendEnergy()) return EVENT_INVALID;
      if (plot.weed) { plot.weed = false; note('Weeds cleared.'); }
      else if (plot.wilted) {
        state.plots[row * BED.cols + col] = { ...emptyPlot(), moisture: plot.moisture };
        note('Wilted crop cleared.');
      } else {
        // Hoeing a living crop digs it up (sometimes the plan changes).
        state.plots[row * BED.cols + col] = { ...emptyPlot(), moisture: plot.moisture };
        note('Crop dug up.');
      }
      return EVENT_NONE;
    }
    if (tool === 'fertilizer') {
      if (plot.crop < 0 || plot.wilted || isMature(plot)) return EVENT_INVALID;
      if (state.fertilizer <= 0) { note('No fertilizer left — buy more in the shop.'); return EVENT_INVALID; }
      if (!spendEnergy()) return EVENT_INVALID;
      state.fertilizer -= 1;
      plot.growth = Math.min(1, plot.growth + 0.34);
      plot.sparkle = 0.6;
      note('Fertilizer fed the crop.');
      return EVENT_NONE;
    }
    return EVENT_INVALID;
  }

  /** Shoo a pest off a plot (free, no energy). */
  function shooPest(col, row) {
    const plot = plotAt(col, row);
    if (!plot || !plot.pest) return false;
    plot.pest = false;
    note('Pest shooed away!');
    return true;
  }

  /** Buy seeds or fertilizer from the shop. Returns false when unaffordable. */
  function buy(kind, id) {
    if (state.over) return false;
    if (kind === 'seed') {
      const crop = CROPS[cropById(id)];
      if (!crop || state.coins < crop.cost) return false;
      state.coins -= crop.cost;
      state.seeds[id] = (state.seeds[id] || 0) + 1;
      return true;
    }
    if (kind === 'fertilizer') {
      if (state.coins < 6) return false;
      state.coins -= 6;
      state.fertilizer += 1;
      return true;
    }
    return false;
  }

  /** Sell the whole harvest basket for coins. */
  function sellHarvest() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const n = state.harvest[crop.id] || 0;
      total += n * crop.sell;
      count += n;
      state.harvest[crop.id] = 0;
    }
    if (count === 0) return 0;
    state.coins += total;
    state.earnedTotal += total;
    note(`Sold ${count} crops for ${total} coins.`);
    return total;
  }

  /** Refill the watering can at the pond (free, no energy). */
  function refillCan() {
    if (state.can >= CAN_MAX) return false;
    state.can = CAN_MAX;
    note('Can refilled at the pond.');
    return true;
  }

  /** End the day: grow crops, dry or soak the soil, spawn weeds and pests. */
  function sleep() {
    if (state.over) return EVENT_INVALID;
    const w = weatherToday();
    for (const plot of state.plots) {
      plot.moisture = Math.max(0, Math.min(100, plot.moisture - w.dry));
      if (plot.sparkle > 0) plot.sparkle = 0;
      if (plot.crop >= 0 && !plot.wilted) {
        const crop = CROPS[plot.crop];
        const watered = plot.moisture > MOISTURE_MIN;
        const blocked = plot.weed || plot.pest;
        if (watered && !blocked) {
          const rate = inSeason(crop) ? 1 : 0.5;
          plot.growth = Math.min(1, plot.growth + rate / crop.days);
        }
        // Out-of-season crops left dry wilt overnight.
        if (!inSeason(crop) && !watered && random.next() < 0.25) {
          plot.wilted = true;
          note(`${crop.name} wilted in the wrong season.`);
        }
      }
      // Overnight weeds and pests, a few per night.
      if (plot.crop < 0 && !plot.weed && random.next() < 0.06) plot.weed = true;
      if (plot.crop >= 0 && !plot.wilted && !plot.pest && plot.growth > 0.2 && random.next() < 0.08) {
        plot.pest = true;
        note(`Pests on the ${CROPS[plot.crop].name}! Click them to shoo.`);
      }
    }
    state.day += 1;
    state.energy = ENERGY_MAX;
    state.can = CAN_MAX;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.won = state.coins + harvestValue() >= GOAL_COINS;
      const score = state.coins + harvestValue();
      state.rank = score >= 300 ? 'Master Gardener' : score >= GOAL_COINS ? 'Fine Gardener' : score >= 120 ? 'Keen Sprout' : 'Sleepy Seedling';
      return EVENT_OVER;
    }
    note(`Day ${state.day} — ${SEASONS[season()].name}, ${WEATHER[state.weather[state.day - 1]].name.toLowerCase()}.`);
    return EVENT_DAY;
  }

  function harvestValue() {
    let total = 0;
    for (const crop of CROPS) total += (state.harvest[crop.id] || 0) * crop.sell;
    return total;
  }

  function score() {
    return state.coins + harvestValue();
  }

  function reset() {
    const fresh = createWorld(random);
    const fs = fresh.state;
    Object.keys(state).forEach((k) => { state[k] = fs[k]; });
  }

  return {
    state, season, weatherToday, plotAt, useTool, shooPest, buy, sellHarvest,
    refillCan, sleep, isMature, inSeason, harvestValue, score, reset,
  };
}
