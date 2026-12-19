// DOM screens, focus navigation and HUD (section 6 UI style, section 7 controls).
import { PALETTE } from './config.js';

const SHAPES = {
  circle: '<circle cx="12" cy="12" r="9"/>',
  triangle: '<path d="M12 3 L22 21 H2 Z"/>',
  square: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/>',
  star: '<path d="M12 2 L14.8 8.8 L22 9.4 L16.5 14.2 L18.2 21.4 L12 17.6 L5.8 21.4 L7.5 14.2 L2 9.4 L9.2 8.8 Z"/>',
  diamond: '<path d="M12 2 L22 12 L12 22 L2 12 Z"/>',
  heart: '<path d="M12 21 C3 14 2 9 5 6 C7.5 3.5 11 5 12 8 C13 5 16.5 3.5 19 6 C22 9 21 14 12 21 Z"/>',
};
export const shapeSvg = (shape, color) => `<svg class="shp" viewBox="0 0 24 24" fill="${/^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#E69F00'}" stroke="#1B1B2F" stroke-width="2" aria-hidden="true">${SHAPES[shape] || SHAPES.circle}</svg>`;
const I = {
  coin: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#F0E442" stroke="#7A6A00" stroke-width="2.5"/><path d="M12 5.5 L13.7 10 L18.5 10.3 L14.8 13.3 L16 18 L12 15.4 L8 18 L9.2 13.3 L5.5 10.3 L10.3 10 Z" fill="#7A6A00"/></svg>',
  lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="11" rx="2.5" fill="#B8B8C4" stroke="#1B1B2F" stroke-width="2"/><path d="M8 10.5 V7.5 a4 4 0 0 1 8 0 V10.5" fill="none" stroke="#1B1B2F" stroke-width="2.5"/></svg>',
  star: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14.8 8.8 L22 9.4 L16.5 14.2 L18.2 21.4 L12 17.6 L5.8 21.4 L7.5 14.2 L2 9.4 L9.2 8.8 Z" fill="#fff" stroke="#1B1B2F" stroke-width="1.5"/></svg>',
  launcher: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21 L12 3 L20 21 L12 16 Z" fill="#56B4E9" stroke="#1B1B2F" stroke-width="2" stroke-linejoin="round"/></svg>',
  car: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="9" width="20" height="8" rx="2" fill="#E69F00" stroke="#1B1B2F" stroke-width="2"/><rect x="6" y="5" width="11" height="5" rx="1.5" fill="#E69F00" stroke="#1B1B2F" stroke-width="2"/><circle cx="7" cy="18" r="3" fill="#1B1B2F"/><circle cx="17" cy="18" r="3" fill="#1B1B2F"/></svg>',
  coins: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="14" r="7" fill="#F0E442" stroke="#7A6A00" stroke-width="2"/><circle cx="15" cy="9" r="7" fill="#F0E442" stroke="#7A6A00" stroke-width="2"/></svg>',
  evolve: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L21 12 H15 V21 H9 V12 H3 Z" fill="#009E73" stroke="#1B1B2F" stroke-width="2" stroke-linejoin="round"/></svg>',
  flame: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 C14 7 19 9 19 15 a7 7 0 0 1 -14 0 C5 11 8 10 8 6 C10 7 11 5 12 2 Z" fill="#E69F00" stroke="#1B1B2F" stroke-width="2"/></svg>',
  pause: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#1B1B2F" stroke-width="2"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff" stroke="#1B1B2F" stroke-width="2"/></svg>',
  speaker: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 H7 L12 4 V20 L7 15 H3 Z" fill="#fff" stroke="#1B1B2F" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 8.5 a5 5 0 0 1 0 7 M18 6 a8.5 8.5 0 0 1 0 12" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
  mute: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9 H7 L12 4 V20 L7 15 H3 Z" fill="#B8B8C4" stroke="#1B1B2F" stroke-width="2" stroke-linejoin="round"/><path d="M15 9 L21 15 M21 9 L15 15" stroke="#D55E00" stroke-width="2.6" stroke-linecap="round"/></svg>',
  up: '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L22 20 H2 Z" fill="#009E73" stroke="#1B1B2F" stroke-width="2.2" stroke-linejoin="round"/></svg>',
};
const SIL = [
  '<rect x="8" y="8" width="38" height="14" rx="2"/><circle cx="14" cy="24" r="4"/><circle cx="40" cy="24" r="4"/>',
  '<rect x="6" y="16" width="46" height="6" rx="2"/><rect x="28" y="8" width="10" height="9"/><circle cx="14" cy="24" r="4"/><circle cx="44" cy="24" r="4"/>',
  '<ellipse cx="30" cy="15" rx="24" ry="9"/><circle cx="14" cy="24" r="4"/><circle cx="46" cy="24" r="4"/>',
  '<rect x="6" y="14" width="50" height="9" rx="2"/><rect x="8" y="7" width="22" height="8" rx="2"/><circle cx="15" cy="24" r="5"/><circle cx="47" cy="24" r="5"/>',
  '<rect x="6" y="5" width="48" height="18" rx="3"/><rect x="18" y="2" width="22" height="4" rx="1"/><circle cx="16" cy="24" r="4"/><circle cx="44" cy="24" r="4"/>',
  '<rect x="3" y="14" width="56" height="9" rx="2"/><rect x="18" y="7" width="22" height="8" rx="2"/><circle cx="15" cy="24" r="4"/><circle cx="48" cy="24" r="4"/>',
  '<rect x="8" y="10" width="46" height="13" rx="2"/><rect x="18" y="4" width="24" height="7" rx="1"/><circle cx="16" cy="24" r="4"/><circle cx="46" cy="24" r="4"/>',
  '<path d="M2 17 L40 12 L58 16 L40 20 Z"/><path d="M46 16 L52 6 L56 16 Z"/><circle cx="20" cy="22" r="3"/>',
];
const sil = (t) => `<svg class="sil" viewBox="0 0 60 30" fill="#1B1B2F" aria-hidden="true">${SIL[Math.min(7, t)]}</svg>`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');

export function qrSvg(text) {
  if (typeof qrcode !== 'function') return '';
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return `<svg class="qr" viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-label="QR code"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#1B1B2F"/></svg>`;
  } catch (e) { return ''; }
}

export function createUI(root, { tv = false, touch = false } = {}) {
  root.classList.toggle('tv', tv);
  root.classList.toggle('touch', touch);
  root.innerHTML = `
  <div class="scr" id="s-title" hidden></div>
  <div class="scr" id="s-garage" hidden></div>
  <div class="scr" id="s-aim" hidden></div>
  <div class="scr" id="s-run" hidden></div>
  <div class="scr" id="s-results" hidden></div>
  <div class="scr" id="s-evolve" hidden></div>
  <div class="scr" id="s-pause" hidden></div>
  <div id="toasts" aria-live="polite"></div>
  <div id="flash"></div>
  <button id="btn-mute" class="round" data-act="mute" data-nav="0,-1" aria-label="Sound on or off" hidden></button>`;
  const $ = (id) => root.querySelector('#' + id);
  const screens = {};
  for (const id of ['title', 'garage', 'aim', 'run', 'results', 'evolve', 'pause']) screens[id] = $('s-' + id);
  let current = null, onAction = () => {}, lastFocusAct = null;
  const cache = {};

  // ---------- focus ----------
  // The mute button lives outside the screens, so add it by hand: Up from the garage cards reaches it with the D-pad.
  const navEls = () => [...(screens[current] || root).querySelectorAll('[data-nav]'), ...(current === 'garage' ? [$('btn-mute')] : [])].filter((e) => !e.closest('[hidden]') && e.offsetParent !== null);
  function focusEl(el) {
    root.querySelectorAll('.focus').forEach((e) => e.classList.remove('focus'));
    if (el) { el.classList.add('focus'); lastFocusAct = el.dataset.act; }
  }
  function focus(act) {
    const el = (screens[current] || root).querySelector(`[data-act="${act}"]`);
    focusEl(el);
  }
  function move(dir) {
    const els = navEls(); if (!els.length) return;
    const cur = root.querySelector('.focus');
    if (!cur || !els.includes(cur)) { focusEl(els.find((e) => e.hasAttribute('data-default')) || els[0]); return; }
    const a = cur.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bd = Infinity;
    for (const e of els) {
      if (e === cur) continue;
      const r = e.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
      let prim, sec;
      if (dir === 'left') { prim = -dx; sec = Math.abs(dy); } else if (dir === 'right') { prim = dx; sec = Math.abs(dy); }
      else if (dir === 'up') { prim = -dy; sec = Math.abs(dx); } else { prim = dy; sec = Math.abs(dx); }
      if (prim <= 4) continue;
      const d = prim + sec * 2.2;
      if (d < bd) { bd = d; best = e; }
    }
    if (best) focusEl(best);
    return !!best;
  }
  function activate() {
    const cur = root.querySelector('.focus');
    return cur && cur.dataset.act ? cur.dataset.act : null;
  }
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.closest('[hidden]')) return;
    e.preventDefault();
    if (el.hasAttribute('data-nav')) focusEl(el);
    onAction(el.dataset.act, el);
  });

  // ---------- screens ----------
  function chips(players, driverPid) {
    return (players || []).map((p) => `<span class="chip${p.pid === driverPid ? ' drv' : ''}">${shapeSvg(p.shape, p.color)}<b>${esc(p.name)}</b></span>`).join('');
  }
  function phonePanel(room) {
    if (!room) return '';
    if (room.status === 'offline') return '<div class="phone off"><b>Phone play is offline right now.</b><span>The remote still works.</span></div>';
    return `<div class="phone"><div class="ph-t">Play on your phone</div><div class="ph-row">${room.qr || ''}<div class="ph-c"><div class="code">${esc(room.code || '....')}</div><div class="url">${esc(room.shortUrl || '')}</div>${room.status === 'connecting' ? '<div class="url">connecting…</div>' : ''}</div></div></div>`;
  }
  const renderers = {
    title(d) {
      screens.title.innerHTML = `
        <div class="logo"><span>JUNK</span> <span class="to">TO</span> <span>JET</span></div>
        <div class="press">${d.touch ? 'Tap to play' : 'Press OK to play'}</div>
        ${phonePanel(d.room)}`;
    },
    garage(d) {
      const c = d.cards;
      const dots = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      const price = (card) => card.max ? '<div class="pill max">MAX</div>' : card.canBuy ? `<div class="pill buy"><b>BUY</b> ${I.coin}<span>${fmt(card.cost)}</span></div>` : `<div class="pill lock">${I.lock}${I.coin}<span>${fmt(card.cost)}</span></div>`;
      const card = (id, nav, icon, name, lvl, eff, body, cls = '') => `
        <div class="card ${cls}" data-act="${id}" data-nav="0,${nav}">
          <div class="c-head">${icon}<span>${name}</span></div>${lvl}
          <div class="c-eff">${eff}</div>${body}</div>`;
      const evolve = c.car.evolve;
      screens.garage.innerHTML = `
        <div class="g-top">
          <div class="g-name"><div class="h">${esc(d.carName)}</div><div class="chips">${d.room && d.room.code && d.room.status === 'ready' ? `<span class="roomtag">ROOM <b>${esc(d.room.code)}</b></span>` : ''}${chips(d.players, d.driver && d.driver.pid)}</div></div>
          <div class="g-prog">${sil(d.tier + 1)}<div class="gp-t">${d.maxed ? 'Top car reached!' : evolve ? 'Ready to evolve!' : `Evolve at Car level 4`}</div>
            <div class="gp-b">${Array.from({ length: 4 }, (_, i) => `<i class="${i < d.carLevel ? 'on' : ''}"></i>`).join('')}</div>
            <div class="gp-n">${d.maxed ? '' : 'Next: ' + esc(d.nextName)}</div></div>
          <div class="g-coins">${I.coin}<span id="g-coins-n">${fmt(d.coins)}</span></div>
        </div>
        <div class="g-mid"></div>
        <div class="g-bot">
          ${card('buy-launcher', 0, I.launcher, 'LAUNCHER', `<div class="lv">LV ${c.launcher.level}<div class="bar"><i style="transform:scaleX(${c.launcher.level / 30})"></i></div></div>`, esc(c.launcher.effect), price(c.launcher), c.launcher.canBuy ? 'afford' : '')}
          ${evolve
            ? card('buy-car', 1, I.evolve, 'EVOLVE!', `<div class="lv">LV 4 MAX</div>`, `Next: ${esc(d.nextName)}`, price(c.car), 'evolve ' + (c.car.canBuy ? 'afford' : ''))
            : card('buy-car', 1, I.car, 'CAR', `<div class="lv">LV ${c.car.level}<div class="dots">${dots(c.car.level, 4)}</div></div>`, esc(c.car.effect), price(c.car), c.car.canBuy ? 'afford' : '')}
          ${card('buy-coins', 2, I.coins, 'COINS', `<div class="lv">LV ${c.coins.level}<div class="bar"><i style="transform:scaleX(${c.coins.level / 30})"></i></div></div>`, esc(c.coins.effect), price(c.coins), c.coins.canBuy ? 'afford' : '')}
          <div class="go" data-act="go" data-nav="0,3" data-default>GO!</div>
        </div>
        ${d.tip ? `<div class="tip">${d.touch ? 'Tap' : 'Press'} GO to launch your car!</div>` : ''}`;
    },
    aim(d) {
      screens.aim.innerHTML = `
        <div class="a-msg" id="a-msg"></div>
        <div class="meter"><div class="m-in"><div class="m-fill" id="m-fill"></div><div class="m-perfect">${I.star}</div></div><div class="m-tag">${I.star}<span>PERFECT</span></div></div>
        <div class="a-hint" id="a-hint" hidden>${d.touch ? 'Tap!' : 'Press OK!'}</div>`;
      cache.mfill = $('m-fill'); cache.amsg = $('a-msg'); cache.ahint = $('a-hint');
    },
    run(d) {
      screens.run.innerHTML = `
        <div class="r-left">${d.driver ? `<span class="chip drv">${shapeSvg(d.driver.shape, d.driver.color)}<b>${esc(d.driver.name)}</b></span>` : ''}${d.touch ? `<button class="round" data-act="pause" aria-label="Pause">${I.pause}</button>` : ''}<div class="r-best" id="r-best"></div></div>
        <div class="r-mid"><div class="r-dist"><span id="r-dist">0</span> <small>m</small></div><div class="r-speed"><span id="r-speed">0</span> km/h</div></div>
        <div class="r-right"><div class="r-coins">${I.coin}<span id="r-coins">0</span></div></div>
        <div class="r-fuel" id="r-fuelw" ${d.hasEngine ? '' : 'hidden'}>${I.flame}<div class="fbar"><i id="r-fuel"></i></div></div>
        <div class="boostflash" id="boostflash"><b>»</b><b>»</b><b>»</b></div>`;
      cache.rdist = $('r-dist'); cache.rspeed = $('r-speed'); cache.rcoins = $('r-coins'); cache.rfuel = $('r-fuel'); cache.rbest = $('r-best'); cache.bf = $('boostflash');
      cache.last = {};
    },
    results(d) {
      screens.results.innerHTML = `
        <div class="panel res">
          ${d.newBest ? '<div class="newbest">NEW BEST!</div>' : ''}
          <div class="res-h">DISTANCE</div>
          <div class="res-d"><span id="res-dist">0</span> m</div>
          <div class="res-rows">
            <div><span>Distance</span><b id="res-dc">0</b>${I.coin}</div>
            <div><span>Pickups</span><b id="res-pc">0</b>${I.coin}</div>
            <div><span>Air time</span><b id="res-ac">0</b>${I.coin}</div>
          </div>
          <div class="res-total"><span>TOTAL</span>${I.coin}<b id="res-t">0</b></div>
          <div class="btn big" data-act="results-ok" data-nav="0,0" data-default>${d.touch ? 'Tap: Garage' : 'OK: Garage'}</div>
        </div>`;
    },
    evolve(d) {
      screens.evolve.innerHTML = `
        <div class="ev-top" id="ev-top">EVOLVE!</div>
        <div class="ev-name" id="ev-name">${esc(d.name)}</div>
        <div class="ev-stats" id="ev-stats">${d.stats.map((s) => `<div>${I.up}<span>${esc(s.label)}</span><b>${esc(s.from)} → ${esc(s.to)}</b></div>`).join('')}</div>
        <div class="ev-ok" id="ev-ok" data-act="evolve-ok" data-nav="0,0" data-default>${d.touch ? 'Tap to continue' : 'OK to continue'}</div>`;
    },
    pause(d) {
      screens.pause.innerHTML = `
        <div class="panel pa"><div class="res-h">PAUSED</div>
          <div class="btn big" data-act="resume" data-nav="0,0" data-default>Resume</div>
          <div class="btn big" data-act="to-garage" data-nav="1,0">Garage</div></div>`;
    },
  };

  const api = {
    show(name, data = {}) {
      current = name;
      for (const k in screens) screens[k].hidden = k !== name && !(name === 'pause' && k === 'run') && !(name === 'evolve' && false);
      if (name === 'pause') screens.run.hidden = false;
      renderers[name] && renderers[name](data);
      screens[name].hidden = false;
      const keep = lastFocusAct && screens[name].querySelector(`[data-act="${lastFocusAct}"]`);
      const def = screens[name].querySelector('[data-default]');
      focusEl(def || keep || null);
      $('btn-mute').hidden = !(name === 'garage' || name === 'title');
    },
    update(name, data) {
      if (current !== name) return;
      const act = lastFocusAct;
      renderers[name](data);
      const el = act === 'mute' ? $('btn-mute') : act && screens[name].querySelector(`[data-act="${act}"]`);
      focusEl(el || screens[name].querySelector('[data-default]'));
    },
    current: () => current,
    focus, move, activate,
    onAction(fn) { onAction = fn; },
    setMuted(m) { const b = $('btn-mute'); b.innerHTML = m ? I.mute : I.speaker; },
    // ---- aim ----
    setMeter(p) { if (cache.mfill) cache.mfill.style.transform = `scaleY(${p.toFixed(3)})`; },
    aimMessage(t) { if (cache.amsg && cache.amsg.textContent !== t) cache.amsg.textContent = t; },
    aimHint(on) { if (cache.ahint) cache.ahint.hidden = !on; },
    // ---- run HUD (callers throttle to 10 Hz; unchanged values are skipped) ----
    hud(h) {
      const L = cache.last || (cache.last = {});
      const set = (k, el, v) => { if (el && L[k] !== v) { L[k] = v; el.textContent = v; } };
      set('d', cache.rdist, fmt(h.distance)); set('s', cache.rspeed, fmt(h.kmh)); set('c', cache.rcoins, fmt(h.coins));
      if (cache.rfuel && L.f !== h.fuel) { L.f = h.fuel; cache.rfuel.style.transform = `scaleX(${h.fuel})`; }
      if (cache.rbest) set('b', cache.rbest, h.best > 0 ? `BEST ${fmt(h.best)} m` : '');
    },
    boostFlash() { if (cache.bf) { cache.bf.classList.remove('go'); void cache.bf.offsetWidth; cache.bf.classList.add('go'); } },
    // ---- results count-up ----
    resultsStep(v) {
      const set = (id, x) => { const e = $(id); if (e) e.textContent = fmt(x); };
      set('res-dist', v.distance); set('res-dc', v.dc); set('res-pc', v.pc); set('res-ac', v.ac); set('res-t', v.total);
    },
    evolveReveal(on) { const e = $('s-evolve'); e.classList.toggle('reveal', on); },
    toast(text, kind = 'info') {
      const t = document.createElement('div');
      t.className = 'toast ' + kind; t.textContent = text;
      const host = $('toasts');
      while (host.children.length > 3) host.firstChild.remove();
      host.appendChild(t);
      setTimeout(() => t.remove(), kind === 'perfect' ? 1600 : 1300);
    },
    flash() { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); },
    setCoins(n) { const e = $('g-coins-n'); if (e) e.textContent = fmt(n); },
    bump(act) { const e = screens[current] && screens[current].querySelector(`[data-act="${act}"]`); if (e) { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } },
    qr: qrSvg,
  };
  return api;
}
