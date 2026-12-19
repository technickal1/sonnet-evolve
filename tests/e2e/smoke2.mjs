// Round 2 finishing pass: aim arc, sky coins, latch aim, finish line, gate 0, TV fonts, no console errors.
import { mkdirSync } from 'node:fs';
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';
const out = new URL('./out/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = collectErrors(page);
  await page.goto(BASE + '?tv=1&fps=1', { waitUntil: 'load' });
  await sleep(1500);
  const G = (fn) => page.evaluate(fn);
  assert(await G(() => document.documentElement.classList.contains('tv')), 'tv class');
  await page.screenshot({ path: out + 'garage-tv.png' });
  // give strong upgrades so the arc is interesting and the first finish line is close
  await G(() => { const s = window.__game.save; s.launcher = 10; s.car = 8; s.stage = 0; s.runs = 0; });
  await page.keyboard.press('Enter'); await sleep(400);          // garage -> aim
  assert((await G(() => window.__game.phase)) === 'aim', 'aim phase');
  await page.keyboard.press('ArrowUp'); await sleep(100); await page.keyboard.press('ArrowUp'); await sleep(100);   // loft high
  // quick tap latches the pull
  await page.keyboard.down('Enter'); await sleep(120); await page.keyboard.up('Enter'); await sleep(900);
  await page.screenshot({ path: out + 'aim-arc.png' });
  assert((await G(() => window.__game.phase)) === 'aim', 'still aiming after a tap (latched)');
  await page.keyboard.press('Enter');                                // second press fires
  await sleep(500);
  assert((await G(() => window.__game.phase)) === 'drive', 'launched by second tap');
  const sky = await G(() => window.__game.world.air.n);
  console.log('sky coins', sky);
  await page.screenshot({ path: out + 'drive-1.png' });
  const t0 = Date.now(); let ended = false, maxD = 0, finished = false;
  while (Date.now() - t0 < 90000) {
    const st = await G(() => ({ ph: window.__game.phase, d: window.__game.run && window.__game.run.d, fin: window.__game.run && window.__game.run.finished, p: window.__game.run && window.__game.run.pickups, g: window.__game.run && window.__game.run.gates }));
    if (st.d) maxD = Math.max(maxD, st.d); if (st.fin) finished = true;
    if (finished && !st.fin) {}
    if (st.ph === 'results') { ended = true; break; }
    await sleep(500);
  }
  console.log('ended', ended, 'maxD', Math.round(maxD), 'finished', finished);
  await page.screenshot({ path: out + 'results.png' });
  const save = await G(() => window.__game.save);
  console.log('save', JSON.stringify(save));
  assert(ended, 'run ended');
  assert(errors.length === 0, 'errors: ' + errors.join(' | '));
  console.log('smoke2 ok');
} finally { await browser.close(); }
