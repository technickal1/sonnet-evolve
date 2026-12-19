// Car state and fixed-step physics (pure). Section 4.
import { TUNING } from './config.js';

const P = TUNING.physics;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createCar() {
  return { x: 0, y: 0, z: 0, v: 0, vx: 0, vy: 0, fuel: 0, airborne: false, airTime: 0, airTotal: 0, time: 0, stopped: false };
}
export function launch(car, v0, stats, z0 = 0) {
  car.x = 0; car.y = 0; car.z = z0; car.v = v0; car.vx = 0; car.vy = 0;
  car.fuel = stats.fuel; car.airborne = false; car.airTime = 0; car.airTotal = 0; car.time = 0; car.stopped = false;
}

export function stepCar(car, steer, dt, stats, items, events) {
  if (car.stopped) return;
  car.time += dt;
  // Engine and longitudinal acceleration.
  let engine = false;
  if (car.fuel > 0 && stats.thrust > 0) {
    car.fuel -= dt;
    if (car.v < stats.top) engine = true;
  }
  let a;
  if (engine) a = stats.thrust;
  else if (car.airborne) a = -stats.drag * car.v * car.v;
  else a = -stats.roll - stats.drag * car.v * car.v;
  const zBefore = car.z;
  car.v = clamp(car.v + a * dt, 0, P.vmax);
  car.z += car.v * dt;

  // Vertical motion.
  if (car.airborne) {
    car.vy -= P.gravity * dt;
    car.y += car.vy * dt;
    car.airTime += dt; car.airTotal += dt;
    if (car.y <= 0) {
      events.push({ type: 'land', air: car.airTime, hard: car.vy < -9 });
      car.y = 0; car.vy = 0; car.airborne = false; car.airTime = 0;
    }
  }

  // Steering.
  const grip = car.airborne ? stats.grip * P.airGrip : stats.grip;
  const target = clamp(steer, -1, 1) * grip;
  car.vx += (target - car.vx) * (1 - Math.exp(-P.steerEase * dt));
  car.x += car.vx * dt;
  const lim = P.roadHalf - P.carHalf;
  if (car.x > lim) { car.x = lim; car.vx = 0; } else if (car.x < -lim) { car.x = -lim; car.vx = 0; }

  // Pickups, swept over (zBefore, z].
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.taken || it.z <= zBefore || it.z > car.z) continue;
    if (Math.abs(car.x - it.x) >= it.w / 2 + P.carHalf) continue;
    if (it.kind === 'coin') {
      if (car.y < P.coinMaxY) { it.taken = true; events.push({ type: 'coin', id: it.id }); }
    } else if (!car.airborne) {
      if (it.kind === 'boost') { car.v = Math.min(P.vmax, car.v + P.boostV); events.push({ type: 'boost', id: it.id }); }
      else if (it.kind === 'ramp') {
        car.vy = Math.min(car.v * P.rampK, P.rampMaxVy); car.airborne = true; car.airTime = 0;
        events.push({ type: 'ramp', id: it.id });
      } else if (it.kind === 'obstacle') {
        car.v *= P.obstacleKeep; it.taken = true; events.push({ type: 'hit', id: it.id });
      }
    }
  }

  // Run end.
  if (car.time >= P.maxRun) { car.stopped = true; events.push({ type: 'stop' }); }
  else if (!car.airborne && car.fuel <= 0 && car.v < P.stopV) { car.stopped = true; events.push({ type: 'stop' }); }
}

// Fixed-timestep accumulator. Clamps the frame gap (hidden tab, screensaver).
export function makeStepper(stepFn, fixedDt = P.dt, maxSteps = P.maxSteps) {
  let acc = 0;
  return function (frameDt) {
    acc += Math.min(Math.max(frameDt, 0), P.maxFrame);
    let n = 0;
    while (acc >= fixedDt && n < maxSteps) { stepFn(fixedDt); acc -= fixedDt; n++; }
    if (acc >= fixedDt) acc = 0; // drop the backlog instead of spiralling
    return n;
  };
}
