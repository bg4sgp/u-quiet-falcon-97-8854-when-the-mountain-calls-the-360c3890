// The seeded mountain: nine connected regions in a 3x3 grid, carved out of solid rock,
// each with its own terrain, joined by doorways through the walls between them. One seed
// always builds the same mountain. The quest's target, the true clue and the gear are
// placed here; the world plays on top of it.

import { MAP_W, MAP_H, TILE, QUESTS, REGION_TERRAIN } from './config.js';

// Region rectangles: [x, y, width, height] for regions 0..8, row-major.
const REGIONS = [
  [1, 1, 19, 12], [22, 1, 19, 12], [43, 1, 18, 12],
  [1, 14, 19, 12], [22, 14, 19, 12], [43, 14, 18, 12],
  [1, 27, 19, 12], [22, 27, 19, 12], [43, 27, 18, 12],
];

function regionAt(x, y) {
  for (let i = 0; i < 9; i += 1) {
    const [rx, ry, rw, rh] = REGIONS[i];
    if (x >= rx && x < rx + rw && y >= ry && y < ry + rh) return i;
  }
  return -1;
}

function randomFloorSpot(rng, tiles, region, avoid) {
  const [rx, ry, rw, rh] = REGIONS[region];
  for (let tries = 0; tries < 200; tries += 1) {
    const x = rx + 1 + rng.int(0, rw - 3);
    const y = ry + 1 + rng.int(0, rh - 3);
    if (tiles[y][x] !== TILE.FLOOR && tiles[y][x] !== TILE.GRASS && tiles[y][x] !== TILE.ICE) continue;
    if (avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: rx + 1, y: ry + 1 };
}

/**
 * Build the mountain for `seed`. Returns the tiles, which region each cell belongs to,
 * the trailhead start, the signpost (the true clue), the gear caches, the quest tile,
 * and a spawn point inside every region for its creatures.
 */
export function generateMountain(seed, rng) {
  const quest = QUESTS[seed % QUESTS.length];
  const tiles = [];
  const regionOf = [];
  for (let y = 0; y < MAP_H; y += 1) {
    tiles.push(new Array(MAP_W).fill(TILE.ROCK));
    regionOf.push(new Array(MAP_W).fill(-1));
  }

  // Carve the nine regions, each floored in its own terrain.
  for (let i = 0; i < 9; i += 1) {
    const [rx, ry, rw, rh] = REGIONS[i];
    const terrain = REGION_TERRAIN[i];
    for (let y = ry; y < ry + rh; y += 1) {
      for (let x = rx; x < rx + rw; x += 1) {
        tiles[y][x] = terrain === '#' ? TILE.FLOOR : terrain;
        regionOf[y][x] = i;
      }
    }
  }

  // Scatter each region's features.
  for (let i = 0; i < 9; i += 1) {
    const [rx, ry, rw, rh] = REGIONS[i];
    if (i === 1) {
      // Pinewood: pines block the way, in clumps.
      for (let n = 0; n < 16; n += 1) {
        const x = rx + rng.int(1, rw - 2);
        const y = ry + rng.int(1, rh - 2);
        if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.PINE;
      }
    }
    if (i === 2) {
      // Scree slope: cracked floor (the rockfall trap) and boulders.
      for (let n = 0; n < 7; n += 1) {
        const x = rx + rng.int(1, rw - 2);
        const y = ry + rng.int(1, rh - 2);
        if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.CRACKED;
      }
      for (let n = 0; n < 4; n += 1) {
        const x = rx + rng.int(1, rw - 2);
        const y = ry + rng.int(1, rh - 2);
        if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.BOULDER;
      }
    }
    if (i === 3) {
      // Dark cave: hidden pits, invisible until a torch lights them.
      for (let n = 0; n < 5; n += 1) {
        const x = rx + rng.int(1, rw - 2);
        const y = ry + rng.int(1, rh - 2);
        if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = 'p';
      }
    }
    if (i === 4) {
      // Ice field: the whole floor is ice, with the frozen spring at its heart.
      for (let y = ry; y < ry + rh; y += 1) {
        for (let x = rx; x < rx + rw; x += 1) tiles[y][x] = TILE.ICE;
      }
      const cx = rx + Math.floor(rw / 2);
      const cy = ry + Math.floor(rh / 2);
      tiles[cy][cx] = TILE.WATER;
      tiles[cy - 1][cx] = TILE.WATER;
      tiles[cy + 1][cx] = TILE.WATER;
    }
    if (i === 5) {
      // Chasm bridge: a band of chasm cuts the region; only rope gets you across.
      for (let x = rx; x < rx + rw; x += 1) {
        tiles[ry + 5][x] = TILE.CHASM;
        tiles[ry + 6][x] = TILE.CHASM;
      }
      tiles[ry + 5][rx + Math.floor(rw / 2)] = TILE.DOOR;
      tiles[ry + 6][rx + Math.floor(rw / 2)] = TILE.DOOR;
    }
    if (i === 7) {
      // Beast den: cracked floor too, so the beast itself can be lured under a rockfall.
      for (let n = 0; n < 3; n += 1) {
        const x = rx + rng.int(1, rw - 2);
        const y = ry + rng.int(1, rh - 2);
        if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.CRACKED;
      }
    }
    if (i === 6) {
      // Old shrine: a standing stone at the centre.
      tiles[ry + 6][rx + 9] = 'S';
    }
    if (i === 8) {
      // The summit: the shrine where the relic waits.
      tiles[ry + 6][rx + 9] = 'S';
    }
  }

  // Doorways between neighbouring regions: one opening in each shared wall.
  const doorSpots = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const left = row * 3 + col;
      const right = left + 1;
      const [lx, , lw] = REGIONS[left];
      const wallX = lx + lw;
      const [rx, ry, , rh] = REGIONS[right];
      const y = ry + 2 + rng.int(0, rh - 5);
      // Two columns of wall stand between the regions: open both.
      tiles[y][wallX] = TILE.DOOR;
      tiles[y][wallX + 1] = TILE.DOOR;
      doorSpots.push({ x: wallX, y });
      doorSpots.push({ x: wallX + 1, y });
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const top = row * 3 + col;
      const bottom = top + 3;
      const [tx, ty, tw] = REGIONS[top];
      const wallY = ty + 12;
      const x = tx + 2 + rng.int(0, tw - 5);
      tiles[wallY][x] = TILE.DOOR;
      doorSpots.push({ x, y: wallY });
    }
  }

  const start = { x: REGIONS[0][0] + 2, y: REGIONS[0][1] + 6 };
  const taken = [start];

  // The signpost in the scree slope (region 2): the true clue, naming the quest's region.
  const signpost = randomFloorSpot(rng, tiles, 2, taken);
  taken.push(signpost);
  tiles[signpost.y][signpost.x] = '?';

  // Gear caches: torch in the pinewood, rope in the cave, crampons at the chasm, axe at the shrine.
  const gearSpots = [];
  for (const [kind, region] of [['torch', 1], ['rope', 3], ['crampons', 5], ['axe', 6]]) {
    const spot = randomFloorSpot(rng, tiles, region, taken);
    taken.push(spot);
    gearSpots.push({ ...spot, kind });
    tiles[spot.y][spot.x] = 'g';
  }

  // The quest's target tile.
  let questTile;
  if (quest.id === 'relic') {
    questTile = { x: REGIONS[8][0] + 9, y: REGIONS[8][1] + 5 };
    tiles[questTile.y][questTile.x] = 'R';
  } else if (quest.id === 'curse') {
    questTile = { x: REGIONS[4][0] + 9, y: REGIONS[4][1] + 6 };
  } else {
    questTile = { x: REGIONS[7][0] + 9, y: REGIONS[7][1] + 6 };
  }

  const spawns = [];
  for (let i = 0; i < 9; i += 1) spawns.push(randomFloorSpot(rng, tiles, i, taken));

  return {
    tiles, regionOf, quest, start, signpost, gearSpots, questTile, doorSpots, spawns,
    regionAt: (x, y) => regionAt(x, y),
  };
}
