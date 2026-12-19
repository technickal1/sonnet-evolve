// Pure game rules and physics. No DOM, no three.js, so it can be tested in node.
export const ROAD_HALF = 10;      // paved half width
export const WORLD_HALF = 24;     // hard limit, grass beyond the road slows the car
export const MAX_LEVEL = 20;
export const MAX_TIER = 5;

export const TIERS = [
  { name: 'Rusty Roller', blurb: 'A box on wheels. Everyone starts somewhere.' },
  { name: 'Pip Pickup',   blurb: 'Tiny truck, big heart.' },
  { name: 'Zippy Hatch',  blurb: 'Small, quick and a bit cheeky.' },
  { name: 'Bolt Coupe',   blurb: 'Low and sleek. Now we are moving.' },
  { name: 'Comet GT',     blurb: 'Long, loud and very fast.' },
  { name: 'Nova Rocket',  blurb: 'Fins, flames, and no brakes.' },
];

export const launcherSpeed = (L) => 40 * Math.pow(1.07, L);          // m/s at full pull
export const dragMul = (C) => 1 / (1 + 0.1 * C);
export const startTier = (C) => Math.min(MAX_TIER, Math.floor(C / 4));
export const coinMult = (K) => 1 + 0.3 * K;
export const upgradeCost = (level) => Math.round(25 * Math.pow(1.38, level));

// Rolling hills. Flat for the first stretch so the launch area is level.
export function hillH(d) {
  if (d < 0) return 0;
  const k = Math.min(1, d / 160);
  const fade = k * k * (3 - 2 * k);
  return fade * (9 * Math.sin(d / 55) + 5 * Math.sin(d / 23 + 1.3) + 3 * Math.sin(d / 97 + 0.4));
}
export function hillSlope(d) {
  const e = 0.5;
  return (hillH(d + e) - hillH(d - e)) / (2 * e);
}

const G_SLOPE = 5.5;       // how much a slope changes speed
const BASE_ROLL = 1.6;     // m/s^2 rolling resistance
const AIR_DRAG = 0.35;
const QUAD = 0.0011;

export function newRun(save, power, loft) {
  const L = save.launcher, C = save.car;
  const v0 = launcherSpeed(L) * (0.45 + 0.55 * power);
  const th = (4 + 34 * loft) * Math.PI / 180;
  return {
    d: 0, x: 0, vx: 0, v: v0 * Math.cos(th), vy: v0 * Math.sin(th) * 0.55, y: 0.05,
    air: true, tier: startTier(C), car: C, mult: coinMult(save.coins_lvl),
    pickups: 0, gates: 0, time: 0, slowT: 0, ended: false, hits: 0, boosts: 0,
    offRoad: false, ground: 0, slope: 0,
  };
}

export function stepRun(r, dt, steer) {
  r.time += dt;
  const gh = hillH(r.d);
  r.ground = gh; r.slope = hillSlope(r.d);
  const dm = dragMul(r.car) * (1 - 0.07 * r.tier);
  const onGrass = Math.abs(r.x) > ROAD_HALF;
  r.offRoad = onGrass && !r.air;

  if (r.air) {
    r.v -= (AIR_DRAG + QUAD * r.v * r.v * 0.5) * dm * dt;
    r.vy -= 22 * dt;
    r.y += r.vy * dt;
    if (r.y <= 0) { r.y = 0; r.vy = 0; r.air = false; r.landed = true; }
  } else {
    let a = -(BASE_ROLL + QUAD * r.v * r.v) * dm - G_SLOPE * r.slope;
    if (onGrass) a -= 5.5 + 0.02 * r.v;
    r.v += a * dt;
  }
  if (r.v < 0) r.v = 0;
  r.d += r.v * dt;

  const lat = Math.min(15, 7 + r.v * 0.09) * (r.air ? 0.55 : 1);
  r.vx += (steer * lat - r.vx) * Math.min(1, dt * 7);
  r.x += r.vx * dt;
  if (r.x > WORLD_HALF) { r.x = WORLD_HALF; r.vx = -Math.abs(r.vx) * 0.4; r.v *= 0.97; }
  if (r.x < -WORLD_HALF) { r.x = -WORLD_HALF; r.vx = Math.abs(r.vx) * 0.4; r.v *= 0.97; }

  if (r.slowT > 0) r.slowT -= dt;
  // Run ends when the car has almost stopped on the ground, or after a hard time cap.
  if ((!r.air && r.v < 1.2 && r.time > 1) || r.time > 120) r.ended = true;
}

export function runBreakdown(r) {
  const c1 = Math.floor(Math.max(0, r.d) / 10 * r.mult), c2 = Math.floor(r.pickups * 2 * r.mult), c3 = Math.floor(r.gates * 10 * r.mult);
  return { c1, c2, c3, total: c1 + c2 + c3 };
}
export const runCoins = (r) => runBreakdown(r).total;

export function defaultSave() {
  return { coins: 0, launcher: 0, car: 0, coins_lvl: 0, best: 0, runs: 0, sound: true, totalDist: 0 };
}
