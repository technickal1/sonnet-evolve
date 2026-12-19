import { mkdirSync } from 'node:fs';
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';
const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 800 } });
  const errors = collectErrors(page);
  await page.goto(BASE + '?view=cars&q=high&tv=0&gov=0', { waitUntil: 'load' });
  await sleep(2000);
  await page.screenshot({ path: out + 'cars.png' });
  const info = await page.evaluate(() => window.__jtj.info());
  assert(errors.length === 0, 'errors: ' + errors.join(' | '));
  assert(info.tris < 20000, 'tris ' + info.tris);
  console.log('cars ok', JSON.stringify(info));
} finally { await browser.close(); }
