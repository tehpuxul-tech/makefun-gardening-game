// Kebun Lestari — keyboard and mouse input.
// Keys are polled each frame; clicks and key presses queue single actions.

export function newInput() {
  return {
    keys: new Set(), // currently held (KeyW, ArrowLeft, ...)
    pressed: [], // single-press queue, drained by main.js each frame
    mouse: { x: 0, y: 0, clicked: false, clickedPlot: -1 },
  };
}

export function attachInput(input, canvas, plotAt, toCanvas) {
  const keyName = (e) => e.code;
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.keys.add(keyName(e));
      input.pressed.push(keyName(e));
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.x = x;
    input.mouse.y = y;
    input.mouse.clicked = true;
    input.mouse.clickedPlot = toCanvas ? plotAt(x, y) : -1;
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
}

// Drain the single-press queue; returns true if the key was pressed.
export function wasPressed(input, code) {
  const i = input.pressed.indexOf(code);
  if (i >= 0) {
    input.pressed.splice(i, 1);
    return true;
  }
  return false;
}

export function clearPressed(input) {
  input.pressed.length = 0;
}

// Movement vector from held keys, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}
