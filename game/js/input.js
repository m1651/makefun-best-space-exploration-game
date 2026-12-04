// input.js — keyboard and mouse. Arrows or WASD steer and thrust, E scans,
// T targets the nearest uncharted world, M mutes, and the mouse clicks a
// world to target it or a button to act. All input is held state the game
// loop reads each frame, plus one-shot actions fired on keydown / click.

/** The held-key state the physics reads every frame. */
export function makeInput() {
  return {
    left: false,
    right: false,
    thrust: false,
    /** One-shot actions queued by keydown/click, consumed by the game loop. */
    queue: [],
  };
}

const KEY_ACTIONS = {
  KeyE: 'scan',
  KeyT: 'target',
  KeyM: 'mute',
  Enter: 'start',
  Space: 'start',
};

/** Wire keyboard listeners onto the window. */
export function bindKeyboard(input, canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    ensureAudioOnInput();
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        event.preventDefault();
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        event.preventDefault();
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.thrust = true;
        event.preventDefault();
        break;
      default: {
        const action = KEY_ACTIONS[event.code];
        if (action) {
          input.queue.push(action);
          event.preventDefault();
        }
      }
    }
  });
  window.addEventListener('keyup', (event) => {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.thrust = false;
        break;
      default:
        break;
    }
  });
  // Losing the window must never leave a key stuck down.
  window.addEventListener('blur', () => {
    input.left = false;
    input.right = false;
    input.thrust = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    ensureAudioOnInput();
    const rect = canvas.getBoundingClientRect();
    input.queue.push({
      type: 'click',
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  });
}

/**
 * The audio module is imported lazily here so input.js never touches the
 * audio graph itself; the first key or click wakes the sound.
 */
let audioWoken = false;
function ensureAudioOnInput() {
  if (audioWoken) return;
  audioWoken = true;
  import('./audio.js').then((audio) => audio.ensureAudio()).catch(() => {});
}

/** Take the queued one-shot actions out, leaving the queue empty. */
export function drainQueue(input) {
  const actions = input.queue;
  input.queue = [];
  return actions;
}
