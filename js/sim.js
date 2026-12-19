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
// Hills grow with distance (up to 3x at 3 km) so late runs end by themselves instead of coasting forever.
export const hillGrow = (d) => 1 + Math.min(2, Math.max(0, d) / 1500);
export function hillH(d) {
  if (d < 0) return 0;
  const k = Math.min(1, d / 160);
  const fade = k * k * (3 - 2 * k);
  return fade * hillGrow(d) * (9 * Math.sin(d / 55) + 5 * Math.sin(d / 23 + 1.3) + 3 * Math.sin(d / 97 + 0.4));
}
export function hillSlope(d) {
  const e = 0.5;
  return (hillH(d + e) - hillH(d - e)) / (2 * e);
}

// Finish lines: one per stage, each further out. Crossing one pays a bonus and ends the run with a party.
export const FINISH = [500, 1000, 1800, 2800, 4000, 5500];
export const finishBonus = (stage, mult) => Math.round(60 * Math.pow(1.6, stage) * mult);

// Evolve gates: spread out so each one is a real event. After the table they repeat every 900 m.
const GATE_TABLE = [150, 450, 900, 1500, 2300];
export const gateD = (i) => (i < GATE_TABLE.length ? GATE_TABLE[i] : GATE_TABLE[GATE_TABLE.length - 1] + (i - GATE_TABLE.length + 1) * 900);
export const gateX = (i) => (i === 0 ? 0 : ((i * 37) % 11) - 5);

const G_SLOPE = 5.5;       // how much a slope changes speed
const BASE_ROLL = 1.6;     // m/s^2 rolling resistance
const AIR_DRAG = 0.35;
const QUAD = 0.0011;

export function newRun(save, power, loft) {
  const L = save.launcher, C = save.car, stage = save.stage || 0, mult = coinMult(save.coins_lvl);
  const v0 = launcherSpeed(L) * (0.45 + 0.55 * power);
  const th = (4 + 34 * loft) * Math.PI / 180;
  return {
    d: 0, x: 0, vx: 0, v: v0 * (1 - 0.08 * loft), vy: v0 * Math.sin(th) * 0.55, y: 0.05,
    air: true, tier: startTier(C), car: C, mult,
    stage, finishD: stage < FINISH.length ? FINISH[stage] : null, finishBonus: finishBonus(stage, mult), finished: false, endAt: 0,
    pickups: 0, skyRing: 0, jumps: 0, gates: 0, time: 0, slowT: 0, ended: false, hits: 0, boosts: 0,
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
    let a = -(BASE_ROLL * (1 + Math.max(0, r.d) / 700) + QUAD * r.v * r.v) * dm - G_SLOPE * r.slope;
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
  if (r.finishD != null && !r.finished && r.d >= r.finishD) { r.finished = true; r.endAt = r.time + 2.2; r.justFinished = true; }
  if (r.finished) r.v = Math.max(r.v, 8);      // roll through the finish line under power
  if ((!r.air && r.v < 1.2 && r.time > 1) || r.time > 120 || (r.endAt && r.time >= r.endAt)) r.ended = true;
}

// Where the car would fly if nothing is hit: samples of {d, y}, d measured from the start line. Used for the aim arc and sky coins.
export function predictArc(save, power, loft) {
  const r = newRun(save, power, loft), pts = [{ d: 0, y: 0 }];
  for (let i = 0; i < 400 && r.air; i++) { stepRun(r, 1 / 60, 0); pts.push({ d: r.d, y: r.y }); }
  return pts;
}

export function runBreakdown(r) {
  const c1 = Math.floor(Math.max(0, r.d) / 10 * r.mult), c2 = Math.floor(r.pickups * 2 * r.mult), c3 = Math.floor(r.gates * 10 * r.mult);
  const c4 = r.finished ? r.finishBonus : 0;
  return { c1, c2, c3, c4, total: c1 + c2 + c3 + c4 };
}
export const runCoins = (r) => runBreakdown(r).total;

export function defaultSave() {
  return { coins: 0, launcher: 0, car: 0, coins_lvl: 0, best: 0, runs: 0, sound: true, totalDist: 0, stage: 0 };
}
