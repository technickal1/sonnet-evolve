import { mkdirSync } from 'node:fs';
import { BASE, launchBrowser, collectErrors, sleep, assert } from './lib.mjs';
const out = new URL('./out/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = collectErrors(page);
  await page.goto(BASE + '?tv=1&fps=1&seed=7&dev=1&gov=0&net=off', { waitUntil: 'load' });
  await sleep(1200);
  await page.evaluate(() => window.__jtj.devRun({ v0: 60 }));
  let maxCalls = 0, maxTris = 0;
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    const info = await page.evaluate(() => window.__jtj.info());
    maxCalls = Math.max(maxCalls, info.calls); maxTris = Math.max(maxTris, info.tris);
    if (i === 1) await page.screenshot({ path: out + 'world-1s.png' });
    if (i === 11) await page.screenshot({ path: out + 'world-6s.png' });
  }
  const st = await page.evaluate(() => window.__jtj.state());
  assert(errors.length === 0, 'errors: ' + errors.join(' | '));
  assert(maxCalls <= 40, 'calls ' + maxCalls);
  assert(maxTris <= 50000, 'tris ' + maxTris);
  console.log('world ok', JSON.stringify({ maxCalls, maxTris, z: Math.round(st.z), state: st.state }));
} finally { await browser.close(); }
