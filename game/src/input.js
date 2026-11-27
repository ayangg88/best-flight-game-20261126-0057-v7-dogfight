// Keyboard + mouse stick for SKY DUEL. Mouse position steers (offset from centre),
// arrow keys also work. W/S throttle, Space or click fires, C cockpit cam, P pause.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;
export const ACTION_COCKPIT = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 0, mouseY = 0, mouseDown = false;
  let mouseActive = false;

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Space' || e.code === 'Enter') actions |= ACTION_CONFIRM;
      if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
      if (e.code === 'KeyC') actions |= ACTION_COCKPIT;
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) / r.width * 2 - 1;
    mouseY = (e.clientY - r.top) / r.height * 2 - 1;
    mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => { mouseDown = true; if (e.button === 0) actions |= ACTION_CONFIRM; });
  window.addEventListener('mouseup', () => { mouseDown = false; });

  // -1..1 pitch (up positive) and roll (right positive) from keys or mouse.
  function stick() {
    let pitch = 0, roll = 0;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('ArrowLeft')) roll -= 1;
    if (keys.has('ArrowRight')) roll += 1;
    if (pitch === 0 && roll === 0 && mouseActive) {
      // Mouse stick: dead zone in the middle, push away from centre to turn.
      const dz = 0.08;
      const mx = Math.abs(mouseX) < dz ? 0 : (mouseX - Math.sign(mouseX) * dz) / (1 - dz);
      const my = Math.abs(mouseY) < dz ? 0 : (mouseY - Math.sign(mouseY) * dz) / (1 - dz);
      roll = Math.max(-1, Math.min(1, mx));
      pitch = Math.max(-1, Math.min(1, -my));
    }
    return { pitch, roll };
  }

  return {
    stick,
    throttleUp: () => keys.has('KeyW') || keys.has('ShiftLeft'),
    throttleDown: () => keys.has('KeyS') || keys.has('ControlLeft'),
    firing: () => keys.has('Space') || mouseDown,
    takeActions() { const a = actions; actions = 0; return a; },
  };
}
