// Keyboard + mouse state. The game reads this, never the raw events, so
// the simulation can be driven by a scripted driver too (screenshots).
// Keys: WASD / arrows move, X pass, Space hold to charge a shot,
// Shift sprint, R restart, Enter start. Mouse click shoots at the cursor.
export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    pass: false, // edge-triggered: true only on the frame X goes down
    shootHeld: false,
    shootReleased: false, // edge-triggered: true on the frame Space goes up
    sprint: false,
    restart: false, // edge-triggered
    start: false, // edge-triggered (Enter or click)
    mouseX: 0,
    mouseY: 0,
    mouseShoot: false, // edge-triggered: click shoots toward the cursor
    _spaceWasDown: false,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function attachInput(input, canvas) {
  function onKeyDown(event) {
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      if (!input._spaceWasDown) input._spaceWasDown = true;
      input.shootHeld = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyX' && !event.repeat) input.pass = true;
    if (event.code === 'KeyR' && !event.repeat) input.restart = true;
    if (event.code === 'Enter' && !event.repeat) input.start = true;
  }

  function onKeyUp(event) {
    const field = KEYMAP[event.code];
    if (field) {
      input[field] = false;
      return;
    }
    if (event.code === 'Space') {
      input.shootHeld = false;
      if (input._spaceWasDown) {
        input.shootReleased = true;
        input._spaceWasDown = false;
      }
    }
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseShoot = true;
    input.start = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
}

/** Clear the edge-triggered flags at the end of each frame. */
export function endFrameInput(input) {
  input.pass = false;
  input.shootReleased = false;
  input.restart = false;
  input.start = false;
  input.mouseShoot = false;
}

/** Movement direction from the held keys, as a unit vector (or 0, 0). */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.left) x -= 1;
  if (input.right) x += 1;
  if (input.up) y -= 1;
  if (input.down) y += 1;
  if (x === 0 && y === 0) return { x: 0, y: 0 };
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}
