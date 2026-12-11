// Every tuning number, colour and tile glyph in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The map is 62 columns by 40 rows of 16px cells; the right-hand
// panel (18 columns) carries the seed, the region, the quest, the clue and the gear.

export const CELL = 16;
export const MAP_W = 62;
export const MAP_H = 40;
export const PANEL_X = MAP_W;
export const VIEW_W = 80;
export const VIEW_H = 45;
export const FIELD = { width: VIEW_W * CELL, height: VIEW_H * CELL };

export const PLAYER = { hp: 20, attack: 3, axeBonus: 2 };

// Tiles. '#' rock, '.' trail, 'T' pine, '"' grass, '~' spring water, '^' cracked
// floor (a rockfall trap), '=' chasm, '*' ice, 'O' boulder, '+' door/pass.
export const TILE = {
  ROCK: '#',
  FLOOR: '.',
  PINE: 'T',
  GRASS: '"',
  WATER: '~',
  CRACKED: '^',
  CHASM: '=',
  ICE: '*',
  BOULDER: 'O',
  DOOR: '+',
};

export const QUESTS = [
  { id: 'relic', name: 'Recover the Sun Relic', target: 'the Summit Shrine', targetRegion: 8, verb: 'Take the relic' },
  { id: 'curse', name: 'Break the Frozen Curse', target: 'the Frozen Spring', targetRegion: 4, verb: 'Break the curse' },
  { id: 'beast', name: 'Drive out the Beast', target: 'the Beast Den', targetRegion: 7, verb: 'Slay the beast' },
];

export const REGION_NAMES = [
  'Trailhead Meadow', 'Pinewood', 'Scree Slope',
  'Dark Cave', 'Ice Field', 'Chasm Bridge',
  'Old Shrine', 'Beast Den', 'The Summit',
];

export const REGION_TERRAIN = ['"', 'T', '.', '#', '*', '=', '.', '#', '.'];

export const ENEMY = {
  wolf: { glyph: 'w', name: 'mountain wolf', hp: 4, dmg: 2, color: '#c9a227' },
  bat: { glyph: 'b', name: 'cave bat', hp: 2, dmg: 1, color: '#b388eb' },
  troll: { glyph: 'T', name: 'rock troll', hp: 10, dmg: 4, color: '#8d9db6', slow: true },
  beast: { glyph: 'B', name: 'the Beast of the Pass', hp: 10, dmg: 3, color: '#e5534b' },
};

export const GEAR = {
  torch: { glyph: 'i', name: 'Torch', note: 'lights the Dark Cave; pits are seen' },
  rope: { glyph: 'r', name: 'Rope', note: 'crosses the chasm' },
  crampons: { glyph: 'c', name: 'Crampons', note: 'no sliding on the ice field' },
  axe: { glyph: 'a', name: 'Iron Axe', note: '+2 attack' },
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#161b22',
  panelLine: '#2d333b',
  text: '#e6edf3',
  muted: '#8b949e',
  bright: '#f0b429',
  player: '#ffd60a',
  hp: '#3fb950',
  hpLow: '#f85149',
  quest: '#79c0ff',
  clue: '#d2a8ff',
  danger: '#f85149',
  rock: '#6e7681',
  floor: '#3a4152',
  grass: '#3fb950',
  pine: '#2ea043',
  water: '#58a6ff',
  ice: '#a5d8ff',
  chasm: '#1f6feb',
  cracked: '#f0883e',
  boulder: '#9e9689',
  door: '#d29922',
  wolf: '#c9a227',
  bat: '#b388eb',
  troll: '#8d9db6',
  beast: '#e5534b',
  gear: '#ff7b72',
  storm: '#7d8590',
};

export const FONT = '16px "DejaVu Sans Mono", "Courier New", monospace';
export const FONT_BIG = 'bold 28px "DejaVu Sans Mono", "Courier New", monospace';

export const BEST_KEY = 'mountain-calls.best';
