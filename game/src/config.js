// Sunnypatch — the numbers behind the garden: crops, tools, seasons, the day
// and the goal. One file, one job: every tunable lives here so world.js only
// reads it and render.js only draws it.
export const FIELD = { width: 1280, height: 800 };
export const STEP = 1 / 60;

/** A day lasts this long in real seconds while the garden is being played. */
export const DAY_SECONDS = 60;
/** Twelve days make the season: four days each of spring, summer and autumn. */
export const DAYS_PER_SEASON = 4;
export const TOTAL_DAYS = 12;
/** Coins banked by the end of day 12 win the season. */
export const GOAL_COINS = 500;
export const START_COINS = 24;

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#8fce6e', sky: ['#bfe8ff', '#dff5c8'], soil: '#7a5230' },
  { id: 'summer', name: 'Summer', color: '#f2c14e', sky: ['#8fd4ff', '#ffe9a8'], soil: '#8a5a33' },
  { id: 'autumn', name: 'Autumn', color: '#e07b39', sky: ['#ffd9a0', '#f7c489'], soil: '#7d4f2c' },
  { id: 'winter', name: 'Winter', color: '#9fc4e8', sky: ['#dfeefc', '#f2f7fb'], soil: '#6b4a30' },
];

/**
 * Six crops on six different schedules: the fast cheap ones pay the rent, the
 * slow ones pay the goal. `season` is the crop's favourite: planted in it, it
 * grows a third faster and sells for two coins more.
 */
export const CROPS = {
  radish:    { name: 'Radish',    seed: 3,  sell: 8,  days: 2, season: 0, leaf: '#3f9e4d', fruit: '#e14b5a', key: '2' },
  lettuce:   { name: 'Lettuce',   seed: 4,  sell: 10, days: 2, season: 0, leaf: '#7cc24a', fruit: '#a8d94e', key: '3' },
  carrot:    { name: 'Carrot',    seed: 5,  sell: 14, days: 3, season: 1, leaf: '#4da34a', fruit: '#ef7d2e', key: '4' },
  tomato:    { name: 'Tomato',    seed: 6,  sell: 18, days: 3, season: 1, leaf: '#3e8f3e', fruit: '#e0342b', key: '5' },
  sunflower: { name: 'Sunflower', seed: 6,  sell: 16, days: 3, season: 2, leaf: '#5a9e46', fruit: '#f7c531', key: '6' },
  pumpkin:   { name: 'Pumpkin',   seed: 10, sell: 30, days: 4, season: 2, leaf: '#4c8a3f', fruit: '#ef8f2a', key: '7' },
};
export const CROP_ORDER = ['radish', 'lettuce', 'carrot', 'tomato', 'sunflower', 'pumpkin'];

/** Tools the mouse and keyboard select. Seeds are tools too: one per crop. */
export const TOOLS = {
  hoe: 'hoe',
  can: 'can',
  fertilizer: 'fertilizer',
  spray: 'spray',
};
export const FERTILIZER_PRICE = 3;
export const SPRAY_PRICE = 4;
/** A withered plant, or one eaten by aphids past saving, leaves this behind. */
export const COMPOST_VALUE = 1;

/** The garden starts with this many beds; the shop sells a second row. */
export const START_PLOTS = 12;
export const EXTRA_PLOTS = 4;
export const UPGRADE_EXTRA_BEDS = { id: 'beds', name: 'Extra beds', cost: 60, desc: '+4 plots' };
export const UPGRADE_BIG_CAN = { id: 'can', name: 'Big can', cost: 40, desc: 'can holds 10' };
export const UPGRADE_SPRINKLER = { id: 'sprinkler', name: 'Sprinkler', cost: 80, desc: 'waters all beds each dawn' };
export const UPGRADE_SCARECROW = { id: 'scarecrow', name: 'Scarecrow', cost: 50, desc: 'aphids stay away' };
export const UPGRADES = [UPGRADE_EXTRA_BEDS, UPGRADE_BIG_CAN, UPGRADE_SPRINKLER, UPGRADE_SCARECROW];

export const CAN_CAPACITY = 6;
export const BIG_CAN_CAPACITY = 10;
/** Moisture 0..2 on a plot; a crop only grows while it is above zero. */
export const MAX_MOISTURE = 2;
/** A ready crop left unpicked this many dawns withers. */
export const READY_DAYS_BEFORE_WITHER = 2;
/** Aphids arrive this often, on average, in seconds of play. */
export const PEST_EVERY_SECONDS = 26;
/** An aphid plot loses this much growth a day and yields half if harvested. */
export const PEST_YIELD = 0.5;

export const BEST_KEY = 'sunnypatch-best-coins';
