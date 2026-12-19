// Prices, payouts and purchases (pure). Formulas from section 3.
import { TIERS, TUNING } from './config.js';

const T = TUNING;
const bonus = (c) => 1 + T.coins.levelBonus * (c - 1);

export function launchSpeed(level) {
  return T.launch.base * Math.pow(T.launch.growth, Math.min(level, T.launch.maxLevel) - 1);
}
export function launchMultiplier(power) {
  const p = Math.min(1, Math.max(0, power));
  if (p >= T.launch.perfectAt) return { mult: T.launch.perfectMult, perfect: true };
  return { mult: T.launch.minMult + (1 - T.launch.minMult) * p, perfect: false };
}
export function coinsPerMeter(level) { return T.coins.perMeter * bonus(Math.min(level, T.coins.maxLevel)); }
export function pickupValue(tier, coinLevel) {
  return Math.round((T.coins.pickupBase + T.coins.pickupPerTier * tier) * bonus(coinLevel));
}
export function carStats(tier, level) {
  const t = TIERS[Math.min(TIERS.length - 1, Math.max(0, tier))];
  const f = Math.min(T.car.maxLevel, Math.max(1, level)) - 1;
  return {
    roll: t.roll, thrust: t.thrust, grip: t.grip,
    top: t.top * (1 + T.car.topPerLevel * f),
    fuel: t.fuel * (1 + T.car.fuelPerLevel * f),
    drag: t.drag * (1 - T.car.dragPerLevel * f),
  };
}
export function upgradeCost(kind, save) {
  const c = T.cost;
  switch (kind) {
    case 'launcher':
      return save.launcher >= T.launch.maxLevel ? null : Math.round(c.launcher.base * Math.pow(c.launcher.growth, save.launcher - 1));
    case 'coins':
      return save.coinLevel >= T.coins.maxLevel ? null : Math.round(c.coins.base * Math.pow(c.coins.growth, save.coinLevel - 1));
    case 'car':
      return save.carLevel >= T.car.maxLevel ? null
        : Math.round(c.car.base * Math.pow(c.car.tierGrowth, save.tier) * Math.pow(c.car.levelGrowth, save.carLevel - 1));
    case 'evolve':
      return save.carLevel >= T.car.maxLevel && save.tier < T.car.maxTier ? Math.round(c.evolve.base * Math.pow(c.evolve.growth, save.tier)) : null;
    default: return null;
  }
}
export function canBuy(kind, save) {
  const c = upgradeCost(kind, save);
  return c !== null && save.coins >= c;
}
export function applyPurchase(save, kind) {
  const cost = upgradeCost(kind, save);
  if (cost === null || save.coins < cost) throw new Error('cannot buy');
  const s = { ...save, coins: save.coins - cost };
  if (kind === 'launcher') s.launcher = save.launcher + 1;
  else if (kind === 'coins') s.coinLevel = save.coinLevel + 1;
  else if (kind === 'car') s.carLevel = save.carLevel + 1;
  else if (kind === 'evolve') { s.tier = save.tier + 1; s.carLevel = 1; }
  return s;
}
export function runPayout({ distance, pickups, airSeconds, coinLevel, tier }) {
  const distanceCoins = Math.floor(Math.max(0, distance) * coinsPerMeter(coinLevel));
  const pickupCoins = Math.max(0, pickups) * pickupValue(tier, coinLevel);
  const airCoins = Math.round(Math.max(0, airSeconds) * T.coins.airRate * (1 + tier) * bonus(coinLevel));
  return { distanceCoins, pickupCoins, airCoins, total: distanceCoins + pickupCoins + airCoins };
}
