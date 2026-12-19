// DOM menus and HUD. Focus is a CSS class so TV remotes, keyboards, touch and mouse all agree.
import { TIERS, MAX_LEVEL, MAX_TIER, launcherSpeed, dragMul, coinMult, startTier, upgradeCost } from './sim.js';

const $ = (id) => document.getElementById(id);
const FOCUS = { garage: ['launcher', 'car', 'coins', 'launch', 'sound'], results: ['again', 'garage'], pause: ['resume', 'quit'] };
const cache = {};
let screen = 'garage', fi = 3, handlers = null, toastTimer = 0;

function setText(id, v) { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }

export const ui = {
  init(h) {
    handlers = h;
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-id]'); if (!el) return;
      const list = FOCUS[screen]; if (!list) return;
      const i = list.indexOf(el.dataset.id); if (i < 0) return;
      fi = i; this.paintFocus(); handlers.act(screen, el.dataset.id);
    });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
  },
  get screen() { return screen; },
  show(name) {
    screen = name;
    for (const id of ['garage', 'aim', 'results', 'pause']) $(id).classList.toggle('hidden', id !== name);
    $('hud').classList.toggle('hidden', name !== 'drive' && name !== 'pause');
    $('hud').classList.toggle('aiming', name === 'aim');
    $('touch').style.pointerEvents = (name === 'aim' || name === 'drive') ? 'auto' : 'none';
    if (name === 'garage') fi = FOCUS.garage.indexOf('launch');
    else fi = 0;
    this.paintFocus();
  },
  move(dx) {
    const list = FOCUS[screen]; if (!list) return false;
    fi = (fi + dx + list.length) % list.length; this.paintFocus(); return true;
  },
  activate() {
    const list = FOCUS[screen]; if (!list) return;
    handlers.act(screen, list[fi]);
  },
  paintFocus() {
    document.querySelectorAll('.focus').forEach((e) => e.classList.remove('focus'));
    const list = FOCUS[screen]; if (!list) return;
    const el = document.querySelector(`#${screen} [data-id="${list[fi]}"]`);
    if (el) el.classList.add('focus');
  },
  setPips(id, tier) {
    const el = $(id);
    if (el.children.length !== MAX_TIER + 1) { el.innerHTML = '<i></i>'.repeat(MAX_TIER + 1); }
    for (let i = 0; i <= MAX_TIER; i++) el.children[i].classList.toggle('on', i <= tier);
  },
  garage(save, code) {
    setText('g-coins', String(save.coins));
    const t = startTier(save.car);
    setText('g-car', TIERS[t].name); setText('g-blurb', TIERS[t].blurb);
    this.setPips('g-pips', t);
    setText('g-best', `Best run: ${Math.round(save.best)} m`);
    $('g-sound').textContent = save.sound ? 'SOUND ON' : 'SOUND OFF';
    const defs = {
      launcher: { lvl: save.launcher, label: 'Launch speed', val: (l) => Math.round(launcherSpeed(l) * 3.6), unit: ' km/h' },
      car: { lvl: save.car, label: 'Coasting', val: (l) => '+' + Math.round((1 / dragMul(l) - 1) * 100), unit: '%' },
      coins: { lvl: save.coins_lvl, label: 'Coin bonus', val: (l) => 'x' + coinMult(l).toFixed(1), unit: '' },
    };
    for (const k in defs) {
      const el = document.querySelector(`#garage [data-id="${k}"]`), d = defs[k];
      const max = d.lvl >= MAX_LEVEL, cost = upgradeCost(d.lvl), can = !max && save.coins >= cost;
      el.classList.toggle('can', can); el.classList.toggle('max', max);
      el.querySelector('.c-lvl').textContent = `Level ${d.lvl + 1}`;
      el.querySelector('.c-bar i').style.width = (d.lvl / MAX_LEVEL * 100) + '%';
      let eff = `${d.label} ${d.val(d.lvl)}${d.unit}`;
      if (!max) eff += ` \u2192 ${d.val(d.lvl + 1)}${d.unit}`;
      if (k === 'car' && !max && startTier(d.lvl + 1) > startTier(d.lvl)) eff += ' + NEW CAR';
      el.querySelector('.c-eff').textContent = eff;
      el.querySelector('.c-buy').innerHTML = max ? 'MAX \u2714' : (can ? `BUY \u00B7 <span class="coin-ico"></span> ${cost}` : `\u2716 <span class="coin-ico"></span> ${cost}`);
    }
  },
  setCode(net, url) {
    const el = $('g-code');
    if (net.status === 'ready') el.innerHTML = `PHONE REMOTE &middot; open <b style="letter-spacing:0">${url}</b> &middot; code <b>${net.code}</b>` + (net.phones ? ` &middot; ${net.phones} connected` : '');
    else if (net.status === 'connecting') el.textContent = 'PHONE REMOTE: connecting…';
    else el.textContent = 'PHONE REMOTE: offline (remote still works)';
  },
  hud(run, best, tierName, speedKmh, maxSpeed, nextTxt) {
    setText('h-next', nextTxt || '');
    setText('h-dist', `${Math.max(0, Math.floor(run.d))} m`);
    setText('h-coins', String(run.coinsNow));
    setText('h-car', tierName); setText('h-best', `Best ${Math.round(best)} m`);
    setText('h-speed', String(Math.round(speedKmh)));
    const w = Math.round(Math.min(100, speedKmh / maxSpeed * 100) / 2) * 2;
    if (cache.sb !== w) { cache.sb = w; $('h-speedbar').style.width = w + '%'; }
    if (cache.tier !== run.tier) { cache.tier = run.tier; this.setPips('h-pips', run.tier); }
  },
  aim(power, loft, device, latched) {
    const pw = Math.round(power * 100);
    if (cache.pw !== pw) { cache.pw = pw; $('a-fill').style.width = pw + '%'; $('a-cursor').style.left = `calc(${pw}% - .25rem)`; }
    const lv = Math.round(loft * 4);
    if (cache.lv !== lv) { cache.lv = lv; [...$('a-loft').children].forEach((c, i) => c.classList.toggle('on', i <= lv)); }
    setText('a-loft-txt', ['LOW', 'LOW+', 'MID', 'HIGH', 'HIGH+'][lv]);
    if (latched) { setText('a-hint', 'PULLING. Press OK again to LAUNCH!'); return; }
    const hint = { touch: 'TOUCH and HOLD to pull back, let go to LAUNCH. Drag up or down for loft.',
      phone: 'HOLD OK on your phone, let go to LAUNCH. Up / Down = loft.', pad: 'HOLD A to pull back, let go to LAUNCH. D-pad Up / Down = loft.' }[device]
      || 'HOLD OK to pull back, let go to LAUNCH (or tap OK, then tap again). Up / Down = loft.';
    setText('a-hint', hint);
  },
  results(r) {
    setText('r-dist', `${Math.floor(r.d)} m`); setText('r-c1', String(r.c1)); setText('r-c2', String(r.c2)); setText('r-c3', String(r.c3));
    setText('r-c4', String(r.c4)); $('r-row4').classList.toggle('hidden', !r.c4); setText('r-total', String(r.total));
    setText('r-best', r.newBest ? '★ NEW BEST DISTANCE! ★' : `Best: ${Math.round(r.best)} m`);
    setText('r-title', r.title);
  },
  toast(text, kind) {
    const el = $('toast'); el.className = kind || ''; el.textContent = text;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.add('hidden'), 900);
  },
  fps(text) { const el = $('fps'); el.classList.remove('hidden'); el.textContent = text; },
  error(text) { const el = $('err'); el.classList.remove('hidden'); el.textContent = text; },
};
