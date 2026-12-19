// One input state fed by keyboard, TV remote, touch, gamepad and phone controllers.
// Logical buttons: left right up down ok back
const NAMES = ['left', 'right', 'up', 'down', 'ok', 'back'];
const src = {};            // source name -> { button: bool }
const held = {}, prev = {}, pressed = {}, released = {}, latch = {};
NAMES.forEach((n) => { held[n] = prev[n] = pressed[n] = released[n] = false; });
export const input = { held, pressed, released, device: 'keys', touchDY: 0, touchActive: false };

export function setSrc(name, button, down) {
  (src[name] = src[name] || {})[button] = !!down;
  if (down) latch[button] = true;   // a tap shorter than one frame still counts once
}
export function clearSrc(name) { src[name] = {}; }

const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down',
  Enter: 'ok', ' ': 'ok', Select: 'ok', MediaPlayPause: 'ok',
  Escape: 'back', GoBack: 'back', BrowserBack: 'back', Backspace: 'back',
};
const KEYCODES = { 4: 'back', 23: 'ok', 66: 'ok', 19: 'up', 20: 'down', 21: 'left', 22: 'right' };

function keyToButton(e) { return KEYMAP[e.key] || KEYCODES[e.keyCode] || null; }
export function initInput(touchEl, getPhase) {
  window.addEventListener('keydown', (e) => {
    const b = keyToButton(e);
    if (!b) return;
    e.preventDefault();
    input.device = 'keys';
    setSrc('kb', b, true);
  });
  window.addEventListener('keyup', (e) => {
    const b = keyToButton(e);
    if (!b) return;
    e.preventDefault();
    setSrc('kb', b, false);
  });
  window.addEventListener('blur', () => clearSrc('kb'));

  // Touch / mouse on the play surface (only used while aiming or driving).
  const ptrs = new Map();
  let startY = 0;
  function refreshTouch() {
    const phase = getPhase();
    let l = false, r = false, any = ptrs.size > 0;
    for (const p of ptrs.values()) { if (p.x < 0.5) l = true; else r = true; }
    if (phase === 'aim') { setSrc('touch', 'ok', any); setSrc('touch', 'left', false); setSrc('touch', 'right', false); }
    else { setSrc('touch', 'ok', false); setSrc('touch', 'left', l && !r); setSrc('touch', 'right', r && !l); }
    input.touchActive = any;
  }
  touchEl.addEventListener('pointerdown', (e) => {
    input.device = 'touch';
    touchEl.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX / innerWidth, y: e.clientY });
    if (ptrs.size === 1) { startY = e.clientY; input.touchDY = 0; }
    refreshTouch();
    e.preventDefault();
  });
  touchEl.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    p.x = e.clientX / innerWidth; p.y = e.clientY;
    input.touchDY = (startY - e.clientY) / (innerHeight * 0.25);   // drag up = more loft
    refreshTouch();
  });
  const up = (e) => { ptrs.delete(e.pointerId); refreshTouch(); };
  touchEl.addEventListener('pointerup', up);
  touchEl.addEventListener('pointercancel', up);
  touchEl.addEventListener('contextmenu', (e) => e.preventDefault());
}

function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const s = {};
  for (const p of pads) {
    if (!p || !p.connected) continue;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0, b = p.buttons;
    const bt = (i) => b[i] && b[i].pressed;
    s.left = s.left || ax < -0.5 || bt(14); s.right = s.right || ax > 0.5 || bt(15);
    s.up = s.up || ay < -0.5 || bt(12); s.down = s.down || ay > 0.5 || bt(13);
    s.ok = s.ok || bt(0) || bt(7); s.back = s.back || bt(1) || bt(9);
  }
  let any = false;
  for (const n of NAMES) { setSrc('pad', n, !!s[n]); any = any || !!s[n]; }
  if (any) input.device = 'pad';
}

// Call once per frame before reading input.
export function pollInput() {
  pollGamepad();
  for (const n of NAMES) {
    let h = false;
    for (const k in src) if (src[k][n]) { h = true; break; }
    if (latch[n]) { h = true; latch[n] = false; }
    prev[n] = held[n]; held[n] = h;
    pressed[n] = h && !prev[n]; released[n] = !h && prev[n];
  }
}
export function consumePressed() { for (const n of NAMES) pressed[n] = false; }
export const steerAxis = () => (held.right ? 1 : 0) - (held.left ? 1 : 0);
