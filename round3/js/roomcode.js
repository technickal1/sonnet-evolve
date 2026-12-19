import { PALETTE } from './config.js';
// Room codes and message checks (pure). Section 8.
export const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export function makeCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[Math.min(ALPHABET.length - 1, Math.floor(rand() * ALPHABET.length))];
  return s;
}
export function isCode(s) {
  if (typeof s !== 'string') return false;
  const t = s.trim().toUpperCase();
  if (t.length !== 4) return false;
  for (const c of t) if (!ALPHABET.includes(c)) return false;
  return true;
}
export const normalizeCode = (s) => String(s).trim().toUpperCase();
export const peerId = (code) => 'jtj3-' + normalizeCode(code).toLowerCase();

export const BUTTONS = ['ok', 'back', 'up', 'down', 'left', 'right', 'buy-launcher', 'buy-car', 'buy-coins', 'go', 'cheer', 'resume'];
const isStr = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max;
export function validMessage(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.t !== 'string') return false;
  switch (o.t) {
    case 'hello': return isStr(o.pid, 40) && /^[A-Za-z0-9_-]+$/.test(o.pid) && isStr(o.name, 10) && PALETTE.players.includes(o.color) && PALETTE.shapes.includes(o.shape);
    case 'btn': return BUTTONS.includes(o.b);
    case 'steer': return o.s === -1 || o.s === 0 || o.s === 1;
    case 'ping': return true;
    case 'welcome': return isStr(o.pid, 40);
    case 'state': return isStr(o.screen, 12) && typeof o.coins === 'number' && typeof o.canEvolve === 'boolean' && isStr(o.carName, 20)
      && !!o.costs && typeof o.costs === 'object' && (o.driver === null || typeof o.driver === 'object');
    case 'buzz': return typeof o.ms === 'number' || Array.isArray(o.ms);
    default: return false;
  }
}
