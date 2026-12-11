// The turn: the player acts (move, attack by bumping, rest, or interact), then every
// creature takes its turn, then primed cracked floor collapses. Gear gates danger: the
// chasm needs rope, the ice field slides you without crampons, the cave hides pits
// without a torch. Finish the quest and the mountain stirs — the pass changes behind
// you, and you must walk back to the trailhead through it.

import { MAP_W, MAP_H, TILE, ENEMY, REGION_NAMES, GEAR } from './config.js';
import { createRandom } from './random.js';
import { generateMountain } from './mapgen.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_PICKUP = 8;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function key(x, y) {
  return `${x},${y}`;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const mountain = generateMountain(seed, rng);
  const { tiles } = mountain;

  const state = {
    seed,
    mountain,
    player: { x: mountain.start.x, y: mountain.start.y, hp: 20, maxHp: 20, gear: new Set(), kills: 0 },
    enemies: [],
    phase: 'quest', // quest | return | won | dead
    questDone: false,
    clueFound: false,
    storm: false,
    turns: 0,
    visited: new Set([0]),
    log: [`Seed ${seed}. ${mountain.quest.name} — ${mountain.quest.target}.`],
    outcome: '',
    primed: new Map(), // "x,y" -> turns left before the rockfall
  };

  function say(message) {
    state.log.push(message);
    if (state.log.length > 5) state.log.shift();
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return TILE.ROCK;
    return tiles[y][x];
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y) ?? null;
  }

  function walkableFor(x, y, isPlayer) {
    const t = tileAt(x, y);
    if (t === TILE.ROCK || t === TILE.PINE || t === TILE.BOULDER || t === 'S') return false;
    if (t === TILE.CHASM) return isPlayer ? state.player.gear.has('rope') : false;
    return true;
  }

  function spawnEnemy(kind, region) {
    const spot = mountain.spawns[region];
    const dx = rng.int(-2, 2);
    const dy = rng.int(-2, 2);
    const x = spot.x + dx;
    const y = spot.y + dy;
    if (!walkableFor(x, y, false) || enemyAt(x, y) || (x === state.player.x && y === state.player.y)) return;
    const base = ENEMY[kind];
    state.enemies.push({ x, y, kind, hp: base.hp, maxHp: base.hp, slowTick: false });
  }

  // The pass's creatures, by region.
  spawnEnemy('wolf', 1); spawnEnemy('wolf', 1);
  spawnEnemy('wolf', 2); spawnEnemy('bat', 2); spawnEnemy('bat', 2);
  spawnEnemy('bat', 3); spawnEnemy('bat', 3); spawnEnemy('bat', 3);
  spawnEnemy('troll', 4);
  spawnEnemy('wolf', 5);
  spawnEnemy('troll', 6);
  if (mountain.quest.id === 'beast') {
    const den = mountain.questTile;
    state.enemies.push({ x: den.x, y: den.y, kind: 'beast', hp: ENEMY.beast.hp, maxHp: ENEMY.beast.hp, slowTick: false });
  } else {
    spawnEnemy('wolf', 7); spawnEnemy('wolf', 7);
  }
  spawnEnemy('troll', 8);

  function damagePlayer(amount, source) {
    state.player.hp -= amount;
    say(`${source} hits you for ${amount}. (${state.player.hp} HP left)`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.phase = 'dead';
      state.outcome = `You died in region ${currentRegion() + 1}, ${REGION_NAMES[currentRegion()]} — ${state.turns} turns, ${state.player.kills} creatures slain, quest ${state.questDone ? 'done but the return never came' : 'unfinished'}.`;
      say('You have died. The mountain keeps its silence.');
    }
  }

  function currentRegion() {
    return mountain.regionAt(state.player.x, state.player.y);
  }

  function stepOn(x, y) {
    const t = tileAt(x, y);
    if (t === TILE.CRACKED && !state.primed.has(key(x, y))) {
      state.primed.set(key(x, y), 1);
      say('The cracked floor groans underfoot — it will give way!');
    }
    if (t === 'p') {
      if (!state.player.gear.has('torch')) {
        tiles[y][x] = TILE.FLOOR;
        say('You fall into a hidden pit! (-3 HP)');
        damagePlayer(3, 'The pit');
      } else {
        say('A pit gapes here — your torch showed it in time.');
        tiles[y][x] = TILE.FLOOR;
      }
    }
    if (t === 'g') {
      const spot = mountain.gearSpots.find((g) => g.x === x && g.y === y);
      if (spot && !state.player.gear.has(spot.kind)) {
        state.player.gear.add(spot.kind);
        tiles[y][x] = TILE.FLOOR;
        say(`You take the ${GEAR[spot.kind].name}. ${GEAR[spot.kind].note}.`);
      }
    }
    if (t === '?') {
      if (!state.clueFound) {
        state.clueFound = true;
        tiles[y][x] = TILE.FLOOR;
        say(`Signpost: "${mountain.quest.name} — ${mountain.quest.target} lies in ${REGION_NAMES[mountain.quest.targetRegion]}, region ${mountain.quest.targetRegion + 1}."`);
      }
    }
    if (t === 'R' && mountain.quest.id === 'relic') {
      tiles[y][x] = TILE.FLOOR;
      completeQuest('You lift the Sun Relic from the shrine. It is warm as a held coal.');
    }
  }

  function completeQuest(message) {
    state.questDone = true;
    say(message);
    say('THE MOUNTAIN STIRS — the pass has changed behind you!');
    state.phase = 'return';
    state.storm = true;
    // Rockfall seals two of the doorways: the way back is never the way in.
    const doors = [...mountain.doorSpots];
    for (let n = 0; n < 2 && doors.length > 0; n += 1) {
      const door = doors.splice(rng.int(0, doors.length - 1), 1)[0];
      if (door.x === state.player.x && door.y === state.player.y) continue;
      tiles[door.y][door.x] = TILE.ROCK;
    }
    // The storm wakes more wolves near the trail.
    spawnEnemy('wolf', 0); spawnEnemy('wolf', 2); spawnEnemy('bat', 5);
  }

  function interact() {
    const { x, y } = state.player;
    if (mountain.quest.id === 'curse') {
      const q = mountain.questTile;
      if (Math.abs(x - q.x) + Math.abs(y - q.y) <= 1) {
        completeQuest('You break the ice over the Frozen Spring. The curse lifts like a held breath.');
        return EVENT_QUEST;
      }
      say('Nothing here answers. The spring lies further on.');
      return 0;
    }
    say('Nothing to do here.');
    return 0;
  }

  function attack(enemy) {
    const bonus = state.player.gear.has('axe') ? 2 : 0;
    const dmg = 3 + bonus;
    enemy.hp -= dmg;
    say(`You strike the ${ENEMY[enemy.kind].name} for ${dmg}.`);
    if (enemy.hp <= 0) {
      state.enemies.splice(state.enemies.indexOf(enemy), 1);
      state.player.kills += 1;
      say(`The ${ENEMY[enemy.kind].name} falls.`);
      if (enemy.kind === 'beast') completeQuest('The Beast of the Pass falls. The mountain is quiet again.');
    }
    return 0;
  }

  function movePlayer(dx, dy) {
    const p = state.player;
    let nx = p.x + dx;
    let ny = p.y + dy;
    const foe = enemyAt(nx, ny);
    if (foe) return attack(foe);
    if (!walkableFor(nx, ny, true)) {
      if (tileAt(nx, ny) === TILE.CHASM) say('The chasm yawns below. You need rope to cross.');
      return 0;
    }
    p.x = nx;
    p.y = ny;
    // Ice without crampons: you slide on one more tile.
    if (tileAt(nx, ny) === TILE.ICE && !p.gear.has('crampons')) {
      const sx = nx + dx;
      const sy = ny + dy;
      if (walkableFor(sx, sy, true) && !enemyAt(sx, sy)) {
        p.x = sx;
        p.y = sy;
        say('You slide across the ice!');
      }
    }
    const region = currentRegion();
    if (region >= 0) state.visited.add(region);
    stepOn(p.x, p.y);
    if (state.phase === 'return' && p.x === mountain.start.x && p.y === mountain.start.y) {
      state.phase = 'won';
      state.outcome = `You made it back to the trailhead — ${mountain.quest.name} complete, ${state.turns} turns, ${state.player.kills} creatures slain, ${state.visited.size} of 9 regions crossed.`;
      say('You are home. The mountain lets you go.');
      return EVENT_OVER;
    }
    return 0;
  }

  function enemiesAct() {
    let events = 0;
    for (const enemy of [...state.enemies]) {
      if (state.phase === 'dead' || state.phase === 'won') break;
      const base = ENEMY[enemy.kind];
      if (base.slow) {
        enemy.slowTick = !enemy.slowTick;
        if (!enemy.slowTick) continue;
      }
      const p = state.player;
      const dist = Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y);
      if (dist === 1) {
        damagePlayer(base.dmg, `The ${base.name}`);
        events |= EVENT_HIT;
        continue;
      }
      // Step toward the player; bats wander, the rest take the shorter axis first.
      let options = DIRS.map(([dx, dy]) => ({ dx, dy, d: Math.abs(enemy.x + dx - p.x) + Math.abs(enemy.y + dy - p.y) }));
      if (enemy.kind === 'bat') options = options.filter(() => rng.chance(0.7));
      options.sort((a, b) => a.d - b.d);
      for (const opt of options) {
        const nx = enemy.x + opt.dx;
        const ny = enemy.y + opt.dy;
        if (!walkableFor(nx, ny, false) || enemyAt(nx, ny)) continue;
        if (nx === p.x && ny === p.y) continue;
        enemy.x = nx;
        enemy.y = ny;
        if (tileAt(nx, ny) === TILE.CRACKED && !state.primed.has(key(nx, ny))) {
          state.primed.set(key(nx, ny), 1);
        }
        break;
      }
    }
    return events;
  }

  function collapseTraps() {
    for (const [k, left] of [...state.primed.entries()]) {
      if (left > 0) {
        state.primed.set(k, left - 1);
        continue;
      }
      state.primed.delete(k);
      const [x, y] = k.split(',').map(Number);
      tiles[y][x] = TILE.FLOOR;
      const foe = enemyAt(x, y);
      if (foe) {
        foe.hp -= 6;
        say(`Rockfall crushes the ${ENEMY[foe.kind].name}! (-6)`);
        if (foe.hp <= 0) {
          state.enemies.splice(state.enemies.indexOf(foe), 1);
          state.player.kills += 1;
          if (foe.kind === 'beast') completeQuest('The Beast of the Pass falls beneath the rockfall.');
        }
      } else if (state.player.x === x && state.player.y === y) {
        say('The floor gives way beneath you!');
        damagePlayer(6, 'The rockfall');
      } else {
        say('A rockfall thunders somewhere in the pass.');
      }
    }
  }

  /** One turn. `action` is {dx, dy}, {rest:true} or {interact:true}. */
  function step(action) {
    if (state.phase === 'dead' || state.phase === 'won') return EVENT_OVER;
    state.turns += 1;
    let events = 0;
    if (action.interact) events |= interact();
    else if (action.rest) {
      if (state.player.hp < state.player.maxHp) {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
        say('You catch your breath. (+1 HP)');
      }
    } else {
      events |= movePlayer(action.dx ?? 0, action.dy ?? 0);
    }
    if (state.phase !== 'dead' && state.phase !== 'won') {
      events |= enemiesAct();
      collapseTraps();
    }
    if (state.phase === 'dead' || state.phase === 'won') events |= EVENT_OVER;
    return events;
  }

  return { state, step, tileAt, currentRegion };
}
