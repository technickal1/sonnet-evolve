// The state machine that ties everything together (sections 1, 6, 7).
import * as THREE from 'three';
import { TUNING, TIERS, PALETTE } from './config.js';
import { launchSpeed, launchMultiplier, carStats, upgradeCost, canBuy, applyPurchase, runPayout, coinsPerMeter } from './economy.js';
import { createCar, launch, stepCar, makeStepper } from './physics.js';
import { defaultSave, sanitize, storeSave } from './save.js';
import { buildCar } from './render/cars.js';

const L = TUNING.launch;
const DT = TUNING.physics.dt;
const REMOTE = { pid: 'remote', name: 'Remote', color: PALETTE.players[0], shape: 'circle' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const kmh = (ms) => Math.round(ms * 3.6);
const tri = (u) => (u < 0.5 ? 2 * u : 2 - 2 * u);

export function createGame({ R, world, cam, fx, ui, input, audio, storage, save: initialSave, dev, materials }) {
  let save = initialSave || defaultSave();
  let state = 'title';
  let net = null;
  let players = [REMOTE];
  let driverIdx = 0;
  const car = createCar();
  const camAnchor = { x: 0, y: 0, z: -1, v: 0 };
  let stats = carStats(save.tier, save.carLevel);
  const models = [];
  let model = null, modelTier = -1;
  let spin = 0, spinRate = 0.6, rise = 1;
  let seedCounter = 0;
  let aim = { phase: 0, t: 0, p: 0, hintShown: false };
  let run = null, resultsT = 0, results = null, evo = null;
  let stepper = null;
  const events = [];
  let items = [];
  let hudT = 0, exhaustT = 0, buzzQ = [];
  let lastPhoneState = '';
  let cheerAt = new Map();
  let lastCheer = 0;
  const tmp = new THREE.Vector3();

  // ---------- helpers ----------
  const nextSeed = () => (dev.seed !== null && !Number.isNaN(dev.seed) ? dev.seed : ((Math.random() * 1e9) | 0) + 1 + seedCounter++);
  const driver = () => players[driverIdx % players.length] || REMOTE;
  function persist() { if (storage) storeSave(storage, save); }
  function showCar(tier) {
    if (modelTier === tier && model) return;
    if (model) R.scene.remove(model.group);
    if (!models[tier]) models[tier] = buildCar(tier, materials);
    model = models[tier]; modelTier = tier;
    R.scene.add(model.group);
  }
  function placeCar(x, y, z, yaw, pitch) {
    model.group.position.set(x, y, z);
    model.group.rotation.y = yaw;
    model.setPitch(pitch);
  }
  function setScreen(s) { state = s; R.noteScreenChange(); pushPhoneState(); }
  function buzz(ms) { if (net && net.buzz) net.buzz(driver().pid, ms); }

  // ---------- garage ----------
  function garageData() {
    const costs = { launcher: upgradeCost('launcher', save), coins: upgradeCost('coins', save), car: upgradeCost('car', save), evolve: upgradeCost('evolve', save) };
    const l2 = Math.min(30, save.launcher + 1);
    const cpm = coinsPerMeter(save.coinLevel), cpm2 = coinsPerMeter(Math.min(30, save.coinLevel + 1));
    const evolve = save.carLevel >= 4 && save.tier < 7;
    const t = TIERS[save.tier];
    const s1 = carStats(save.tier, save.carLevel), s2 = carStats(save.tier, Math.min(4, save.carLevel + 1));
    const carEffect = save.carLevel >= 4 ? 'Fully upgraded' : (t.top > 0 ? `Top speed ${kmh(s1.top)} → ${kmh(s2.top)} km/h` : 'Slipperier wheels');
    const d = driver();
    return {
      carName: t.name, tier: save.tier, carLevel: save.carLevel, coins: save.coins,
      nextName: save.tier < 7 ? TIERS[save.tier + 1].name : '', maxed: save.tier >= 7 && save.carLevel >= 4,
      cards: {
        launcher: { level: save.launcher, max: costs.launcher === null, cost: costs.launcher, canBuy: canBuy('launcher', save), effect: costs.launcher === null ? 'Max launch speed' : `Launch ${Math.round(launchSpeed(save.launcher))} → ${Math.round(launchSpeed(l2))} m/s` },
        car: { level: save.carLevel, evolve, max: !evolve && costs.car === null, cost: evolve ? costs.evolve : costs.car, canBuy: canBuy(evolve ? 'evolve' : 'car', save), effect: carEffect },
        coins: { level: save.coinLevel, max: costs.coins === null, cost: costs.coins, canBuy: canBuy('coins', save), effect: costs.coins === null ? 'Max coins' : `Coins ${cpm.toFixed(2)} → ${cpm2.toFixed(2)} per m` },
      },
      driver: d, players, room: net ? net.roomInfo() : null, tip: save.runs === 0, touch: dev.touch,
    };
  }
  function enterGarage(fresh = true) {
    setScreen('garage');
    showCar(save.tier);
    stats = carStats(save.tier, save.carLevel);
    spin = 0; spinRate = 0.6; rise = 1;
    world.setGarage(true); world.hideShadow(); world.setBandRest();
    cam.mode('garage'); cam.snap(camAnchor);
    if (fresh) { world.reset(nextSeed(), save.best); }
    input.setTouchMode('none');
    ui.setMuted(save.muted);
    ui.show('garage', garageData());
    fx.trail(false);
  }
  function refreshGarage() { ui.update('garage', garageData()); pushPhoneState(); }
  function garageAct(act) {
    if (act === 'go') { audio.play('tick'); return startAim(); }
    if (act === 'mute') return toggleMute();
    if (!act.startsWith('buy-')) return;
    let kind = act.slice(4);
    if (kind === 'car' && save.carLevel >= 4) kind = 'evolve';
    if (canBuy(kind, save)) {
      save = applyPurchase(save, kind);
      persist();
      audio.play('buy');
      if (kind === 'evolve') return startEvolve();
      stats = carStats(save.tier, save.carLevel);
      refreshGarage();
    } else { audio.play('deny'); ui.bump(act); }
  }

  // ---------- aim ----------
  function startAim() {
    aim = { phase: 0, t: 0, p: 0, hintShown: false };
    setScreen('aim');
    showCar(save.tier);
    world.reset(nextSeed(), save.best);
    world.setGarage(false); world.setBandRest();
    camAnchor.z = -1;
    placeCar(0, 0, -1, 0, 0);
    cam.mode('aim');
    input.setTouchMode('tap');
    ui.show('aim', { touch: dev.touch });
    ui.aimMessage(dev.touch ? 'Tap to pull' : 'Press OK to pull');
    ui.setMeter(0);
    audio.engine(0, 0);
  }
  function aimPress() {
    if (aim.phase === 0) {
      aim.phase = 1; aim.t = 0;
      ui.aimMessage(dev.touch ? 'Tap to let go!' : 'Press OK to let go!');
      audio.play('stretch');
      pushPhoneState();
    } else fire(aim.p);
  }
  function fire(p) {
    const { mult, perfect } = launchMultiplier(p);
    const v0 = launchSpeed(save.launcher) * mult;
    stats = carStats(save.tier, save.carLevel);
    const pull = L.maxPull * p;
    startRun(v0, -1 - pull, perfect);
  }
  function startRun(v0, z0, perfect) {
    launch(car, v0, stats, z0);
    run = { pickups: 0, streak: 0, perfect, gate: false, airShown: 0, time: 0, hits: 0, newBestShown: false, bestAtStart: save.best };
    setScreen('run');
    stepper = makeStepper((h) => stepCar(car, input.steer, h, stats, items, events));
    cam.mode('chase');
    world.setGarage(false);
    input.setTouchMode('steer');
    ui.show('run', { driver: driver(), touch: dev.touch, hasEngine: stats.thrust > 0 });
    hudT = 1; exhaustT = 0;
    audio.play('twang');
    world.setBandFollow(car.z);
    if (perfect) {
      fx.trail(true); setTimeout(() => fx.trail(false), 2000);
      tmp.set(0, 1.5, car.z + 1); fx.burst('sparkle', tmp);
      ui.toast('PERFECT!', 'perfect'); audio.play('perfect'); buzz([30, 30, 30]);
    }
  }
  function meterAt(t) { return tri((t / L.meterPeriod) % 1); }

  // ---------- run ----------
  function liveCoins() {
    return runPayout({ distance: Math.max(0, car.z), pickups: run.pickups, airSeconds: car.airTotal, coinLevel: save.coinLevel, tier: save.tier }).total;
  }
  function updateRun(dt) {
    run.time += dt;
    events.length = 0;
    items = world.itemsNear(car.z - 1, car.z + car.v * 0.12 + 4);
    stepper(dt);
    let stopped = false;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.type === 'coin') {
        run.pickups++; run.streak++;
        const it = world.removeItem(e.id, 'collect');
        if (it) { tmp.set(it.x, 1.15, it.z); fx.burst('coin', tmp); }
        audio.play('coin', { streak: run.streak }); buzz(10);
      } else if (e.type === 'boost') {
        cam.kickFov(6, 0.4); ui.boostFlash(); audio.play('boost');
      } else if (e.type === 'ramp') {
        audio.play('jump');
      } else if (e.type === 'land') {
        tmp.set(car.x, 0.1, car.z); fx.burst('dust', tmp); audio.play('land');
        if (e.hard || e.air > 0.8) cam.shake(0.15, 0.2);
        if (e.air >= 0.5) ui.toast(`AIR ${e.air.toFixed(1)}s!`, 'air');
      } else if (e.type === 'hit') {
        const it = world.removeItem(e.id, 'knock');
        if (it) { tmp.set(it.x, 0.8, it.z); fx.burst('straw', tmp); }
        cam.shake(0.25, 0.25); audio.play('bonk'); ui.toast('BONK!', 'bonk'); buzz(60); run.hits++; run.streak = 0;
      } else if (e.type === 'stop') stopped = true;
    }
    // BEST gate
    const gz = world.gateZ();
    if (gz > 0 && !run.gate && car.z > gz) {
      run.gate = true;
      tmp.set(car.x, 4, car.z + 3); fx.burst('confetti', tmp);
      ui.toast('NEW BEST!', 'best'); audio.play('cheer');
    }
    // visuals
    const yaw = clamp(car.vx * 0.05, -0.35, 0.35);
    const pitch = car.airborne ? clamp(car.vy * 0.03, -0.45, 0.45) : 0;
    placeCar(car.x, car.y, car.z, yaw, pitch);
    model.wheelSpin(car.v / 0.4, dt); model.setSteer(input.steer);
    if (model.flame) model.flame.scale.set(1, 1, (stats.thrust > 0 && car.fuel > 0 ? 0.8 + Math.random() * 0.5 : 0.05));
    world.setShadow(car.x, car.y, car.z, 1.0, 1.7); world.setBandFollow(car.z);
    fx.follow(car);
    if (stats.thrust > 0 && car.fuel > 0 && car.v < stats.top) {
      exhaustT += dt;
      if (exhaustT > 0.06) { exhaustT = 0; tmp.copy(model.exhaustPoint).applyMatrix4(model.group.matrixWorld); fx.burst('exhaust', tmp); }
    }
    audio.engine(clamp(car.v / 80, 0, 1), stats.thrust > 0 && car.fuel > 0 ? 1 : 0.15);
    camAnchor.x = car.x; camAnchor.z = car.z; camAnchor.y = car.y; camAnchor.v = car.v;
    hudT += dt;
    if (hudT >= 0.1) {
      hudT = 0;
      ui.hud({ distance: Math.max(0, car.z), kmh: car.v * 3.6, coins: liveCoins(), fuel: stats.fuel > 0 ? clamp(car.fuel / stats.fuel, 0, 1) : 0, best: save.best });
    }
    if (stopped) endRun();
  }
  function endRun(abandon = false) {
    const distance = Math.max(0, car.z);
    const pay = runPayout({ distance, pickups: run.pickups, airSeconds: car.airTotal, coinLevel: save.coinLevel, tier: save.tier });
    const newBest = distance > save.best && distance > 10;
    save = { ...save, coins: save.coins + pay.total, runs: save.runs + 1, best: newBest ? Math.floor(distance) : save.best };
    persist();
    fx.trail(false); audio.engine(0, 0);
    input.setTouchMode('tap');
    results = { distance, pay, newBest };
    if (abandon) { ui.toast(`+${pay.total} coins`, 'good'); advanceDriver(); return enterGarage(); }
    setScreen('results'); resultsT = 0;
    ui.show('results', { newBest, touch: dev.touch });
    if (newBest) { tmp.set(car.x, 3, car.z + 4); fx.burst('confetti', tmp); audio.play('cheer'); }
  }
  function resultsStep(dt) {
    resultsT += dt;
    const k = (a, b) => clamp((resultsT - a) / (b - a), 0, 1);
    const e = results;
    ui.resultsStep({ distance: e.distance * k(0.1, 0.9), dc: e.pay.distanceCoins * k(0.5, 1.1), pc: e.pay.pickupCoins * k(0.7, 1.2), ac: e.pay.airCoins * k(0.9, 1.3), total: e.pay.total * k(1.0, 1.6) });
  }
  function leaveResults() {
    if (resultsT < 1.7) { resultsT = 1.7; resultsStep(0); return; }
    advanceDriver();
    enterGarage();
  }
  function advanceDriver() {
    const old = driver();
    driverIdx = (driverIdx + 1) % players.length;
    if (old.pid !== driver().pid) input.clearRemote(old.pid);
  }

  // ---------- evolve ----------
  function startEvolve() {
    setScreen('evolve');
    const oldT = save.tier - 1, newT = save.tier;
    const o = carStats(oldT, 4), n = carStats(newT, 1);
    const stat = [
      { label: 'TOP SPEED', from: o.top > 0 ? kmh(o.top) + ' km/h' : 'none', to: kmh(n.top) + ' km/h' },
      { label: 'ENGINE', from: o.thrust > 0 ? o.thrust.toFixed(0) : 'none', to: n.thrust.toFixed(0) },
      { label: 'GRIP', from: o.grip.toFixed(1), to: n.grip.toFixed(1) },
    ];
    evo = { t: 0, swapped: false, oldT, newT };
    showCar(oldT);
    spinRate = 2.0;
    cam.mode('evolve');
    world.setGarage(true); world.hideShadow();
    ui.show('evolve', { name: TIERS[newT].name, stats: stat, touch: dev.touch });
    ui.evolveReveal(false);
    audio.play('stretch');
  }
  function evolveStep(dt) {
    evo.t += dt;
    spinRate = evo.swapped ? 1.0 : 2.0 + evo.t * 4;
    if (!evo.swapped && evo.t > 1.3) {
      evo.swapped = true;
      showCar(evo.newT); rise = 0;
      ui.flash(); ui.evolveReveal(true);
      tmp.set(0, 1.4, -1); fx.burst('sparkle', tmp); fx.burst('confetti', tmp);
      audio.play('fanfare');
    }
    if (evo.swapped && rise < 1) rise = Math.min(1, rise + dt / 0.8);
    if (evo.t > 7) leaveEvolve();
  }
  function leaveEvolve() {
    if (!evo.swapped) { evo.t = 1.31; evolveStep(0); }
    evo = null;
    enterGarage(false);
  }

  // ---------- pause ----------
  function pauseRun() {
    if (state !== 'run') return;
    setScreen('pause');
    input.setTouchMode('none'); input.reset();
    audio.suspend(); audio.engine(0, 0);
    ui.show('pause', {});
  }
  function resumeRun() {
    if (state !== 'pause') return;
    setScreen('run');
    stepper = makeStepper((h) => stepCar(car, input.steer, h, stats, items, events));
    input.setTouchMode('steer');
    audio.resume();
    ui.show('run', { driver: driver(), touch: dev.touch, hasEngine: stats.thrust > 0 });
    hudT = 1;
  }

  // ---------- input ----------
  function toggleMute() { save = { ...save, muted: !save.muted }; audio.setMuted(save.muted); ui.setMuted(save.muted); persist(); }
  function handle(action) {
    audio.unlock();
    if (action === 'mute') return toggleMute();
    switch (state) {
      case 'title': if (action === 'ok' || action === 'go') enterGarage(false); break;
      case 'garage':
        if (action === 'ok') { const a = ui.activate(); if (a) garageAct(a); }
        else if (action === 'left' || action === 'right' || action === 'up' || action === 'down') { if (ui.move(action)) audio.play('tick'); }
        else if (action === 'go' || action.startsWith('buy-')) garageAct(action);
        break;
      case 'aim':
        if (action === 'ok' || action === 'go') aimPress();
        else if (action === 'back') enterGarage(false);
        break;
      case 'run': if (action === 'back' || action === 'pause') pauseRun(); break;
      case 'results': if (action === 'ok' || action === 'results-ok') leaveResults(); break;
      case 'evolve': if ((action === 'ok' || action === 'evolve-ok') && evo && evo.t > 1) leaveEvolve(); break;
      case 'pause':
        if (action === 'ok') { const a = ui.activate(); if (a === 'resume') resumeRun(); else if (a === 'to-garage') abandonRun(); }
        else if (action === 'resume' || action === 'back') resumeRun();
        else if (action === 'to-garage') abandonRun();
        else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') ui.move(action);
        break;
      default: break;
    }
  }
  function abandonRun() { endRun(true); }
  ui.onAction((act) => {
    audio.unlock();
    if (act === 'mute') return toggleMute();
    if (state === 'title') return handle('ok');
    handle(act);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { audio.suspend(); if (state === 'run') pauseRun(); }
    else if (state !== 'pause') audio.resume();
  });

  // ---------- phones ----------
  function phoneMsg() {
    const evolve = save.carLevel >= 4 && save.tier < 7;
    return {
      t: 'state', screen: state, driver: { pid: driver().pid, name: driver().name, color: driver().color, shape: driver().shape },
      coins: save.coins, canEvolve: evolve, carName: TIERS[save.tier].name, aim: aim.phase,
      costs: { launcher: upgradeCost('launcher', save), car: evolve ? upgradeCost('evolve', save) : upgradeCost('car', save), coins: upgradeCost('coins', save) },
      next: players[(driverIdx + 1) % players.length].name,
    };
  }
  function pushPhoneState() {
    if (!net) return;
    const msg = phoneMsg();
    const s = JSON.stringify(msg);
    if (s !== lastPhoneState) { lastPhoneState = s; net.broadcast(msg); }
  }
  function onPlayers(list) {
    const cur = driver().pid;
    players = [REMOTE, ...list.map((p) => ({ pid: p.pid, name: p.name, color: p.color, shape: p.shape }))];
    const i = players.findIndex((p) => p.pid === cur);
    driverIdx = i >= 0 ? i : 0;
    if (state === 'garage') refreshGarage();
    pushPhoneState();
  }
  function onNetMsg(pid, msg) {
    // A phone that says hello again (reload, dropped link) must get the current screen, even though the player list did not change.
    if (msg.t === 'hello') { if (net) net.send(pid, phoneMsg()); return; }
    if (msg.t === 'btn') {
      if (msg.b === 'cheer') return cheer(pid);
      if (pid === driver().pid) input.pushRemote(pid, msg.b);
    } else if (msg.t === 'steer' && pid === driver().pid) input.setRemoteSteer(pid, msg.s);
  }
  function cheer(pid) {
    const now = performance.now();
    if (now - (cheerAt.get(pid) || 0) < 1000) return;
    cheerAt.set(pid, now); lastCheer = now;
    const p = players.find((x) => x.pid === pid);
    const base = state === 'run' ? car : camAnchor;
    tmp.set(base.x, 3, (state === 'run' ? base.z + 6 : -1)); fx.burst('confetti', tmp, p ? p.color : null);
    audio.play('cheer');
  }

  // ---------- main update ----------
  function update(dt) {
    input.update(performance.now());
    for (const a of input.drain()) handle(a.action);
    switch (state) {
      case 'title': case 'garage':
        spin += spinRate * dt;
        showCar(save.tier);
        placeCar(0, 0.2, -1, spin, 0);
        model.wheelSpin(1.5, dt); model.setSteer(0);
        if (model.flame) model.flame.scale.set(1, 1, 0.05);
        break;
      case 'aim': {
        showCar(save.tier);
        let p = 0;
        if (aim.phase === 1) {
          aim.t += dt; aim.p = p = meterAt(aim.t);
          ui.setMeter(p);
          if (aim.t > 8 && !aim.hintShown) { aim.hintShown = true; ui.aimHint(true); }
        }
        const pull = L.maxPull * p;
        placeCar(0, 0, -1 - pull, 0, 0);
        camAnchor.z = -1 - pull;
        world.setAimStretch(pull);
        world.setShadow(0, 0, -1 - pull, 1.0, 1.7);
        break;
      }
      case 'run': updateRun(dt); break;
      case 'results':
        resultsStep(dt);
        break;
      case 'evolve': {
        evolveStep(dt);
        if (!evo) break;
        spin += spinRate * dt;
        const s = evo.swapped ? 0.6 + 0.4 * Math.min(1, rise * 1.3) : 1;
        placeCar(0, 0.2 - (1 - rise) * 2.5, -1, spin, 0);
        model.group.scale.setScalar(s);
        break;
      }
      case 'pause': break;
      default: break;
    }
    if (state !== 'evolve' && model && model.group.scale.x !== 1) model.group.scale.setScalar(1);
    model && model.group.updateMatrixWorld();
    world.update(state === 'run' || state === 'pause' ? car.z : (state === 'results' ? car.z : 0), dt);
    cam.update(state === 'run' || state === 'results' || state === 'pause' ? car : camAnchor, dt);
    fx.update(dt);
  }

  // ---------- boot ----------
  function boot() {
    audio.setMuted(save.muted);
    ui.setMuted(save.muted);
    world.reset(nextSeed(), save.best);
    showCar(save.tier);
    cam.snap(camAnchor);
    world.setGarage(true); world.hideShadow();
    setScreen('title');
    input.setTouchMode('tap');
    ui.show('title', { touch: dev.touch, room: net ? net.roomInfo() : null });
  }
  function titleRoom() { if (state === 'title') ui.update('title', { touch: dev.touch, room: net ? net.roomInfo() : null }); if (state === 'garage') refreshGarage(); }

  const api = {
    update, boot, titleRoom,
    attachNet(host) { net = host; },
    onPlayers, onNetMsg, pushPhoneState,
    save: () => save,
    setSave(o) { save = sanitize(o); stats = carStats(save.tier, save.carLevel); persist(); if (state === 'garage') { showCar(save.tier); refreshGarage(); } },
    state() {
      return {
        state, meter: aim.phase === 1 ? aim.p : 0, aimPhase: aim.phase,
        x: car.x, y: car.y, z: car.z, v: car.v, time: car.time, airborne: car.airborne,
        coins: save.coins, tier: save.tier, carLevel: save.carLevel, best: save.best, runs: save.runs,
        steer: input.steer, driver: driver().name, players: players.length,
        perfect: !!(run && run.perfect), pickups: run ? run.pickups : 0,
        results: results ? { distance: results.distance, total: results.pay.total, newBest: results.newBest } : null,
        carName: TIERS[save.tier].name, fxTotal: fx.counts.total, fxConfetti: fx.counts.confetti || 0,
      };
    },
    devRun({ v0 = 40, seed } = {}) {
      if (seed !== undefined) dev.seed = seed;
      startAim();
      stats = carStats(save.tier, save.carLevel);
      startRun(v0, -1, false);
    },
    jumpTo(s) { if (s === 'garage') enterGarage(); else if (s === 'aim') startAim(); },
  };
  return api;
}
