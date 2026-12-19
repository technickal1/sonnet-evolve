// PWA test (task 11): service worker registers under the round3 scope and the game loads offline.
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';

const browser = await launchBrowser();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = collectErrors(page);
  await page.goto(BASE + '?tv=1&net=off', { waitUntil: 'load' });
  const scope = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => r.scope), new Promise((r) => setTimeout(() => r('no service worker after 10 s'), 10000))]));
  assert(scope.endsWith('/round3/') || scope === new URL(location.href).origin + new URL('./', location.href).pathname, 'scope ' + scope);
  // wait until the precache finished
  const t0 = Date.now();
  let n = 0;
  while (Date.now() - t0 < 15000) {
    n = await page.evaluate(async () => { const ks = (await caches.keys()).filter((k) => k.startsWith('jtj3-')); if (!ks.length) return 0; return (await (await caches.open(ks[0])).keys()).length; });
    if (n >= 35) break;
    await sleep(200);
  }
  assert(n >= 35, 'precache filled, entries ' + n);
  const names = await page.evaluate(async () => (await caches.keys()));
  assert(names.every((k) => k.startsWith('jtj3-')), 'only jtj3- caches ' + names);
  const man = await page.evaluate(async () => (await (await fetch('./manifest.webmanifest')).json()).short_name);
  assert(man === 'Junk2Jet', 'manifest short_name');

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__jtj && window.__jtj.state, null, { timeout: 15000 });
  const s = await page.evaluate(() => window.__jtj.state());
  assert(s.state === 'title', 'title shows offline: ' + s.state);
  assert((await page.textContent('body')).toUpperCase().includes('JUNK'), 'title text present offline');
  await ctx.setOffline(false);
  assert(errors.filter((e) => !/net::ERR|Failed to load resource/.test(e)).length === 0, 'no errors: ' + errors.join(' | '));
  console.log('pwa ok, entries', n);
} catch (e) {
  console.error(e.message || e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
