import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, launch, stepCar, makeStepper } from '../js/physics.js';
import { carStats } from '../js/economy.js';

const DT = 1 / 60;
function run(car, stats, items = [], seconds = 120, steerFn = () => 0) {
  const events = [];
  for (let i = 0; i < seconds * 60 && !car.stopped; i++) stepCar(car, steerFn(car.time), DT, stats, items, events);
  return events;
}

test('a crate launched at 14 m/s stops in 60 to 65 m and 9 to 11 s', () => {
  const car = createCar(); const stats = carStats(0, 1);
  launch(car, 14, stats);
  const ev = run(car, stats);
  assert.ok(car.z > 60 && car.z < 65, 'distance ' + car.z);
  assert.ok(car.time > 9 && car.time < 11, 'time ' + car.time);
  assert.equal(ev.filter((e) => e.type === 'stop').length, 1);
});
test('engine pushes below top speed and drag slows above it', () => {
  const stats = carStats(1, 1);
  let car = createCar(); launch(car, 8, stats);
  const ev = [];
  for (let i = 0; i < 30; i++) stepCar(car, 0, DT, stats, [], ev);
  assert.ok(car.v > 8, 'accelerates ' + car.v);
  car = createCar(); launch(car, 40, stats);
  for (let i = 0; i < 30; i++) stepCar(car, 0, DT, stats, [], ev);
  assert.ok(car.v < 40, 'decelerates ' + car.v);
});
test('coins are swept: collected once at 80 m/s, missed at x=2', () => {
  const stats = carStats(7, 4);
  const hit = createCar(); launch(hit, 80, stats); hit.x = 0.5;
  const items = [{ id: 'c', kind: 'coin', x: 0, z: 10, w: 1, taken: false }];
  const ev = [];
  for (let i = 0; i < 30; i++) stepCar(hit, 0, DT, stats, items, ev);
  assert.equal(ev.filter((e) => e.type === 'coin').length, 1);
  const miss = createCar(); launch(miss, 80, stats); miss.x = 2.0;
  const items2 = [{ id: 'c', kind: 'coin', x: 0, z: 10, w: 1, taken: false }];
  const ev2 = [];
  for (let i = 0; i < 30; i++) stepCar(miss, 0, DT, stats, items2, ev2);
  assert.equal(ev2.filter((e) => e.type === 'coin').length, 0);
});
test('boost, obstacle, airborne obstacle', () => {
  const stats = carStats(0, 1);
  let car = createCar(); launch(car, 20, stats);
  const pad = [{ id: 'b', kind: 'boost', x: 0, z: 5, w: 2.4, taken: false }];
  const ev = [];
  let vBefore = 0;
  for (let i = 0; i < 40; i++) { if (car.z + car.v * DT < 5) vBefore = car.v; stepCar(car, 0, DT, stats, pad, ev); }
  assert.equal(ev.filter((e) => e.type === 'boost').length, 1);
  assert.ok(car.v > vBefore + 4, 'boost kept');
  car = createCar(); launch(car, 20, stats);
  const ob = [{ id: 'o', kind: 'obstacle', x: 0, z: 5, w: 2, taken: false }];
  const ev2 = [];
  let v0 = 0;
  for (let i = 0; i < 40; i++) { if (car.z + car.v * DT < 5) v0 = car.v; stepCar(car, 0, DT, stats, ob, ev2); }
  assert.equal(ev2.filter((e) => e.type === 'hit').length, 1);
  assert.ok(ob[0].taken);
  car = createCar(); launch(car, 20, stats); car.airborne = true; car.vy = 6;
  const ob2 = [{ id: 'o', kind: 'obstacle', x: 0, z: 5, w: 2, taken: false }];
  const ev3 = [];
  for (let i = 0; i < 20; i++) stepCar(car, 0, DT, stats, ob2, ev3);
  assert.equal(ev3.filter((e) => e.type === 'hit').length, 0);
});
test('ramp launches and a land event follows with air time', () => {
  const stats = carStats(3, 1);
  const car = createCar(); launch(car, 40, stats);
  const ramp = [{ id: 'r', kind: 'ramp', x: 0, z: 10, w: 3, taken: false }];
  const ev = [];
  for (let i = 0; i < 400 && !car.stopped; i++) {
    stepCar(car, 0, DT, stats, ramp, ev);
    if (ev.some((e) => e.type === 'ramp') && car.vy > 0) { assert.ok(Math.abs(car.vy - Math.min(0.35 * car.v, 14)) < 3); break; }
  }
  assert.ok(ev.some((e) => e.type === 'ramp'));
  for (let i = 0; i < 200; i++) stepCar(car, 0, DT, stats, ramp, ev);
  const land = ev.find((e) => e.type === 'land');
  assert.ok(land && land.air > 0.5, 'air ' + (land && land.air));
  assert.ok(car.airTotal > 0.5);
});
test('steering stays inside the road', () => {
  const stats = carStats(2, 1);
  const car = createCar(); launch(car, 30, stats);
  const ev = [];
  let maxX = 0;
  for (let i = 0; i < 180; i++) { stepCar(car, 1, DT, stats, [], ev); maxX = Math.max(maxX, car.x); }
  assert.ok(maxX <= 5.1 + 1e-9 && maxX > 4, 'x ' + maxX);
});
test('a run never lasts past 60 s', () => {
  const stats = carStats(7, 4);
  const car = createCar(); launch(car, 70, stats);
  const ev = run(car, stats, [], 200);
  assert.ok(car.time <= 60 + DT);
  assert.equal(ev.filter((e) => e.type === 'stop').length, 1);
});
test('the stepper clamps a 5 s gap to at most 4 steps', () => {
  let n = 0;
  const s = makeStepper(() => { n++; });
  assert.equal(s(5), 4);
  assert.equal(n, 4);
  assert.equal(s(DT), 1);
});
