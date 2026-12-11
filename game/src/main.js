// Boot and the one loop: input is read every keypress, and every keypress is one turn
// — the world advances only when the player acts, the way a roguelike should. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot, with window.__shotState naming the run's phase and outcome.

import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_INTERACT, ACTION_REST, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function describeShot(world) {
  const { state } = world;
  return {
    phase: state.phase,
    turns: state.turns,
    hp: state.player.hp,
    kills: state.player.kills,
    questDone: state.questDone,
    outcome: state.outcome,
  };
}

function runShot(name) {
  const world = createWorld(seed);
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__shotState = describeShot(world);
      document.title = JSON.stringify(window.__shotState);
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let world = createWorld(seed);
  let screen = SCREEN_TITLE;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = createWorld(seed);
    screen = SCREEN_PLAY;
    announce(`Playing. ${world.state.mountain.quest.name}. Find the signpost in the Scree Slope.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(`Run over. ${world.state.outcome}`);
  }

  function act() {
    const move = input.takeMove();
    if (move) {
      const events = world.step({ dx: move[0], dy: move[1] });
      if (events & EVENT_OVER) endGame();
      return;
    }
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_INTERACT && screen === SCREEN_PLAY) {
      const events = world.step({ interact: true });
      if (events & EVENT_OVER) endGame();
    } else if (actions & ACTION_REST && screen === SCREEN_PLAY) {
      const events = world.step({ rest: true });
      if (events & EVENT_OVER) endGame();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    act();
    renderer.draw(world, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space to begin the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
