// D-pad can reach and toggle the mute button in the garage; run 1 has a starter coin row.
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = collectErrors(page);
  await page.goto(BASE + '?tv=1&net=off&dev=1', { waitUntil: 'load' });
  await sleep(1500);
  await page.keyboard.press('Enter'); await sleep(900);        // title -> garage
  const st = () => page.evaluate(() => window.__jtj.state());
  assert((await st()).screen === 'garage' || (await st()).state === 'garage', 'garage ' + JSON.stringify(await st()));
  const muted = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /save/i.test(k))) || '{}').muted || false);
  const before = await muted();
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowUp'); await sleep(150); }
  const focused = await page.evaluate(() => (document.querySelector('.focus') || {}).id || (document.querySelector('.focus') || {}).dataset?.act);
  assert(focused === 'btn-mute', 'focus is ' + focused);
  await page.keyboard.press('Enter'); await sleep(300);
  assert((await muted()) === !before, 'muted did not toggle');
  await page.keyboard.press('ArrowDown'); await sleep(200);
  const f2 = await page.evaluate(() => (document.querySelector('.focus') || {}).dataset?.act);
  assert(f2 && f2 !== 'mute', 'D-pad can leave mute: ' + f2);
  assert(errors.length === 0, 'errors: ' + errors.join(' | '));
  console.log('mute ok, was', before, 'focus back on', f2);
} finally { await browser.close(); }
