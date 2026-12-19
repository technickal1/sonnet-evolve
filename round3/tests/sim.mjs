// Headless run simulator shared by tests (not shipped to the browser).
import { TUNING } from '../js/config.js';
import { launchSpeed, coinsPerMeter, carStats, upgradeCost, applyPurchase, canBuy } from '../js/economy.js';
import { createCar, launch, stepCar } from '../js/physics.js';

export function simulateRun(save, { power = 0.85, boost = 1.08 } = {}) {
  const stats = carStats(save.tier, save.carLevel);
  const car = createCar();
  launch(car, launchSpeed(save.launcher) * power, stats);
  const events = [];
  let steps = 0;
  while (!car.stopped && steps < 60 * 70) { events.length = 0; stepCar(car, 0, TUNING.physics.dt, stats, [], events); steps++; }
  return { distance: car.z * boost, time: car.time };
}

// The fair player from PLAN section 3: always evolve when affordable, else buy the cheapest upgrade.
export function simulateCareer(runs = 80, opts = {}) {
  let s = { coins: 0, tier: 0, carLevel: 1, launcher: 1, coinLevel: 1 };
  const log = [];
  const evolveRun = {};
  for (let r = 1; r <= runs; r++) {
    const { distance, time } = simulateRun(s, opts);
    const earned = Math.round(distance * coinsPerMeter(s.coinLevel) * 1.1);
    s = { ...s, coins: s.coins + earned };
    log.push({ run: r, distance, time, earned, tier: s.tier });
    for (;;) {
      let pick = null;
      if (canBuy('evolve', s)) pick = 'evolve';
      else {
        let best = Infinity;
        for (const k of ['car', 'launcher', 'coins']) {
          const c = upgradeCost(k, s);
          if (c !== null && c <= s.coins && c < best) { best = c; pick = k; }
        }
      }
      if (!pick) break;
      s = applyPurchase(s, pick);
      if (pick === 'evolve') evolveRun[s.tier] = r;
    }
    log[log.length - 1].after = { ...s };
  }
  return { log, evolveRun };
}
