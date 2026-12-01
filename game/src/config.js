// Every tuning number, crop and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The garden bed: 8 columns by 5 rows of soil plots. */
export const BED = { cols: 8, rows: 5, x: 300, y: 150, plot: 76, gap: 10 };

/** One season lasts this many days; three seasons make one game. */
export const SEASON_DAYS = 10;
export const TOTAL_DAYS = 30;
export const GOAL_COINS = 200;

/** Energy: every garden action costs one; sleeping restores it. */
export const ENERGY_MAX = 24;

/** The watering can holds this many waterings before it must be refilled at the pond. */
export const CAN_MAX = 12;

/** Moisture a plot needs to grow at all, and what one watering adds. */
export const MOISTURE_MIN = 15;
export const WATER_ADD = 45;

export const SEASONS = [
  { name: 'Spring', color: '#7ec850', sky: '#bfe8a8', soil: '#7a5230' },
  { name: 'Summer', color: '#f2b234', sky: '#ffe9a8', soil: '#8a5a30' },
  { name: 'Autumn', color: '#e07840', sky: '#f6c89a', soil: '#6e4526' },
];

/**
 * The six crops. days: days of watered growth to maturity. cost: coins per seed.
 * sell: coins per harvested crop. seasons: indexes into SEASONS where the crop
 * grows at full speed; outside them it grows at half speed and can wilt.
 * yield: crops harvested per mature plot (pumpkins are big: one per plot).
 */
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', days: 2, cost: 4, sell: 6, yield: 1, seasons: [0, 1], sprout: '#8fd14f', leaf: '#3f9e4d', fruit: '#ffd93b', shape: 'flower' },
  { id: 'starcarrot', name: 'Star Carrot', days: 3, cost: 6, sell: 10, yield: 1, seasons: [0, 1, 2], sprout: '#7cc24a', leaf: '#2f7d32', fruit: '#ff8c42', shape: 'root' },
  { id: 'frostlettuce', name: 'Frost Lettuce', days: 3, cost: 5, sell: 9, yield: 1, seasons: [0, 2], sprout: '#a8dba8', leaf: '#5aa469', fruit: '#c8f0c8', shape: 'leafy' },
  { id: 'moonberry', name: 'Moonberry', days: 4, cost: 8, sell: 15, yield: 1, seasons: [1, 2], sprout: '#9b7ede', leaf: '#5b4b8a', fruit: '#b388ff', shape: 'berry' },
  { id: 'honeycorn', name: 'Honeycorn', days: 5, cost: 10, sell: 22, yield: 1, seasons: [1], sprout: '#8fce5a', leaf: '#3e8e41', fruit: '#ffe066', shape: 'stalk' },
  { id: 'emberpumpkin', name: 'Ember Pumpkin', days: 6, cost: 12, sell: 30, yield: 1, seasons: [1, 2], sprout: '#7ab648', leaf: '#2e7d32', fruit: '#ff6d2d', shape: 'pumpkin' },
];

/** Weather for a day: how much moisture every plot loses (rain adds instead). */
export const WEATHER = [
  { id: 'sunny', name: 'Sunny', dry: 25, icon: '☀' },
  { id: 'cloudy', name: 'Cloudy', dry: 12, icon: '☁' },
  { id: 'rain', name: 'Rain', dry: -50, icon: '☂' },
];

export const PALETTE = {
  sky: '#aee3f5',
  grass: '#69b455',
  grassDark: '#57a047',
  path: '#d9c49a',
  soil: '#6b4423',
  soilWet: '#4e2f16',
  soilDry: '#8a6238',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  text: '#3a2a18',
  muted: '#7a6a55',
  coin: '#f2c94c',
  water: '#4fc3f7',
  heart: '#e5534b',
  pond: '#5fb8e6',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mallowmere-garden.best';

/** Tools the player can hold, in palette order. Keys 1-6 pick seeds (plant);
 * 7/8/9/0 (or Q/E/H/F) pick the other tools. */
export const TOOLS = [
  { id: 'plant', name: 'Plant', key: '1–6' },
  { id: 'can', name: 'Watering Can', key: '7/Q' },
  { id: 'harvest', name: 'Harvest', key: '8/E' },
  { id: 'hoe', name: 'Hoe', key: '9/H' },
  { id: 'fertilizer', name: 'Fertilizer', key: '0/F' },
];
