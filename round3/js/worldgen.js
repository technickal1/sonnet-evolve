// Deterministic road chunks (pure). Section 5.
import { TUNING, BIOMES } from './config.js';
import { mulberry32, hash2 } from './rng.js';

const W = TUNING.world;
const CH = W.chunk;

export function biomeAt(z) {
  let b = BIOMES[0];
  for (const x of BIOMES) if (z >= x.from) b = x;
  return b;
}
// Blend zone is W.blend meters wide, centred on each boundary.
export function biomeBlend(z) {
  for (let i = 1; i < BIOMES.length; i++) {
    const lo = BIOMES[i].from - W.blend / 2;
    if (z >= lo && z < lo + W.blend) return { from: BIOMES[i - 1], to: BIOMES[i], t: (z - lo) / W.blend };
  }
  const b = biomeAt(z);
  return { from: b, to: b, t: 0 };
}

const stream = (seed, index, salt) => mulberry32(hash2(hash2(seed | 0, index), salt));
const pick = (r, arr) => arr[Math.min(arr.length - 1, Math.floor(r() * arr.length))];

// Boost pad and ramp placement of one chunk; also needed by the next chunk (ramp clearance).
function planFeatures(index, seed) {
  const out = { boost: null, ramp: null };
  if (index < 1) return out;
  const z0 = index * CH;
  const rb = stream(seed, index, 11);
  if (rb() < W.boostChance) out.boost = { z: z0 + 6 + rb() * 38, x: pick(rb, W.lanes) };
  const rr = stream(seed, index, 13);
  if (index >= W.rampFromChunk && rr() < W.rampChance) out.ramp = { z: z0 + 12 + rr() * 28, x: pick(rr, W.lanes) };
  if (out.boost && out.ramp && Math.abs(out.boost.z - out.ramp.z) < 9) out.boost = null;
  return out;
}

export function generateChunk(index, seed) {
  const z0 = index * CH, z1 = z0 + CH;
  const items = [];
  const scenery = [];
  const biome = biomeAt(z0 + CH / 2);
  let n = 0;
  const add = (kind, x, z, w, len, variant = 0) => items.push({ id: index + '-' + n++, kind, x, z, w, len, taken: false, variant });

  // A starter row so run 1 (about 50 m) has something to steer for: 4 coins in the centre lane, z 30 to 39.
  if (index === 0) for (let c = 0; c < 4; c++) add('coin', W.lanes[1], 30 + c * W.coinSpacing, 1, 0);

  if (index >= 1) {
    const plan = planFeatures(index, seed);
    const prev = planFeatures(index - 1, seed);
    if (plan.boost) add('boost', plan.boost.x, plan.boost.z, W.boostW, W.boostLen);
    if (plan.ramp) add('ramp', plan.ramp.x, plan.ramp.z, W.rampW, W.rampLen);

    // Obstacles.
    const ro = stream(seed, index, 17);
    const p = W.obstacleP0 + (W.obstacleP1 - W.obstacleP0) * Math.min(1, Math.max(0, (z0 - CH) / (W.obstacleFullAt - CH)));
    const placed = [];
    const ok = (z) => {
      if (z < z0 + 3 || z > z1 - 3) return false;
      for (const o of placed) if (Math.abs(o - z) < W.obstacleGap) return false;
      if (plan.boost && Math.abs(plan.boost.z - z) < W.boostClear) return false;
      for (const r of [plan.ramp, prev.ramp]) if (r && z > r.z - W.rampClearBefore && z <= r.z + W.rampClearAfter) return false;
      return true;
    };
    for (let k = 0; k < W.obstacleMax; k++) {
      if (ro() >= (k === 0 ? p : p * 0.5)) continue;
      const lane = pick(ro, W.lanes), variant = ro() < 0.55 ? 0 : 1;
      for (let tries = 0; tries < 6; tries++) {
        const z = z0 + 3 + ro() * (CH - 6);
        if (ok(z)) { placed.push(z); add('obstacle', lane, z, W.obstacleW, W.obstacleLen, variant); break; }
      }
    }

    // Coin row.
    const rc = stream(seed, index, 19);
    if (rc() < W.coinRowChance) {
      const li = Math.floor(rc() * 3);
      const diag = rc() < 0.3 ? (li === 0 ? 1 : li === 2 ? -1 : (rc() < 0.5 ? -1 : 1)) : 0;
      const zs = z0 + 4 + rc() * 26;
      for (let c = 0; c < W.coinsPerRow; c++) {
        const x = W.lanes[li] + (diag ? (W.lanes[li + diag] - W.lanes[li]) * (c / (W.coinsPerRow - 1)) : 0);
        const z = zs + c * W.coinSpacing;
        let blocked = false;
        for (const it of items) if (it.kind === 'obstacle' && Math.abs(it.z - z) < 2.5 && Math.abs(it.x - x) < 2.4) blocked = true;
        if (!blocked) add('coin', x, z, 1, 0);
      }
    }
  }

  // Scenery.
  const rs = stream(seed, index, 23);
  for (let k = 0; k < 5; k++) {
    scenery.push({ kind: 'post', x: -7.4, z: z0 + k * 10, rot: 0, scale: 1, variant: 0 });
    scenery.push({ kind: 'post', x: 7.4, z: z0 + k * 10, rot: 0, scale: 1, variant: 0 });
  }
  if (biome.id === 'city') {
    for (const dz of [12.5, 37.5]) {
      scenery.push({ kind: 'light', x: -7.2, z: z0 + dz, rot: 0, scale: 1, variant: 0 });
      scenery.push({ kind: 'light', x: 7.2, z: z0 + dz, rot: Math.PI, scale: 1, variant: 0 });
    }
    const nb = 2 + Math.floor(rs() * 3);
    for (let k = 0; k < nb; k++) {
      const side = rs() < 0.5 ? -1 : 1;
      scenery.push({ kind: 'building', x: side * (16 + rs() * 24), z: z0 + rs() * CH, rot: 0, scale: 0.8 + rs() * 1.2, variant: Math.floor(rs() * 3) });
    }
  } else {
    const nt = 4 + Math.floor(rs() * 5);
    for (let k = 0; k < nt; k++) {
      const side = rs() < 0.5 ? -1 : 1;
      scenery.push({ kind: 'tree', x: side * (10 + rs() * 16), z: z0 + rs() * CH, rot: rs() * 6.28, scale: 0.8 + rs() * 0.6, variant: Math.floor(rs() * 3) });
    }
  }
  const nr = 1 + Math.floor(rs() * 3);
  for (let k = 0; k < nr; k++) {
    const side = rs() < 0.5 ? -1 : 1;
    scenery.push({ kind: 'rock', x: side * (8.5 + rs() * 20), z: z0 + rs() * CH, rot: rs() * 6.28, scale: 0.7 + rs() * 1.1, variant: Math.floor(rs() * 2) });
  }
  // Distance signs: every 100 m up to 1 km, then every 250 m.
  const step = z0 >= W.signNearUntil ? W.signEveryFar : W.signEveryNear;
  for (let m = Math.ceil(Math.max(1, z0) / step) * step; m < z1; m += step) {
    if (m > 0) scenery.push({ kind: 'sign', x: 8.4, z: m, rot: 0, scale: 1, variant: m });
  }
  return { index, z0, z1, items, scenery };
}
