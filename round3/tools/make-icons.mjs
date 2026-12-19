// Renders icons/icon.svg to the PNG sizes the manifest and iPad need (task 11).
// Run with: PW_MODULE=<path to playwright-core> CHROME_BIN=<chromium> node tools/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(path.join(root, 'icons/icon.svg'), 'utf8');
const mod = await import(process.env.PW_MODULE || 'playwright');
const chromium = mod.chromium || mod.default.chromium;
const opts = { headless: true };
if (process.env.CHROME_BIN) opts.executablePath = process.env.CHROME_BIN;
const browser = await chromium.launch(opts);
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0;background:#2A2A44"><div style="width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body></html>`);
  writeFileSync(path.join(root, 'icons', name), await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size } }));
  await page.close();
}
await browser.close();
console.log('icons written');
