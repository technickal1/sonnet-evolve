import test from 'node:test';
import assert from 'node:assert/strict';
import { generateChunk, biomeAt, biomeBlend } from '../js/worldgen.js';

test('chunks are deterministic per (index, seed)', () => {
  assert.deepEqual(generateChunk(5, 7), generateChunk(5, 7));
  assert.notDeepEqual(generateChunk(5, 7), generateChunk(5, 8));
  assert.equal(generateChunk(3, 1).items.every((it) => it.id.startsWith('3-')), true);
});
test('chunk 0 has only the starter coin row, plus scenery', () => {
  const c = generateChunk(0, 3);
  assert.equal(c.items.length, 4);
  assert.ok(c.items.every((it) => it.kind === 'coin' && it.x === 0 && it.z >= 30 && it.z <= 40));
  assert.ok(c.scenery.length > 10);
});
test('the road always has a clear path and obeys spacing rules', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const all = [];
    for (let i = 1; i <= 200; i++) {
      const c = generateChunk(i, seed);
      all.push(...c.items);
      assert.ok(c.items.filter((it) => it.kind === 'obstacle').length <= 2);
    }
    const obs = all.filter((it) => it.kind === 'obstacle');
    const ramps = all.filter((it) => it.kind === 'ramp');
    const pads = all.filter((it) => it.kind === 'boost');
    const lanes = new Map();
    for (const o of obs) {
      for (let zb = Math.floor(o.z - 1); zb <= Math.floor(o.z + 1); zb++) {
        const k = zb;
        if (!lanes.has(k)) lanes.set(k, new Set());
        lanes.get(k).add(o.x);
      }
    }
    for (const [zb, set] of lanes) assert.ok(set.size <= 1, `seed ${seed} z ${zb}: ${[...set]}`);
    for (const o of obs) {
      for (const r of ramps) assert.ok(!(o.z > r.z - 7 && o.z <= r.z + 25), `obstacle ${o.z} near ramp ${r.z}`);
      for (const b of pads) assert.ok(Math.abs(o.z - b.z) >= 4, 'obstacle near pad');
    }
    assert.ok(ramps.length > 5 && pads.length > 20 && all.filter((i) => i.kind === 'coin').length > 200, 'variety');
  }
});
test('obstacles get more frequent with distance', () => {
  let early = 0, late = 0;
  for (let seed = 1; seed <= 20; seed++) {
    for (let i = 1; i <= 10; i++) early += generateChunk(i, seed).items.filter((it) => it.kind === 'obstacle').length;
    for (let i = 30; i <= 40; i++) late += generateChunk(i, seed).items.filter((it) => it.kind === 'obstacle').length;
  }
  assert.ok(early < late, `${early} vs ${late}`);
});
test('biomes', () => {
  assert.equal(biomeAt(0).id, 'meadow');
  assert.equal(biomeAt(700).id, 'desert');
  assert.equal(biomeAt(2000).id, 'snow');
  assert.equal(biomeAt(9000).id, 'city');
  const b = biomeBlend(600);
  assert.equal(b.from.id, 'meadow'); assert.equal(b.to.id, 'desert'); assert.ok(Math.abs(b.t - 0.5) < 1e-9);
  assert.equal(biomeBlend(300).t, 0);
});
test('scenery: fence posts, signs', () => {
  const c = generateChunk(2, 9); // z 100..150
  assert.equal(c.scenery.filter((s) => s.kind === 'post').length, 10);
  assert.ok(c.scenery.some((s) => s.kind === 'sign' && s.variant === 100));
  const far = generateChunk(30, 9); // z 1500..1550
  assert.ok(far.scenery.some((s) => s.kind === 'sign' && s.variant === 1500));
});
