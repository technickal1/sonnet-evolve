// Save data: load, sanitize, store (pure; storage is injected).
export const SAVE_KEY = 'jtj3.save.v1';

export function defaultSave() {
  return { v: 1, coins: 0, tier: 0, carLevel: 1, launcher: 1, coinLevel: 1, best: 0, runs: 0, muted: false, players: [] };
}
function num(x, d) {
  const n = typeof x === 'number' ? x : (typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN);
  return Number.isFinite(n) ? n : d;
}
const int = (x, d, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(num(x, d))));
const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');

export function sanitize(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return defaultSave();
  const players = [];
  if (Array.isArray(o.players)) {
    for (const p of o.players.slice(0, 6)) {
      if (p && typeof p === 'object' && typeof p.pid === 'string' && p.pid) {
        players.push({ pid: str(p.pid, 40), name: str(p.name, 10) || 'Player', color: str(p.color, 9), shape: str(p.shape, 10) });
      }
    }
  }
  return {
    v: 1,
    coins: int(o.coins, 0, 0, 1e12),
    tier: int(o.tier, 0, 0, 7),
    carLevel: int(o.carLevel, 1, 1, 4),
    launcher: int(o.launcher, 1, 1, 30),
    coinLevel: int(o.coinLevel, 1, 1, 30),
    best: Math.max(0, num(o.best, 0)),
    runs: int(o.runs, 0, 0, 1e9),
    muted: o.muted === true,
    players,
  };
}
export function loadSave(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return sanitize(JSON.parse(raw));
  } catch (e) { return defaultSave(); }
}
export function storeSave(storage, save) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch (e) { return false; }
}
