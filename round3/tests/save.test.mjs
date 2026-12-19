import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY, defaultSave, sanitize, loadSave, storeSave } from '../js/save.js';

const mem = (init = {}) => ({ data: { ...init }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } });

test('empty and bad storage give the default save', () => {
  assert.deepEqual(loadSave(mem()), defaultSave());
  assert.deepEqual(loadSave(mem({ [SAVE_KEY]: '{bad json' })), defaultSave());
  assert.deepEqual(loadSave({ getItem() { throw new Error('denied'); } }), defaultSave());
  assert.deepEqual(loadSave(null), defaultSave());
});
test('junk values are sanitized (review focus 3)', () => {
  const s = sanitize({ coins: '12', tier: 99, carLevel: -3, launcher: NaN, coinLevel: 'x', best: -5, players: [{ pid: 'a', name: 'WayTooLongNameHere' }, 5, { name: 'x' }] });
  assert.equal(s.coins, 12); assert.equal(s.tier, 7); assert.equal(s.carLevel, 1); assert.equal(s.launcher, 1);
  assert.equal(s.coinLevel, 1); assert.equal(s.best, 0);
  assert.equal(s.players.length, 1); assert.equal(s.players[0].name, 'WayTooLong');
  assert.deepEqual(sanitize([1, 2]), defaultSave());
  assert.deepEqual(sanitize('str'), defaultSave());
});
test('round trip and a throwing setItem', () => {
  const st = mem();
  const s = { ...defaultSave(), coins: 55, tier: 2 };
  assert.equal(storeSave(st, s), true);
  assert.deepEqual(loadSave(st), s);
  const bad = { setItem() { throw new Error('QuotaExceededError'); } };
  assert.equal(storeSave(bad, s), false);
});
