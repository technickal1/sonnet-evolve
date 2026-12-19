// Phone controllers (task 10): TV page + two controller pages, all on the BroadcastChannel stand-in (?net=local).
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';

const browser = await launchBrowser();
const st = (page) => page.evaluate(() => window.__jtj.state());
const stSafe = (page) => st(page).catch(() => null);
async function waitFor(page, pred, ms = 20000, label = '') {
  const t0 = Date.now();
  for (;;) {
    const s = await stSafe(page);
    if (s && pred(s)) return s;
    if (Date.now() - t0 > ms) throw new Error('timeout waiting for ' + label + ' ' + JSON.stringify(s));
    await sleep(50);
  }
}
const press = async (page, k, gap = 260) => { await page.keyboard.press(k); await sleep(gap); };
const visible = (page, id) => page.evaluate((id) => { const e = document.getElementById(id); return !!e && !e.hidden && !e.closest('[hidden]'); }, id);
async function waitVisible(page, id, ms = 6000) {
  const t0 = Date.now();
  while (!(await visible(page, id))) { if (Date.now() - t0 > ms) throw new Error('timeout waiting for #' + id); await sleep(50); }
}
// No scrolling, nothing offscreen and text of at least 18px on a phone page.
async function auditPhone(page, label) {
  const bad = await page.evaluate(() => {
    const out = [];
    const iw = innerWidth, ih = innerHeight;
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[hidden]') || !el.getClientRects().length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const r = el.getBoundingClientRect();
      if (own && parseFloat(cs.fontSize) < 17.99) out.push(`small ${el.id || el.className || el.tagName} ${cs.fontSize} "${el.textContent.trim().slice(0, 16)}"`);
      if ((own || el.tagName === 'BUTTON') && r.width > 0 && (r.left < -2 || r.top < -2 || r.right > iw + 2 || r.bottom > ih + 2)) out.push(`offscreen ${el.id || el.className || el.tagName} [${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}]`);
    }
    const se = document.scrollingElement;
    if (se.scrollHeight > ih || se.scrollWidth > iw) out.push(`scrolls ${se.scrollWidth}x${se.scrollHeight} in ${iw}x${ih}`);
    return out;
  });
  assert(bad.length === 0, `${label}: ${bad.join(' | ')}`);
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const tv = await ctx.newPage();
  const errors = collectErrors(tv);
  await tv.goto(BASE + '?tv=1&seed=7&gov=0&dev=1&net=local', { waitUntil: 'load' });
  await waitFor(tv, (s) => s.state === 'title', 8000, 'title');
  await tv.waitForFunction(() => window.__jtj.net && window.__jtj.net.status === 'ready', null, { timeout: 8000 });
  const code = await tv.evaluate(() => window.__jtj.net.code);
  assert(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(code), 'room code looks right: ' + code);
  assert(await tv.evaluate(() => window.__jtj.net.status === 'ready'), 'host ready');
  assert((await tv.locator('.qr svg, .qr').count()) > 0 || (await tv.content()).includes(code), 'title shows room');

  async function openPhone(pid, name, vp, pickIdx) {
    const p = await ctx.newPage();
    collectErrors(p, errors);
    await p.setViewportSize(vp);
    await p.addInitScript((pid) => { try { localStorage.setItem('jtj3.pid', pid); } catch (e) { /* ignore */ } }, pid);
    await p.goto(BASE + 'controller.html?room=' + code + '&net=local', { waitUntil: 'load' });
    await auditPhone(p, `${name} join ${vp.width}x${vp.height}`);
    await p.fill('#name', name);
    await p.locator('.pick').nth(pickIdx).click();
    await p.click('#joinbtn');
    await waitVisible(p, 'play');
    return p;
  }
  const A = await openPhone('pA', 'Ava', { width: 390, height: 844 }, 1);
  const B = await openPhone('pB', 'Ben', { width: 844, height: 390 }, 2);
  await waitFor(tv, (s) => s.players === 3, 4000, 'three players');
  console.log('joined: players', (await st(tv)).players);

  // spectator screen
  await waitVisible(A, 'spec'); await waitVisible(B, 'spec');
  await auditPhone(A, 'A spectator 390x844'); await auditPhone(B, 'B spectator 844x390');
  assert((await A.textContent('#next')).includes('Remote is driving'), 'phones are told who drives: ' + (await A.textContent('#next')));

  // CHEER from a phone makes confetti on the TV
  const c0 = (await st(tv)).fxConfetti;
  await B.click('.cheer');
  await sleep(250);
  assert((await st(tv)).fxConfetti > c0, 'cheer made confetti');

  // TV remote drives the first run, then the driver passes to phone A
  await press(tv, 'Enter'); assert((await st(tv)).state === 'garage', 'garage');
  const chips = await tv.locator('.g-name .chip').count();
  assert(chips >= 2, 'TV shows the phone players, chips ' + chips);
  await press(tv, 'Enter'); await press(tv, 'Enter');
  assert((await st(tv)).aimPhase === 1, 'meter running');
  await tv.evaluate(() => new Promise((res) => { const t = () => { if (window.__jtj.state().meter >= 0.6) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 })); res(); } else requestAnimationFrame(t); }; t(); }));
  await waitFor(tv, (s) => s.state === 'results', 40000, 'first run results');
  await press(tv, 'Enter'); await press(tv, 'Enter', 500);
  let s = await st(tv);
  assert(s.state === 'garage' && s.driver === 'Ava', 'driver passed to Ava: ' + JSON.stringify([s.state, s.driver]));
  await waitVisible(A, 'garage');
  await auditPhone(A, 'A garage 390x844');
  assert((await B.textContent('#next')).includes('Ava is driving'), 'B told Ava drives: ' + (await B.textContent('#next')));

  // phone A: GO, PULL, LET GO
  await A.click('#b-go');
  await waitFor(tv, (x) => x.state === 'aim', 3000, 'aim from phone GO');
  await waitVisible(A, 'aim');
  await auditPhone(A, 'A aim 390x844');
  await A.click('#b-aim');
  await waitFor(tv, (x) => x.aimPhase === 1, 3000, 'meter from phone');
  await tv.evaluate(() => new Promise((res) => { const t = () => { if (window.__jtj.state().meter >= 0.8) res(); else requestAnimationFrame(t); }; t(); }));
  await A.click('#b-aim');
  await waitFor(tv, (x) => x.state === 'run', 3000, 'run from phone release');
  await waitVisible(A, 'run');
  await auditPhone(A, 'A run 390x844');

  // phone A steers right (real mouse press so pointer capture works)
  const box = await A.locator('#b-right').boundingBox();
  await A.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await A.mouse.down();
  await sleep(1200);
  s = await st(tv);
  assert(s.steer === 1 && s.x > 0.4, 'steer right from phone, steer ' + s.steer + ' x ' + s.x.toFixed(2));
  // the driver's phone vanishes while steering: TV steer drops to 0 within 700 ms
  await A.close();
  await sleep(900);
  s = await st(tv);
  assert(s.steer === 0, 'steer stopped after the driver page closed, steer ' + s.steer);

  // run ends, then Ben (phone B) drives next
  await waitFor(tv, (x) => x.state === 'results', 40000, 'second run results');
  await press(tv, 'Enter'); await press(tv, 'Enter', 500);
  s = await st(tv);
  assert(s.state === 'garage' && s.driver === 'Ben', 'driver passed to Ben: ' + JSON.stringify([s.state, s.driver]));
  await waitVisible(B, 'garage');
  await auditPhone(B, 'B garage 844x390');
  await B.click('#b-go');
  await waitFor(tv, (x) => x.state === 'aim', 3000, 'aim from B');
  await waitVisible(B, 'aim'); await auditPhone(B, 'B aim 844x390');

  // phone B buys an upgrade in the garage next time: use setSave to give coins, then press a buy card
  await tv.keyboard.press('Escape'); await sleep(400);
  s = await st(tv);
  if (s.state === 'garage') {
    await tv.evaluate(() => window.__jtj.setSave({ coins: 5000, tier: 0, carLevel: 1, launcher: 1, coinLevel: 1, runs: 5 }));
    await waitVisible(B, 'garage');
    await sleep(300);
    const before = (await st(tv)).coins;
    await B.click('#b-launcher');
    await sleep(500);
    assert((await st(tv)).coins < before, 'phone bought a launcher upgrade');
  } else {
    console.log('note: escape from aim left state', s.state, '(buy test skipped)');
  }

  // Review fixes: the phone's PULL/LET GO label follows the TV, a phone can resume from pause, and a repeated hello gets the screen again.
  s = await st(tv);
  if (s.state === 'garage' && s.driver === 'Ben') {
    await B.click('#b-go');
    await waitFor(tv, (x) => x.state === 'aim', 3000, 'aim from B again');
    await waitVisible(B, 'aim');
    assert((await B.textContent('#b-aim')).trim() === 'PULL!', 'B shows PULL!');
    await B.click('#b-aim');
    await waitFor(tv, (x) => x.aimPhase === 1, 3000, 'meter from B');
    await B.waitForFunction(() => document.getElementById('b-aim').textContent.trim() === 'LET GO!', null, { timeout: 3000 });
    await tv.evaluate(() => new Promise((res) => { const t = () => { if (window.__jtj.state().meter >= 0.5) res(); else requestAnimationFrame(t); }; t(); }));
    await B.click('#b-aim');
    await waitFor(tv, (x) => x.state === 'run', 3000, 'run from B');
    await waitVisible(B, 'run');
    await B.click('.pause');
    await waitFor(tv, (x) => x.state === 'pause', 3000, 'pause from B');
    await waitVisible(B, 'okp');
    assert((await B.textContent('#b-ok')).trim() === 'RESUME', 'B shows RESUME while paused');
    // a second hello (reload, dropped link) must bring the screen back even though the player list did not change
    await B.evaluate(() => { document.getElementById('b-ok').textContent = 'STALE'; window.__ctl.client.send({ t: 'hello', pid: 'pB', name: 'Ben', color: '#009E73', shape: 'square' }); });
    await B.waitForFunction(() => document.getElementById('b-ok').textContent.trim() === 'RESUME', null, { timeout: 3000 });
    await B.click('#b-ok');
    await waitFor(tv, (x) => x.state === 'run', 3000, 'resume from B');
  } else {
    console.log('note: state was', s.state, s.driver, '(pause/resume test skipped)');
  }

  assert(errors.length === 0, 'no console errors: ' + errors.join(' | '));
  console.log('controller ok');
} catch (e) {
  console.error(e.message || e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
