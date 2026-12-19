import test from 'node:test';
import assert from 'node:assert/strict';
import { launchSpeed, launchMultiplier, coinsPerMeter, carStats, upgradeCost, canBuy, applyPurchase, runPayout } from '../js/economy.js';
import { mulberry32, hash2 } from '../js/rng.js';
import { TIERS } from '../js/config.js';
import { simulateCareer } from './sim.mjs';

const fresh = () => ({ coins: 0, tier: 0, carLevel: 1, launcher: 1, coinLevel: 1, best: 0 });

test('launch speed', () => {
  assert.equal(launchSpeed(1), 14);
  assert.ok(Math.abs(launchSpeed(30) - 75.9) < 0.5);
  assert.equal(launchSpeed(31), launchSpeed(30));
});
test('launch multiplier and PERFECT band', () => {
  assert.deepEqual(launchMultiplier(0), { mult: 0.6, perfect: false });
  assert.equal(launchMultiplier(0.89).perfect, false);
  assert.deepEqual(launchMultiplier(0.9), { mult: 1.1, perfect: true });
});
test('costs', () => {
  assert.equal(upgradeCost('launcher', fresh()), 15);
  assert.equal(upgradeCost('car', { ...fresh(), carLevel: 4 }), null);
  assert.equal(upgradeCost('evolve', { ...fresh(), carLevel: 4 }), 70);
  assert.equal(upgradeCost('evolve', { ...fresh(), tier: 7, carLevel: 4 }), null);
  assert.equal(upgradeCost('evolve', { ...fresh(), tier: 2, carLevel: 3 }), null);
  assert.equal(upgradeCost('launcher', { ...fresh(), launcher: 30 }), null);
  assert.equal(upgradeCost('coins', { ...fresh(), coinLevel: 30 }), null);
});
test('costs strictly rise with level', () => {
  for (const [kind, field, max] of [['launcher', 'launcher', 29], ['coins', 'coinLevel', 29], ['car', 'carLevel', 3]]) {
    let prev = 0;
    for (let l = 1; l <= max; l++) {
      const c = upgradeCost(kind, { ...fresh(), [field]: l });
      assert.ok(c > prev, `${kind} level ${l}`);
      prev = c;
    }
  }
});
test('car stats', () => {
  assert.equal(carStats(1, 1).top, 16);
  assert.ok(Math.abs(carStats(1, 4).top - 19.84) < 1e-9);
  for (let t = 2; t <= 7; t++) assert.ok(carStats(t, 1).top > carStats(t - 1, 4).top, 'tier ' + t);
  assert.equal(TIERS.length, 8);
});
test('purchases are pure and checked', () => {
  const s = { ...fresh(), coins: 100 };
  const frozen = JSON.stringify(s);
  const n = applyPurchase(s, 'launcher');
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(n.coins, 85); assert.equal(n.launcher, 2);
  assert.throws(() => applyPurchase({ ...fresh(), coins: 14 }, 'launcher'), /cannot buy/);
  assert.throws(() => applyPurchase({ ...fresh(), coins: 9999 }, 'evolve'), /cannot buy/);
  const e = applyPurchase({ ...fresh(), carLevel: 4, coins: 70 }, 'evolve');
  assert.equal(e.tier, 1); assert.equal(e.carLevel, 1); assert.equal(e.coins, 0);
  assert.equal(canBuy('launcher', s), true);
  assert.equal(canBuy('launcher', fresh()), false);
});
test('run payout', () => {
  assert.deepEqual(runPayout({ distance: 100, pickups: 5, airSeconds: 1, coinLevel: 1, tier: 0 }),
    { distanceCoins: 60, pickupCoins: 10, airCoins: 4, total: 74 });
  assert.ok(Math.abs(coinsPerMeter(3) - 0.78) < 1e-9);
});
test('rng is deterministic and spread', () => {
  const a = mulberry32(5), b = mulberry32(5);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
  assert.notEqual(hash2(1, 2), hash2(2, 1));
  const r = mulberry32(9); let s = 0; for (let i = 0; i < 1000; i++) s += r();
  assert.ok(s > 450 && s < 550);
});
test('pacing (fair player, section 3)', () => {
  const { log, evolveRun } = simulateCareer(90);
  assert.ok(log[0].distance > 40 && log[0].distance < 70, 'first run ' + log[0].distance);
  assert.ok(evolveRun[1] <= 9, 'first evolve run ' + evolveRun[1]);
  assert.ok(evolveRun[2] <= 14, 'third car run ' + evolveRun[2]);
  assert.ok(evolveRun[4] <= 26, 'tier 4 run ' + evolveRun[4]);
  assert.ok(evolveRun[7] >= 40 && evolveRun[7] <= 70, 'tier 7 run ' + evolveRun[7]);
  const last = log.slice(75);
  for (const r of last) assert.ok(r.time <= 58, 'max run time ' + r.time);
});
