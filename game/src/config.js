// STARFALL SALVAGE — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The salvage ship "晨星号" (Morning Star). */
export const SHIP = {
  radius: 13,
  accel: 320,
  maxSpeed: 340,
  damping: 0.55,
  thrustFuel: 2.0,
  invulnerable: 1.2,
};

export const START = { fuel: 100, hull: 100, ore: 0, credits: 20 };

/** Ten planets to find, each with its own colour, size and ore. Names are original. */
export const PLANET_DEFS = [
  { name: '锈月', blurb: '锈红色的荒漠，铁矿在风沙下闪光', color: '#c96f4a', radius: 46, ore: 90, ring: false },
  { name: '玻璃海', blurb: '整片海洋冻成了玻璃，折射着星光', color: '#7fd4e6', radius: 40, ore: 70, ring: false },
  { name: '熔炉', blurb: '火山不断喷出灼热的金属蒸汽', color: '#e8542f', radius: 52, ore: 120, ring: false },
  { name: '静默岩', blurb: '一块沉默的巨岩，表面布满古老撞击坑', color: '#9aa3ad', radius: 34, ore: 50, ring: false },
  { name: '琥珀', blurb: '金黄色的气态巨行星，云层下藏着晶体', color: '#e8b64c', radius: 56, ore: 100, ring: true },
  { name: '霜尘', blurb: '冰晶尘埃笼罩的寒冷世界', color: '#cfe8f5', radius: 30, ore: 60, ring: false },
  { name: '绯红礁', blurb: '红色珊瑚状的矿物礁，危险又值钱', color: '#d64570', radius: 38, ore: 110, ring: false },
  { name: '幽蓝', blurb: '深蓝色的海洋行星，洋流里漂着发光藻', color: '#3f7fd9', radius: 44, ore: 80, ring: false },
  { name: '铁砧', blurb: '金属核心裸露在外，像一把铁砧', color: '#8a7f8d', radius: 28, ore: 130, ring: false },
  { name: '织女星尘', blurb: '环绕着明亮星尘环的年轻行星', color: '#a78bfa', radius: 42, ore: 75, ring: true },
];

/** Two stations where ore is sold and the ship is supplied. */
export const STATION_DEFS = [
  { name: '晨星港', color: '#ffd166' },
  { name: '灯塔站', color: '#8ecae6' },
];

export const STATION_RADIUS = 30;
export const DOCK_RANGE = 150;
export const SCAN_RANGE = 120;
export const MINE_RANGE = 110;

export const ECONOMY = {
  orePrice: 3,
  mineRate: 7,
  mineFuel: 1.6,
  fuelPack: 25,
  fuelPrice: 10,
  repairPack: 12,
  repairPrice: 5,
  scanScore: 50,
  winBonus: 500,
  cargoCredits: 15,
  cargoOre: 8,
};

export const ASTEROIDS = { count: 16, minRadius: 10, maxRadius: 26, minSpeed: 8, maxSpeed: 26, hitDamage: 8 };

export const EVENTS = { firstIn: 20, gapMin: 22, gapMax: 34, stormSeconds: 8 };

export const PALETTE = {
  backdrop: '#05070f',
  skyTop: '#0a1030',
  skyBottom: '#04050c',
  star: '#ffffff',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelBorder: '#2c3a5e',
  text: '#eef1f5',
  muted: '#9aa7c2',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee787',
  ore: '#e8b64c',
  credit: '#ffd166',
  danger: '#e5534b',
  beam: '#8affd1',
  logTitle: '#8ecae6',
};

export const FONT = '"Noto Sans CJK SC", "Noto Serif CJK SC", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-salvage.best';
