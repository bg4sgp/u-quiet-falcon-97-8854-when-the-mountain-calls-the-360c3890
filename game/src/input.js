// Keyboard input: one keypress is one turn. Arrows, WASD and vi keys move; '.' rests;
// 'E' interacts; Space/Enter confirms; 'P' pauses. Actions are queued and taken one
// per turn, so a held key never skips the world's turn order.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;
export const ACTION_REST = 8;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function createInput(target) {
  const moves = [];
  let actions = 0;

  function onKey(event) {
    const move = MOVES[event.key];
    if (move) {
      moves.push(move);
      event.preventDefault();
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.key === 'p' || event.key === 'P') {
      actions |= ACTION_PAUSE;
    } else if (event.key === 'e' || event.key === 'E') {
      actions |= ACTION_INTERACT;
    } else if (event.key === '.') {
      actions |= ACTION_REST;
    }
  }

  target.addEventListener('keydown', onKey);
  // A click on the canvas is a confirm, for mouse players.
  target.addEventListener('mousedown', () => { actions |= ACTION_CONFIRM; });

  return {
    takeMove() {
      return moves.shift() ?? null;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
