// Keyboard + mouse + touch input, polled once per frame by the race.
export const keys = new Set();
export const pressed = new Set();   // edge-triggered, cleared each frame
export let mouseDown = false;
export const touch = { left: false, right: false, gas: false, brake: false, drift: false };

export function initInput(canvas, onAnyKey) {
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    onAnyKey(k);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => { mouseDown = true; pressed.add('click'); canvas.setPointerCapture(e.pointerId); });
  addEventListener('pointerup', () => { mouseDown = false; });
}

const down = (...ks) => ks.some((k) => keys.has(k));
export const input = {
  get gas()   { return down('w', 'arrowup') || touch.gas; },
  get brake() { return down('s', 'arrowdown') || touch.brake; },
  get steer() {
    let s = 0;
    if (down('a', 'arrowleft') || touch.left) s -= 1;
    if (down('d', 'arrowright') || touch.right) s += 1;
    return s;
  },
  get drift() { return down('shift') || touch.drift; },
  get useItem() { return pressed.has(' ') || pressed.has('e') || pressed.has('click'); },
};
export function endFrame() { pressed.clear(); }
export function wasPressed(...ks) { return ks.some((k) => pressed.has(k)); }
