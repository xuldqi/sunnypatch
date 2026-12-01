// Sunnypatch — every tuning constant lives here, so the rules can be
// read in one place and the rest of the game just follows them.
export const FIELD = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 60;
export const DAYS_PER_SEASON = 4;
export const TOTAL_DAYS = 12;
export const GOAL_COINS = 500;
export const START_COINS = 24;

export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#8fce6e', sky: ['#bfe8ff', '#dff5c8'], soil: '#7a5230' },
  { id: 'summer', name: 'Summer', color: '#f2c14e', sky: ['#8fd4ff', '#ffe9a8'], soil: '#8a5a33' },
  { id: 'autumn', name: 'Autumn', color: '#e07b39', sky: ['#ffd9a0', '#f7c489'], soil: '#7d4f2c' },
  { id: 'winter', name: 'Winter', color: '#9fc4e8', sky: ['#dfeefc', '#f2f7fb'], soil: '#6b4a30' },
];

export const CROPS = [
  { id: 'radish', name: 'Radish', seed: 3, sell: 8, days: 2, season: 0, leaf: '#3f9e4d', fruit: '#e14b5a', key: '2' },
  { id: 'lettuce', name: 'Lettuce', seed: 4, sell: 10, days: 2, season: 0, leaf: '#7cc24a', fruit: '#a8d94e', key: '3' },
  { id: 'carrot', name: 'Carrot', seed: 5, sell: 14, days: 3, season: 1, leaf: '#4da34a', fruit: '#ef7d2e', key: '4' },
  { id: 'tomato', name: 'Tomato', seed: 6, sell: 18, days: 3, season: 1, leaf: '#3e8f3e', fruit: '#e0342b', key: '5' },
  { id: 'sunflower', name: 'Sunflower', seed: 6, sell: 16, days: 3, season: 2, leaf: '#5a9e46', fruit: '#f7c531', key: '6' },
  { id: 'pumpkin', name: 'Pumpkin', seed: 10, sell: 30, days: 4, season: 2, leaf: '#4c8a3f', fruit: '#ef8f2a', key: '7' },
];
export const CROP_ORDER = CROPS.map((c) => c.id);
export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

export const TOOLS = ['hoe', 'can', 'fertilizer', 'spray'];
export const FERTILIZER_PRICE = 3;
export const SPRAY_PRICE = 4;
export const COMPOST_VALUE = 1;
export const START_PLOTS = 12;
export const EXTRA_PLOTS = 4;
export const UPGRADES = [
  { id: 'beds', name: 'Extra beds', price: 60, desc: '+4 plots' },
  { id: 'can', name: 'Big can', price: 40, desc: 'can holds 10' },
  { id: 'sprinkler', name: 'Sprinkler', price: 80, desc: 'waters all beds each dawn' },
  { id: 'scarecrow', name: 'Scarecrow', price: 50, desc: 'aphids stay away' },
];
export const CAN_CAPACITY = 6;
export const BIG_CAN_CAPACITY = 10;
export const MAX_MOISTURE = 2;
export const READY_DAYS_BEFORE_WITHER = 2;
export const PEST_EVERY_SECONDS = 26;
export const PEST_YIELD = 0.5;
export const BEST_KEY = 'sunnypatch-best-coins';
