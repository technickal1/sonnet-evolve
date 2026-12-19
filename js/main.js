import * as THREE from '../vendor/three.module.min.js';
import { newRun, stepRun, runBreakdown, startTier, upgradeCost, launcherSpeed, predictArc, FINISH, TIERS, MAX_TIER, MAX_LEVEL, hillH, hillSlope } from './sim.js';
import { loadSave, writeSave } from './save.js';
import { buildCars } from './cars.js';
import { World } from './world.js';
import { ui } from './ui.js';
import { input, initInput, pollInput, consumePressed, steerAxis } from './input.js';
import * as audio from './audio.js';
import { net, startHost, broadcast } from './net.js';

const params = new URLSearchParams(location.search);
const TV = params.has('tv') || (/Android/.test(navigator.userAgent) && !navigator.maxTouchPoints) || /CrKey|Chromecast|AFT|GoogleTV|Google TV|BRAVIA|SMART-TV|SmartTV|Android.*TV/i.test(navigator.userAgent);
if (TV) document.documentElement.classList.add('tv');
const COARSE = matchMedia('(pointer: coarse)').matches && !TV;
const save = loadSave();
audio.setEnabled(save.sound);

// ---------- renderer ----------
const canvas = document.getElementById('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !TV, powerPreference: 'high-performance' });
} catch (e) {
  ui.error('Sorry, this device cannot show 3D graphics (WebGL is off). Try Chrome or Safari.');
  throw e;
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 700);
scene.add(new THREE.HemisphereLight(0xffffff, 0x7fa86a, 1.05));
const sun = new THREE.DirectionalLight(0xfff4dd, 1.25); sun.position.set(40, 80, 30); scene.add(sun, sun.target);

let qualityScale = params.get('q') === 'low' ? 0.6 : 1;
const PIXEL_BUDGET = TV ? 0.9e6 : (COARSE ? 1.3e6 : 2.6e6);
function resize() {
  const w = innerWidth, h = innerHeight;
  const base = Math.min(devicePixelRatio || 1, Math.sqrt(PIXEL_BUDGET / (w * h)));
  renderer.setPixelRatio(Math.max(0.35, base * qualityScale));
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- world and car ----------
const world = new World(scene, { slots: TV ? 8 : 9, tv: TV });
const carSet = buildCars();
const rig = new THREE.Group(); rig.rotation.order = 'YXZ'; rig.add(carSet.root); scene.add(rig);
let carScale = 1, popT = 0, shake = 0, fovKick = 0, slowT = 0, pullBack = 0, latched = false, okT = 0, arcKey = -1, arcCache = null;

// ---------- state ----------
let phase = 'garage', run = null, armed = false, held = 0, power = 0, loft = 0.5, pull = 0, lastLoftInput = 0;
let aimT = 0, pausedFrom = null, endTimer = 0, clock = 0, lastNet = 0, engineOn = false;
const camPos = new THREE.Vector3(-8, 3.5, -6), camLook = new THREE.Vector3(0, 1.5, 0);
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

function showCar(tier) { carSet.show(tier); }
function prepWorld() {
  world.guide = save.runs < 2;           // first two runs: a coin line leads into the first EVOLVE gate
  world.reset(); world.setFinish(save.stage < FINISH.length ? FINISH[save.stage] : null);
}
function toGarage() {
  phase = 'garage'; run = null; latched = false; prepWorld(); world.slingVisible(true); pull = 0; world.setPull(0);
  showCar(startTier(save.car)); rig.position.set(0, 0, 0.4); rig.rotation.set(0, 0, 0); carSet.root.userData.shadow.position.y = 0.05;
  audio.engineStop(); engineOn = false;
  ui.show('garage'); ui.garage(save);
}
function toAim() {
  run = null;
  phase = 'aim'; armed = false; aimT = 0; held = 0; power = 0; loft = 0.5; pull = 0; latched = false; arcKey = -1; slowT = 0; pullBack = 0;
  prepWorld(); world.slingVisible(true); showCar(startTier(save.car));
  ui.show('aim'); audio.unlock();
}
function launch() {
  const carZ = 0.4 + pull * 5.5;
  run = newRun(save, power, loft); run.d = -carZ; run.coinsNow = 0; run._pd = run.d;
  world.setPreview(null, 0); world.setAir(predictArc(save, power, loft), run.d);
  phase = 'drive'; world.setPull(0); ui.show('drive'); ui.hud(run, save.best, TIERS[run.tier].name, run.v * 3.6, launcherSpeed(save.launcher) * 3.6);
  audio.sfx.launch(); audio.engineStart(); engineOn = true; shake = 0.5; fovKick = 1;
  world.burst(0, 1, -carZ + 2, 0xffffff, 30, 14);
}
function endRun() {
  phase = 'results'; audio.engineStop(); engineOn = false;
  const b = runBreakdown(run), newBest = run.d > save.best + 0.5 && run.d > 5;
  if (newBest) save.best = run.d;
  if (run.finished) save.stage = Math.min(FINISH.length, run.stage + 1);
  save.coins += b.total; save.runs++; save.totalDist += run.d; writeSave(save);
  ui.results({ d: run.d, c1: b.c1, c2: b.c2, c3: b.c3, c4: b.c4, total: b.total, best: save.best, newBest, title: run.finished ? `STAGE ${run.stage + 1} CLEARED!` : run.gates >= 3 ? 'WOW, WHAT A RUN!' : 'RUN COMPLETE' });
  ui.show('results'); audio.sfx.result(); armed = false;
}
function buy(kind) {
  const key = kind === 'coins' ? 'coins_lvl' : kind, lvl = save[key];
  if (lvl >= MAX_LEVEL) { audio.sfx.deny(); return; }
  const cost = upgradeCost(lvl);
  if (save.coins < cost) { audio.sfx.deny(); ui.toast('NEED MORE COINS', 'hit'); return; }
  save.coins -= cost; save[key] = lvl + 1; writeSave(save); audio.sfx.buy();
  if (kind === 'car' && startTier(save.car) > startTier(save.car - 1)) {
    ui.toast('NEW CAR!', 'evolve'); audio.sfx.evolve(); popT = 0.6; world.burst(0, 2, 0, 0xCC79A7, 40, 10);
  }
  showCar(startTier(save.car)); ui.garage(save);
}

ui.init({
  act(screen, id) {
    audio.unlock();
    if (screen === 'garage') {
      if (id === 'launch') { audio.sfx.tick(); toAim(); }
      else if (id === 'sound') { save.sound = !save.sound; audio.setEnabled(save.sound); writeSave(save); ui.garage(save); audio.sfx.tick(); }
      else buy(id);
    } else if (screen === 'results') { audio.sfx.tick(); if (id === 'again') toAim(); else toGarage(); }
    else if (screen === 'pause') { audio.sfx.tick(); if (id === 'resume') resume(); else toGarage(); }
  },
});
function pause() { if (phase !== 'drive') return; pausedFrom = phase; phase = 'pause'; ui.show('pause'); document.getElementById('hud').classList.remove('hidden'); audio.engineStop(); engineOn = false; }
function resume() { phase = 'drive'; ui.show('drive'); audio.engineStart(); engineOn = true; }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

initInput(document.getElementById('touch'), () => (phase === 'aim' ? 'aim' : 'drive'));
addEventListener('pointerdown', () => audio.unlock(), { once: false, passive: true });
addEventListener('keydown', () => audio.unlock(), { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') showFps = !showFps; if (e.key === 'm' || e.key === 'M') { save.sound = !save.sound; audio.setEnabled(save.sound); writeSave(save); } });

// phone controller host (big screens only)
const ctlUrl = location.host + location.pathname.replace(/[^/]*$/, '') + 'controller.html';
if (!COARSE || params.has('host')) startHost(() => ui.setCode(net, ctlUrl));
else document.getElementById('g-code').classList.add('hidden');

// ---------- per-frame ----------
function menuInput() {
  const p = input.pressed;
  if (p.left || p.up) { if (ui.move(-1)) audio.sfx.tick(); }
  if (p.right || p.down) { if (ui.move(1)) audio.sfx.tick(); }
  if (p.ok) ui.activate();
  if (p.back) {
    if (phase === 'results') toGarage(); else if (phase === 'pause') resume();
  }
}

function updateAim(dt) {
  if (input.pressed.back) { toGarage(); return; }
  aimT += dt;
  if (!armed && (!input.held.ok || aimT > 0.6)) armed = true;   // OK from the garage must be released first
  if (input.pressed.up || input.pressed.down) {
    loft = Math.max(0, Math.min(1, loft + (input.pressed.up ? 0.25 : -0.25))); audio.sfx.tick();
  }
  if (input.touchActive && input.device === 'touch') loft = Math.max(0, Math.min(1, 0.5 + input.touchDY * 0.5));
  if (armed) {
    // A quick tap of OK latches the pull (some TV remotes report long presses badly); the next OK press fires.
    if (input.pressed.ok) { if (latched && pull > 0.05) { latched = false; launch(); return; } okT = 0; }
    if (input.held.ok) okT += dt;
    if (input.released.ok && !latched && okT > 0 && okT < 0.35 && input.device !== 'touch') latched = true;
  }
  const pulling = armed && (input.held.ok || latched);
  if (pulling) {
    held += dt; pull = Math.min(1, pull + dt * 3);
    const ph = (held * 0.85) % 2; power = ph < 1 ? ph : 2 - ph;     // ping-pong 0..1
    if (Math.floor(held * 12) !== Math.floor((held - dt) * 12)) audio.sfx.pull(power);
  } else if (armed && pull > 0.05) { launch(); return; }
  else { pull = Math.max(0, pull - dt * 4); if (pull === 0) { held = 0; power = 0; } }
  const z = world.setPull(pull);
  rig.position.set(0, 0.1 + pull * 0.15, z); rig.rotation.set(pull * 0.05, 0, 0);
  // dotted arc: where this pull and loft would fly
  const pw = pull > 0.05 ? power : 1, key = Math.round(pw * 40) * 10 + Math.round(loft * 4);
  if (key !== arcKey) { arcKey = key; arcCache = predictArc(save, pw, loft); world.setPreview(arcCache, z); }
  ui.aim(power, loft, input.device, latched);
}

function updateDrive(dt) {
  if (input.pressed.back) { pause(); return; }
  const steer = steerAxis();
  let simDt = dt;
  if (slowT > 0) { slowT -= dt; simDt = dt * 0.4; }       // brief slow-motion after an EVOLVE gate
  const steps = Math.ceil(simDt / (1 / 60)), sdt = simDt / steps;
  const wasAir = run.air;
  for (let i = 0; i < steps && !run.ended; i++) {
    stepRun(run, sdt, steer);
    world.collide(run, cb);
  }
  if (!wasAir && run.air) { /* never happens: air only from launch */ }
  if (wasAir && !run.air) { audio.sfx.land(); shake = Math.max(shake, 0.25); world.burst(run.x, run.ground + 0.3, -run.d, 0xd9d2b8, 14, 8); }
  run.coinsNow = runBreakdown(run).total;
  if (run.justFinished) {
    run.justFinished = false; ui.toast(`FINISH LINE!\nSTAGE ${run.stage + 1} CLEARED`, 'evolve'); audio.sfx.evolve(); shake = 0.5; fovKick = 1;
    world.flashRing(run.x, run.ground + 3, -run.d - 2);
    for (const c of [0xF0E442, 0xCC79A7, 0x56B4E9]) world.burst(run.x, run.ground + 3, -run.d - 4, c, 26, 14);
  }
  if (save.runs < 2 && !run.guided && run.d > 80 && run.d < 140 && run.gates === 0) { run.guided = true; ui.toast('Steer into the EVOLVE gate!', 'coin'); }
  if (run.d > 70 && world.sling.visible) world.slingVisible(false);
  // car transform
  const y = run.ground + run.y;
  rig.position.set(run.x, y, -run.d);
  const pitchT = run.air ? Math.atan2(run.vy, Math.max(run.v, 1)) : Math.atan(run.slope);
  rig.rotation.x += (pitchT - rig.rotation.x) * Math.min(1, dt * 8);
  rig.rotation.y += ((-run.vx * 0.035) - rig.rotation.y) * Math.min(1, dt * 10);
  rig.rotation.z += ((-run.vx * 0.02) - rig.rotation.z) * Math.min(1, dt * 8);
  carSet.root.userData.shadow.position.y = -run.y + 0.07;
  const cur = carSet.cars[carSet.current];
  if (cur && cur.userData.wheels) for (const w of cur.userData.wheels) w.rotation.x -= run.v * dt / 0.5;
  if (cur && cur.userData.flame) { const f = 1.6 + Math.sin(clock * 40) * 0.4 + run.v * 0.01; cur.userData.flame.scale.set(0.6, f, 0.6); cur.userData.flame.position.z = 3.5 + f * 0.5; }
  // off-road dust
  if (run.offRoad && run.v > 8 && Math.random() < 0.5) world.burst(run.x, run.ground + 0.2, -run.d + 1.5, 0x9c8a5a, 2, 4);
  ui.hud(run, save.best, TIERS[run.tier].name, run.v * 3.6, launcherSpeed(save.launcher) * 3.6 * 1.15, nextText());
  audio.engineUpdate(run.v, !run.air);
  if (run.ended) endRun();
}

function nextText() {
  const parts = [];
  if (run.tier < MAX_TIER) {
    let best = 1e9; for (const g of world.gates) if (!g.passed && g.index >= 0 && g.d > run.d) best = Math.min(best, g.d);
    if (best < 1e9) parts.push(`EVOLVE ${Math.ceil((best - run.d) / 10) * 10} m`);
  }
  if (run.finishD != null && !run.finished) parts.push(`FINISH ${Math.max(0, Math.ceil((run.finishD - run.d) / 10) * 10)} m`);
  return parts.join('   \u00B7   ');
}
const cb = {
  ring(x, y, z) { run.pickups += 10; run.skyRing++; audio.sfx.evolve(); shake = 0.3; world.burst(x, y, z, 0xF0E442, 30, 12); world.flashRing(x, y, z); ui.toast('SKY RING! +20', 'coin'); },
  ramp(x, y, z) {
    run.air = true; run.vy = 0.22 * run.v; run.y = Math.max(run.y, 0.9); run.jumps++; shake = 0.3; fovKick = 0.6;
    audio.sfx.boost(); ui.toast('JUMP!', 'boost'); world.burst(x, y, z, 0xE69F00, 14, 8);
  },
  coin(x, y, z) { run.pickups++; audio.sfx.coin(); world.burst(x, y, z, 0xF0E442, 5, 5); },
  hit(x, y, z) { run.v *= 0.78; run.vx += (run.x > x ? 1 : -1) * 6; run.hits++; shake = 0.7; audio.sfx.hit(); world.burst(x, y, z, 0xD55E00, 18, 9); ui.toast('BUMP!', 'hit'); },
  pad(x, y, z) { run.v += 14 + run.v * 0.12; run.boosts++; fovKick = 1; shake = 0.2; audio.sfx.boost(); ui.toast('BOOST!', 'boost'); world.burst(x, y + 0.5, z, 0x56B4E9, 16, 8); },
  gate(ok) {
    if (!ok) { ui.toast('MISSED THE GATE', 'hit'); return; }
    run.gates++; run.v += 8; fovKick = 1; slowT = 0.3; pullBack = 1; world.flashRing(run.x, run.ground + 2, -run.d);
    if (run.tier < MAX_TIER) {
      run.tier++; showCar(run.tier); popT = 0.5; audio.sfx.evolve(); ui.toast('EVOLVE!\n' + TIERS[run.tier].name, 'evolve');
      world.burst(run.x, run.ground + 2, -run.d, 0xCC79A7, 50, 12);
    } else { audio.sfx.evolve(); ui.toast('MAX EVOLVED! +10', 'evolve'); world.burst(run.x, run.ground + 2, -run.d, 0xF0E442, 40, 12); }
  },
};

let lock30 = false, skipFlip = false, skipAcc = 0, slowSec = 0, lockSec = 0;
let last = performance.now(), fpsAcc = 0, fpsN = 0, lowW = 0, highW = 0, showFps = params.has('fps'), fpsText = '';
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt > 0.1) dt = 0.1; if (dt <= 0) return;
  // TV frame lock: an uneven 35 to 50 fps judders worse than a steady 30, so render every second frame instead
  if (lock30) { skipFlip = !skipFlip; if (skipFlip) { skipAcc += dt; return; } dt = Math.min(0.1, dt + skipAcc); skipAcc = 0; }
  clock += dt;
  pollInput();
  if (phase === 'garage' || phase === 'results' || phase === 'pause') menuInput();
  else if (phase === 'aim') updateAim(dt);
  else if (phase === 'drive') updateDrive(dt);
  consumePressed();

  // car pop animation (evolve)
  if (popT > 0) { popT -= dt; carScale = 1 + Math.sin(Math.max(0, popT) / 0.5 * Math.PI) * 0.35; } else carScale = 1;
  rig.scale.setScalar(carScale);

  // camera
  const carD = run ? run.d : 0, carZ = rig.position.z;
  let fov = 62;
  const asp = camera.aspect, k = asp < 1.3 ? 1 + (1.3 - asp) * 1.1 : 1;   // pull the camera back on tall screens
  if (phase === 'drive' || phase === 'pause' || phase === 'results') {
    const v = run ? run.v : 0;
    pullBack = Math.max(0, pullBack - dt * 1.4);
    const cx = rig.position.x * 0.8, cy = rig.position.y + (4.0 + Math.min(2.5, v * 0.015)) * k, cz = carZ + (9.5 + Math.min(5, v * 0.05) + pullBack * 3.5) * k;
    tmp.set(cx, cy, cz); camPos.lerp(tmp, 1 - Math.exp(-dt * 6.5));
    const gnd = hillH(-camPos.z) + 2.0; if (camPos.y < gnd) camPos.y = gnd;
    tmp2.set(rig.position.x * 0.9, rig.position.y + 1.8, carZ - 14); camLook.lerp(tmp2, 1 - Math.exp(-dt * 8));
    fovKick = Math.max(0, fovKick - dt * 1.5);
    fov = 62 + Math.min(20, v * 0.18) + fovKick * 6;
  } else if (phase === 'aim') {
    tmp.set(0, (3.4 + pull * 0.3) * k, carZ + (8.5 + pull * 1.5) * k); camPos.lerp(tmp, 1 - Math.exp(-dt * 5));
    tmp2.set(0, 0.2, carZ - 9); camLook.lerp(tmp2, 1 - Math.exp(-dt * 6));
  } else {
    const a = 0.55 + 0.3 * Math.sin(clock * 0.35);
    tmp.set(-Math.sin(a) * 11 * k, 3.6 * k, 0.4 + Math.cos(a) * 11 * k); camPos.lerp(tmp, 1 - Math.exp(-dt * 3));
    tmp2.set(-2.4, -0.4, -0.6); camLook.lerp(tmp2, 1 - Math.exp(-dt * 5));
  }
  camera.position.copy(camPos);
  if (shake > 0) { shake = Math.max(0, shake - dt * 2.2); camera.position.x += (Math.random() - 0.5) * shake * 0.6; camera.position.y += (Math.random() - 0.5) * shake * 0.6; }
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
  sun.position.set(rig.position.x + 40, 80, rig.position.z + 30); sun.target.position.copy(rig.position);

  world.update(Math.max(0, carD), carZ, dt, clock);
  renderer.render(scene, camera);

  // fps governor
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 1) {
    const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    if (TV && clock > 4 && phase !== 'pause') {
      if (!lock30) { if (fps < 55) { if (++slowSec >= 3) { lock30 = true; lockSec = 0; slowSec = 0; } } else slowSec = 0; }
      else if (++lockSec >= 30) { lock30 = false; skipAcc = 0; slowSec = 0; }       // try 60 again after 30 calm seconds
    }
    const loF = lock30 ? 22 : 26, hiF = lock30 ? 27.5 : 52;
    if (clock < 4 || phase === 'pause') { lowW = 0; highW = 0; }          // skip shader-compile warm-up
    else if (fps < loF) { lowW++; highW = 0; } else if (fps > hiF) { highW++; lowW = 0; } else { lowW = 0; highW = 0; }
    if (lowW >= 2 && qualityScale > 0.45) { qualityScale *= 0.85; resize(); lowW = 0; }
    if (highW >= 8 && qualityScale < 1) { qualityScale = Math.min(1, qualityScale * 1.1); resize(); highW = 0; }
    fpsText = `${fps.toFixed(0)} fps${lock30 ? ' (30 lock)' : ''}  scale ${qualityScale.toFixed(2)}  px ${renderer.getPixelRatio().toFixed(2)}\ncalls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}  ${TV ? 'TV' : COARSE ? 'touch' : 'desktop'}`;
    window.__fps = fps; window.__stats = { fps, lock30, scale: qualityScale, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, phase };
  }
  if (showFps) ui.fps(fpsText); else document.getElementById('fps').classList.add('hidden');

  // tell connected phones what is going on, a few times a second
  if (net.phones && now - lastNet > 250) { lastNet = now; broadcast({ k: 'st', p: phase, c: save.coins, d: run ? Math.floor(run.d) : 0 }); }
}

toGarage();
requestAnimationFrame((t) => { last = t; frame(t); });
window.__game = { get phase() { return phase; }, get run() { return run; }, save, input, world, toAim, toGarage, scene, camera, renderer };
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
