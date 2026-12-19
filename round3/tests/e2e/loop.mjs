// Full-loop test (task 8): flow, evolve, OK quirks, hidden tab, and layout at five viewports.
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';

const browser = await launchBrowser();
const st = (page) => page.evaluate(() => window.__jtj.state());
async function waitFor(page, pred, ms = 20000, label = '') {
  const t0 = Date.now();
  for (;;) {
    const s = await st(page);
    if (pred(s)) return s;
    if (Date.now() - t0 > ms) throw new Error('timeout waiting for ' + label + ' ' + JSON.stringify(s));
    await sleep(60);
  }
}
const press = async (page, k, gap = 260) => { await page.keyboard.press(k); await sleep(gap); };
// Press Enter inside the page the moment the meter is in the PERFECT band.
const firePerfect = (page) => page.evaluate(() => new Promise((res) => {
  const tick = () => { const s = window.__jtj.state(); if (s.meter >= 0.92) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 })); res(s.meter); } else requestAnimationFrame(tick); };
  tick();
}));

async function audit(page, minPx, label) {
  const r = await page.evaluate((minPx) => {
    const bad = [];
    const iw = innerWidth, ih = innerHeight;
    for (const el of document.querySelectorAll('#ui *')) {
      if (el.closest('[hidden]') || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const rect = el.getBoundingClientRect();
      if (own) {
        const fs = parseFloat(cs.fontSize);
        if (fs < minPx - 0.01) bad.push(`small ${el.className || el.tagName} ${fs.toFixed(1)}px "${el.textContent.trim().slice(0, 20)}"`);
      }
      if ((own || el.hasAttribute('data-act')) && rect.width > 0 && (rect.left < -2 || rect.top < -2 || rect.right > iw + 2 || rect.bottom > ih + 2) && !el.closest('#toasts')) {
        bad.push(`offscreen ${el.className || el.tagName} [${rect.left | 0},${rect.top | 0},${rect.right | 0},${rect.bottom | 0}] "${el.textContent.trim().slice(0, 20)}"`);
      }
    }
    const se = document.scrollingElement;
    if (se.scrollHeight > ih || se.scrollWidth > iw) bad.push(`page scrolls ${se.scrollWidth}x${se.scrollHeight} in ${iw}x${ih}`);
    return bad;
  }, minPx);
  assert(r.length === 0, `${label}: ${r.join(' | ')}`);
}

try {
  // ---------- 1. flow on the TV ----------
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = collectErrors(page);
    await page.goto(BASE + '?tv=1&seed=7&gov=0&net=local', { waitUntil: 'load' });
    await sleep(1200);
    assert((await st(page)).state === 'title', 'starts on title');
    await press(page, 'Enter'); assert((await st(page)).state === 'garage', 'garage after OK');
    await press(page, 'Enter'); assert((await st(page)).state === 'aim', 'aim after GO');
    await press(page, 'Enter'); assert((await st(page)).aimPhase === 1, 'meter running after OK');
    const m = await firePerfect(page);
    await waitFor(page, (s) => s.state === 'run', 3000, 'run');
    assert((await st(page)).perfect === true, 'PERFECT at meter ' + m);
    await page.keyboard.down('ArrowLeft'); await sleep(800); await page.keyboard.up('ArrowLeft');
    const s2 = await st(page);
    assert(s2.x < -0.5, 'steered left, x=' + s2.x);
    const res = await waitFor(page, (s) => s.state === 'results', 25000, 'results');
    assert(res.coins > 0, 'coins earned ' + res.coins);
    await press(page, 'Enter'); await press(page, 'Enter', 500);
    assert((await st(page)).state === 'garage', 'garage after results');
    console.log('flow ok: best', Math.round((await st(page)).best), 'coins', (await st(page)).coins);

    // ---------- 2. buy and evolve ----------
    await page.evaluate(() => window.__jtj.setSave({ coins: 100000, tier: 0, carLevel: 1, launcher: 1, coinLevel: 1, runs: 5 }));
    await sleep(300);
    // double press 100 ms apart buys once
    await press(page, 'ArrowLeft', 200); await press(page, 'ArrowLeft', 200); await press(page, 'ArrowLeft', 200);
    await page.evaluate(async () => { const k = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 })); k(); await new Promise((r) => setTimeout(r, 50)); k(); });
    await sleep(400);
    assert((await st(page)).coins === 100000 - 15, 'double press bought once, coins ' + (await st(page)).coins);
    await press(page, 'ArrowRight', 250);
    for (let i = 0; i < 3; i++) await press(page, 'Enter', 300);
    assert((await st(page)).carLevel === 4, 'car level 4, got ' + (await st(page)).carLevel);
    await press(page, 'Enter', 400);
    let s3 = await st(page);
    assert(s3.tier === 1 && s3.state === 'evolve', 'evolved: ' + JSON.stringify([s3.tier, s3.state]));
    await sleep(1500);
    await press(page, 'Enter', 500);
    s3 = await st(page);
    assert(s3.state === 'garage' && s3.carName === 'Putter', 'garage shows Putter: ' + JSON.stringify([s3.state, s3.carName]));
    assert((await page.textContent('.g-name .h')) === 'Putter', 'garage title text');

    // ---------- 3. held OK (repeat) only starts the meter ----------
    await press(page, 'ArrowRight', 200); await press(page, 'ArrowRight', 200); await press(page, 'ArrowRight', 200);
    await press(page, 'Enter', 400);
    s3 = await st(page);
    assert(s3.state === 'aim', 'in aim: ' + s3.state);
    await page.evaluate(async () => {
      const ev = (rep) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, repeat: rep }));
      ev(false);
      for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 50)); ev(true); }
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13 }));
    });
    s3 = await st(page);
    assert(s3.state === 'aim' && s3.aimPhase === 1, 'repeats did not fire: ' + JSON.stringify([s3.state, s3.aimPhase]));

    // ---------- 4. hidden tab mid-run ----------
    await press(page, 'Enter', 700);
    await waitFor(page, (s) => s.state === 'run', 3000, 'run 2');
    await sleep(500);
    const z0 = (await st(page)).z;
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(1500);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300);
    const s4 = await st(page);
    assert(s4.state === 'pause', 'paused after hidden: ' + s4.state);
    assert(s4.z - z0 < 8, 'no teleport: z moved ' + (s4.z - z0));
    await press(page, 'Enter', 500);
    assert((await st(page)).state === 'run', 'resumed');
    assert(errors.length === 0, 'errors: ' + errors.join(' | '));
    await page.close();
    console.log('quirks ok');
  }

  // ---------- 5. layout at five viewports ----------
  const views = [
    { name: '1920x1080 tv', w: 1920, h: 1080, tv: true, min: 28 },
    { name: '3840x2160 tv', w: 3840, h: 2160, tv: true, min: 28 },
    { name: '390x844 phone', w: 390, h: 844, mobile: true, min: 18 },
    { name: '844x390 phone', w: 844, h: 390, mobile: true, min: 18 },
    { name: '1024x1366 ipad', w: 1024, h: 1366, mobile: true, min: 18 },
  ];
  for (const v of views) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, isMobile: !!v.mobile, hasTouch: !!v.mobile, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = collectErrors(page);
    await page.goto(BASE + (v.tv ? '?tv=1&' : '?') + 'seed=7&gov=0&dev=1&net=local', { waitUntil: 'load' });
    await sleep(1200);
    const act = async (sel) => (v.tv ? null : page.click(sel));
    const tap = async () => { if (v.tv) await page.keyboard.press('Enter'); else await page.mouse.click(v.w / 2, v.h / 2); await sleep(300); };
    await audit(page, v.min, v.name + ' title');
    await tap(); await sleep(500);
    assert((await st(page)).state === 'garage', v.name + ' garage');
    await page.evaluate(() => window.__jtj.setSave({ coins: 40, tier: 1, carLevel: 4, launcher: 3, coinLevel: 2, runs: 0, best: 80 }));
    await sleep(500);
    await audit(page, v.min, v.name + ' garage');
    await page.evaluate(() => window.__jtj.setSave({ coins: 99999, tier: 3, carLevel: 2, launcher: 12, coinLevel: 9, runs: 4, best: 300 }));
    await sleep(500);
    await audit(page, v.min, v.name + ' garage rich');
    if (v.tv) await page.keyboard.press('Enter'); else await page.click('[data-act=go]');
    await sleep(700);
    assert((await st(page)).state === 'aim', v.name + ' aim');
    await audit(page, v.min, v.name + ' aim');
    await tap(); await sleep(500);
    await audit(page, v.min, v.name + ' aim meter');
    await tap();
    await waitFor(page, (s) => s.state === 'run', 3000, v.name + ' run');
    await sleep(1200);
    await audit(page, v.min, v.name + ' run');
    await waitFor(page, (s) => s.state === 'results', 100000, v.name + ' results');
    await sleep(2200);
    await audit(page, v.min, v.name + ' results');
    assert(errors.length === 0, v.name + ' errors: ' + errors.join(' | '));
    console.log('layout ok', v.name);
    await ctx.close();
  }
  console.log('loop ok');
} finally { await browser.close(); }
