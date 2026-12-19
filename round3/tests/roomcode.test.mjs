import test from 'node:test';
import assert from 'node:assert/strict';
import { ALPHABET, makeCode, isCode, peerId, validMessage } from '../js/roomcode.js';

test('codes', () => {
  for (let i = 0; i < 50; i++) { const c = makeCode(); assert.equal(c.length, 4); for (const ch of c) assert.ok(ALPHABET.includes(ch)); }
  assert.equal(isCode(' bcdf '), true);
  assert.equal(isCode('BCD1'), false);
  assert.equal(isCode('ABCD'), false);
  assert.equal(isCode(5), false);
  assert.equal(peerId('BCDF'), 'jtj3-bcdf');
  assert.equal(makeCode(() => 0), 'BBBB');
  assert.equal(makeCode(() => 0.999999), 'ZZZZ');
});
test('valid messages', () => {
  const ok = [
    { t: 'hello', pid: 'p1', name: 'Mia', color: '#E69F00', shape: 'circle' },
    { t: 'btn', b: 'go' }, { t: 'btn', b: 'cheer' }, { t: 'steer', s: -1 }, { t: 'steer', s: 0 }, { t: 'ping' },
    { t: 'welcome', pid: 'p1' }, { t: 'buzz', ms: 10 }, { t: 'buzz', ms: [30, 30, 30] },
    { t: 'state', screen: 'garage', driver: { name: 'Mia' }, coins: 5, costs: { launcher: 15 }, canEvolve: false, carName: 'Crate Cart' },
  ];
  for (const m of ok) assert.equal(validMessage(m), true, JSON.stringify(m));
});
test('invalid messages', () => {
  const bad = [null, 5, 'x', [], {}, { t: 'nope' }, { t: 'steer', s: 2 }, { t: 'steer', s: 0.5 }, { t: 'btn', b: 'launch-missiles' },
    { t: 'hello', pid: 'p', name: 'ElevenChars', color: '#fff', shape: 'circle' }, { t: 'hello', pid: 'p', name: 'A', color: 1, shape: 'x' }];
  for (const m of bad) assert.equal(validMessage(m), false, JSON.stringify(m));
});

test('hello rejects colours and shapes outside the palette (they end up in the TV markup)', () => {
  const base = { t: 'hello', pid: 'p1', name: 'Mia', color: '#E69F00', shape: 'circle' };
  assert.equal(validMessage(base), true);
  assert.equal(validMessage({ ...base, color: '"><img src=x>' }), false);
  assert.equal(validMessage({ ...base, color: '#123456' }), false);
  assert.equal(validMessage({ ...base, shape: '<script>' }), false);
  assert.equal(validMessage({ ...base, pid: 'a b"' }), false);
});
