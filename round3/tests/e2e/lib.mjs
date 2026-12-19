// Shared helpers for the Playwright scripts (plain node scripts).
// PW_MODULE: path to a playwright / playwright-core module if `playwright` does not resolve.
// CHROME_BIN: path to a chromium binary if the default one is missing.
export const BASE = process.env.BASE || 'http://localhost:8173/round3/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SWIFT = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

async function load() {
  const mod = await import(process.env.PW_MODULE || 'playwright');
  return mod.chromium || mod.default.chromium;
}
async function tryLaunch(chromium, args) {
  const opts = { headless: true, args };
  if (process.env.CHROME_BIN) opts.executablePath = process.env.CHROME_BIN;
  return chromium.launch(opts);
}
export async function launchBrowser() {
  const chromium = await load();
  for (const args of [SWIFT.slice(3), SWIFT]) {
    const b = await tryLaunch(chromium, args);
    const p = await b.newPage();
    const ok = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2')).catch(() => false);
    await p.close();
    if (ok) return b;
    await b.close();
  }
  throw new Error('WebGL is not available in headless chromium');
}
export function collectErrors(page, errors = []) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return errors;
}
export function assert(cond, msg) { if (!cond) { console.error('FAIL: ' + msg); process.exitCode = 1; throw new Error(msg); } }
