// Keyboard, touch and remote input -> one input state (section 7).
import { mapKey, createEdgeFilter } from './keys.js';

export function createInput({ target = window, isTouch = false, now = () => performance.now() } = {}) {
  const held = { left: false, right: false };
  let queue = [];
  const remote = new Map(); // source -> {s, t}
  const filter = createEdgeFilter(150);
  let touchMode = 'none';
  const pointers = new Map(); // id -> side (-1 | 1)
  let touchOrder = [];

  const push = (action, source) => queue.push({ action, source });

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const a = mapKey(e.key, e.keyCode);
    if (!a) return;
    e.preventDefault();
    if (a === 'left' || a === 'right') held[a] = true;
    if (filter(a, e.repeat, now())) push(a, 'key');
  }
  function onKeyUp(e) {
    const a = mapKey(e.key, e.keyCode);
    if (a === 'left' || a === 'right') { held[a] = false; e.preventDefault(); }
  }
  function reset() { held.left = held.right = false; pointers.clear(); touchOrder = []; }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', reset);

  function side(e) { return e.clientX < window.innerWidth / 2 ? -1 : 1; }
  function onDown(e) {
    if (touchMode === 'none') return;
    if (touchMode === 'tap') { if (filter('ok', false, now())) push('ok', 'touch'); return; }
    pointers.set(e.pointerId, side(e));
    touchOrder = touchOrder.filter((id) => id !== e.pointerId); touchOrder.push(e.pointerId);
    try { target.setPointerCapture && target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  function onMove(e) { if (pointers.has(e.pointerId)) pointers.set(e.pointerId, side(e)); }
  function onUp(e) { pointers.delete(e.pointerId); touchOrder = touchOrder.filter((id) => id !== e.pointerId); }
  if (target && target.addEventListener) {
    target.addEventListener('pointerdown', onDown);
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  }

  const api = {
    get steer() {
      let s = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      if (touchOrder.length) s += pointers.get(touchOrder[touchOrder.length - 1]) || 0;
      for (const r of remote.values()) s += r.s;
      return s > 1 ? 1 : s < -1 ? -1 : s;
    },
    drain() { const q = queue; queue = []; return q; },
    setRemoteSteer(source, s, nowMs = now()) { remote.set(source, { s, t: nowMs }); },
    pushRemote(source, action) {
      if (action === 'ok' && !filter('ok', false, now())) return;
      push(action, source);
    },
    pushUi(action, source = 'ui') { push(action, source); },
    clearRemote(source) { remote.delete(source); },
    update(nowMs = now()) { for (const [k, r] of remote) if (r.s !== 0 && nowMs - r.t > 600) r.s = 0; },
    setTouchMode(mode) { touchMode = mode; if (mode !== 'steer') { pointers.clear(); touchOrder = []; } },
    reset,
    isTouch,
  };
  return api;
}
