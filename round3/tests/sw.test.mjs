import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../js/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
const files = [...sw.matchAll(/'([^']+)'/g)].map((m) => m[1]);

function walk(dir, out = []) {
  for (const n of readdirSync(path.join(root, dir))) {
    const rel = dir + '/' + n;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out); else out.push(rel);
  }
  return out;
}

test('service worker version matches the game version', () => {
  assert.match(sw, new RegExp(`const VERSION = '${VERSION.replace(/\./g, '\\.')}'`));
  assert.ok(sw.includes("'jtj3-' + VERSION"));
});

test('every precached file exists', () => {
  for (const f of files.filter((f) => /\.[a-z]+$/.test(f) && !f.startsWith('jtj3'))) assert.ok(existsSync(path.join(root, f)), 'missing ' + f);
});

test('every js, css and vendor code file is precached', () => {
  for (const f of [...walk('js'), ...walk('css'), ...walk('vendor')].filter((f) => !f.endsWith('.md'))) assert.ok(files.includes(f), 'not precached: ' + f);
});

test('manifest has the planned fields', () => {
  const m = JSON.parse(readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.name, 'Junk to Jet'); assert.equal(m.short_name, 'Junk2Jet'); assert.equal(m.start_url, './'); assert.equal(m.scope, './');
  assert.equal(m.display, 'fullscreen'); assert.equal(m.background_color, '#1B1B2F'); assert.equal(m.theme_color, '#2A2A44');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512'));
});
