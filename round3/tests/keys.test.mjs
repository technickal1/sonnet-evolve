import test from 'node:test';
import assert from 'node:assert/strict';
import { mapKey, createEdgeFilter } from '../js/keys.js';

test('OK arrives in every TV remote spelling', () => {
  assert.equal(mapKey('Enter', 13), 'ok');
  assert.equal(mapKey('', 23), 'ok');
  assert.equal(mapKey('Unidentified', 23), 'ok');
  assert.equal(mapKey(' ', 32), 'ok');
});
test('back, arrows, steering letters, mute', () => {
  for (const [k, c] of [['Escape', 27], ['Backspace', 8], ['', 4], ['GoBack', 0], ['BrowserBack', 0]]) assert.equal(mapKey(k, c), 'back');
  assert.equal(mapKey('ArrowLeft', 37), 'left'); assert.equal(mapKey('ArrowRight', 39), 'right');
  assert.equal(mapKey('ArrowUp', 38), 'up'); assert.equal(mapKey('ArrowDown', 40), 'down');
  assert.equal(mapKey('a', 65), 'left'); assert.equal(mapKey('d', 68), 'right');
  assert.equal(mapKey('m', 77), 'mute');
  assert.equal(mapKey('x', 88), null);
});
test('edge filter: repeats are not edges; OKs within 150 ms are one', () => {
  const f = createEdgeFilter(150);
  assert.equal(f('ok', false, 1000), true);
  assert.equal(f('ok', true, 1020), false);
  assert.equal(f('ok', true, 1500), false);
  assert.equal(f('ok', false, 1100), false);
  assert.equal(f('ok', false, 1200), true);
  assert.equal(f('left', false, 1201), true);
});
