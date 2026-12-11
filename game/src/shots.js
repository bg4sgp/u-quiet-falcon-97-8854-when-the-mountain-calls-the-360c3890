// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the real
// rules forward from a fresh world, steered by an autopilot that walks the mountain
// with the same turns a player gets — so every frame is what a real run looks like,
// and the same seed always gives the same frame.

import { MAP_W, MAP_H, TILE, ENEMY } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function passable(world, x, y) {
  const { state } = world;
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  const t = world.tileAt(x, y);
  if (t === TILE.ROCK || t === TILE.PINE || t === TILE.BOULDER || t === 'S') return false;
  if (t === TILE.CHASM) return state.player.gear.has('rope');
  return true;
}

/**
 * Where a step in (dx, dy) from (x, y) actually leaves you: ice without crampons
 * slides you one tile further in the same direction, so the resting place — not the
 * tile you aimed at — is what the pathfinder must count. A step that would slide
 * into a wall stops on the ice instead.
 */
function restingPlace(world, x, y, dx, dy) {
  const nx = x + dx;
  const ny = y + dy;
  if (!passable(world, nx, ny)) return null;
  const { state } = world;
  if (world.tileAt(nx, ny) === TILE.ICE && !state.player.gear.has('crampons')) {
    const sx = nx + dx;
    const sy = ny + dy;
    if (passable(world, sx, sy)) return [sx, sy];
  }
  return [nx, ny];
}

/** Shortest path (BFS) from the player to (tx, ty), counting slides; null when unreachable. */
function findPath(world, tx, ty) {
  const { state } = world;
  const start = `${state.player.x},${state.player.y}`;
  const prev = new Map([[start, null]]);
  const queue = [[state.player.x, state.player.y]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      const path = [];
      let cur = `${x},${y}`;
      while (prev.get(cur) !== null) {
        const [px, py] = cur.split(',').map(Number);
        path.unshift([px, py]);
        cur = prev.get(cur);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const rest = restingPlace(world, x, y, dx, dy);
      if (rest === null) continue;
      const k = `${rest[0]},${rest[1]}`;
      if (prev.has(k)) continue;
      prev.set(k, `${x},${y}`);
      queue.push(rest);
    }
  }
  return null;
}

function nearestEnemy(world, range) {
  const { state } = world;
  let best = null;
  let bestDist = Infinity;
  for (const e of state.enemies) {
    const d = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (d <= range && d < bestDist) { best = e; bestDist = d; }
  }
  return best;
}

/** The autopilot's next action: fight what's adjacent, rest when hurt and safe, else walk the mountain's errands in order. */
function autopilot(world) {
  const { state } = world;
  const foe = nearestEnemy(world, 1);
  if (foe && state.player.hp > 4) {
    return { dx: foe.x - state.player.x, dy: foe.y - state.player.y };
  }
  if (state.player.hp <= 6 && !nearestEnemy(world, 2)) return { rest: true };

  const goals = [];
  if (!state.questDone) {
    for (const gear of state.mountain.gearSpots) {
      if (!state.player.gear.has(gear.kind)) goals.push([gear.x, gear.y]);
    }
    if (!state.clueFound) goals.push([state.mountain.signpost.x, state.mountain.signpost.y]);
    const q = state.mountain.questTile;
    if (state.mountain.quest.id === 'curse') {
      goals.push([q.x + 1, q.y], [q.x - 1, q.y], [q.x, q.y + 1], [q.x, q.y - 1]);
    } else if (state.mountain.quest.id === 'beast') {
      // Never walk up to the Beast bare-handed: the axe comes first.
      if (state.player.gear.has('axe')) goals.push([q.x, q.y]);
    } else {
      goals.push([q.x, q.y]);
    }
  } else {
    goals.push([state.mountain.start.x, state.mountain.start.y]);
  }

  let bestPath = null;
  for (const [gx, gy] of goals) {
    const path = findPath(world, gx, gy);
    if (path && (bestPath === null || path.length < bestPath.length)) bestPath = path;
  }
  if (bestPath && bestPath.length > 0) {
    // The next resting place may be two tiles off (a slide): take one step toward it.
    const [nx, ny] = bestPath[0];
    return { dx: Math.sign(nx - state.player.x), dy: Math.sign(ny - state.player.y) };
  }
  // Curse quest: standing beside the spring, break it.
  if (state.mountain.quest.id === 'curse' && !state.questDone) {
    const q = state.mountain.questTile;
    if (Math.abs(state.player.x - q.x) + Math.abs(state.player.y - q.y) <= 1) return { interact: true };
  }
  return { rest: true };
}

function playUntil(world, done, limit) {
  for (let i = 0; i < limit; i += 1) {
    if (done(world)) return true;
    world.step(autopilot(world));
    if (world.state.phase === 'dead' || world.state.phase === 'won') return true;
  }
  return done(world);
}

/**
 * Set `world` to the named scene (start, play, return or end) and return the screen
 * to draw over it. Every scene is a real run played forward by the autopilot.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Play until an ordinary encounter is under way: a creature within two steps,
    // somewhere the light reaches — never a blind frame from the torchless cave.
    playUntil(world, (w) => {
      if (nearestEnemy(w, 2) === null) return false;
      const region = w.currentRegion();
      return !(region === 3 && !w.state.player.gear.has('torch'));
    }, 200);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    // Play until the quest is done and the changed pass has had a few turns to bite.
    playUntil(world, (w) => w.state.phase === 'return', 400);
    for (let i = 0; i < 6; i += 1) world.step(autopilot(world));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    playUntil(world, (w) => w.state.phase === 'won' || w.state.phase === 'dead', 900);
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_TITLE };
}
