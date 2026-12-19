import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = collectErrors(page);
  await page.goto(BASE + '?tv=1&fps=1&net=off', { waitUntil: 'load' });
  await sleep(2000);
  const r = await page.evaluate(() => ({
    calls: window.__jtj.info().calls,
    sh: document.scrollingElement.scrollHeight, sw: document.scrollingElement.scrollWidth,
    ih: innerHeight, iw: innerWidth,
  }));
  assert(errors.length === 0, 'errors: ' + errors.join(' | '));
  assert(r.calls >= 1, 'draw calls ' + r.calls);
  assert(r.sh <= r.ih && r.sw <= r.iw, 'page scrolls ' + JSON.stringify(r));
  console.log('smoke ok', JSON.stringify(r));
} finally { await browser.close(); }
