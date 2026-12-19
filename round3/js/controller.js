// Phone controller page (section 8).
import { ALPHABET, isCode, normalizeCode } from './roomcode.js';
import { createClient } from './net.js';
import { shapeSvg } from './ui.js';
import { PALETTE } from './config.js';

const q = new URLSearchParams(location.search);
const mode = q.get('net') === 'local' ? 'local' : 'peer';
const $ = (id) => document.getElementById(id);
const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const get = (k, d) => { try { return (store && store.getItem(k)) || d; } catch (e) { return d; } };
const set = (k, v) => { try { store && store.setItem(k, v); } catch (e) { /* ignore */ } };

const pid = get('jtj3.pid', '') || ('p' + Math.random().toString(36).slice(2, 10));
set('jtj3.pid', pid);
let colorIdx = Number(get('jtj3.color', '0')) % 6;
$('name').value = get('jtj3.name', '');

// ----- join form -----
const boxes = [...document.querySelectorAll('#code input')];
const roomParam = (q.get('room') || '').toUpperCase();
if (isCode(roomParam)) roomParam.split('').forEach((c, i) => { boxes[i].value = c; });
boxes.forEach((b, i) => {
  b.addEventListener('input', () => {
    b.value = b.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (b.value && !ALPHABET.includes(b.value)) b.value = '';
    if (b.value && i < 3) boxes[i + 1].focus();
  });
  b.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !b.value && i > 0) boxes[i - 1].focus(); });
});
const picks = $('picks');
PALETTE.players.forEach((c, i) => {
  const b = document.createElement('button');
  b.className = 'pick'; b.innerHTML = shapeSvg(PALETTE.shapes[i], c);
  b.setAttribute('aria-label', PALETTE.shapes[i]);
  b.setAttribute('aria-pressed', String(i === colorIdx));
  b.addEventListener('click', () => { colorIdx = i; set('jtj3.color', String(i)); [...picks.children].forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); });
  picks.appendChild(b);
});

// ----- play screens -----
let client = null, steerDir = 0, steerTimer = null, lastState = null;
const screens = ['garage', 'aim', 'run', 'okp', 'spec'];
function show(name) { screens.forEach((s) => { $(s).hidden = s !== name; }); }
function send(msg) { if (client) client.send(msg); }
const fmt = (n) => (n === null || n === undefined ? 'MAX' : Math.round(n).toLocaleString('en-US'));

function render(st) {
  lastState = st;
  const mine = st.driver && st.driver.pid === pid;
  $('who').innerHTML = shapeSvg(PALETTE.shapes[colorIdx], PALETTE.players[colorIdx]) + '<span>' + ($('name').value || 'Me').replace(/[<>&]/g, '') + '</span>';
  if (!mine) {
    show('spec');
    $('next').textContent = st.driver ? `${st.driver.name} is driving. Next up: ${st.next}` : '';
    return;
  }
  // The button label follows the TV (st.aim), so a double tap the TV ignored cannot leave the phone saying the wrong thing.
  $('b-aim').textContent = st.aim ? 'LET GO!' : 'PULL!';
  const resume = st.screen === 'pause';
  $('b-ok').textContent = resume ? 'RESUME' : 'OK';
  $('b-ok').dataset.b = resume ? 'resume' : 'ok';
  switch (st.screen) {
    case 'title': case 'garage': {
      show('garage');
      $('coins').textContent = `${fmt(st.coins)} coins`;
      $('t-car').textContent = st.canEvolve ? 'EVOLVE!' : 'CAR';
      for (const [k, el] of [['launcher', 'launcher'], ['car', 'car'], ['coins', 'coins']]) {
        const cost = st.costs[k];
        $('p-' + el).textContent = cost === null ? 'MAX' : (st.coins >= cost ? 'BUY ' : '🔒 ') + fmt(cost);
        const b = $('b-' + el); b.classList.toggle('ok', cost !== null && st.coins >= cost); b.classList.toggle('no', !(cost !== null && st.coins >= cost));
      }
      break;
    }
    case 'aim': show('aim'); break;
    case 'run': show('run'); break;
    default: show('okp'); break;
  }
}

// ----- buttons -----
document.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => { send({ t: 'btn', b: b.dataset.b }); if (navigator.vibrate) navigator.vibrate(8); }));
$('b-aim').addEventListener('click', () => { send({ t: 'btn', b: 'ok' }); if (navigator.vibrate) navigator.vibrate(8); });
function steer(dir) {
  steerDir = dir; send({ t: 'steer', s: dir });
  clearInterval(steerTimer);
  if (dir !== 0) steerTimer = setInterval(() => send({ t: 'steer', s: steerDir }), 250);
  $('b-left').classList.toggle('on', dir === -1); $('b-right').classList.toggle('on', dir === 1);
}
for (const [id, dir] of [['b-left', -1], ['b-right', 1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); steer(dir); });
  const up = () => { if (steerDir === dir) steer(0); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}
window.addEventListener('blur', () => steer(0));
document.addEventListener('visibilitychange', () => { if (document.hidden) steer(0); else requestWake(); });

// ----- join -----
let wake = null;
async function requestWake() { try { if ('wakeLock' in navigator && !document.hidden) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } }
$('joinbtn').addEventListener('click', () => {
  const code = normalizeCode(boxes.map((b) => b.value || ' ').join(''));
  if (!isCode(code)) { $('joinmsg').textContent = 'Type the 4 letters from the TV.'; return; }
  const name = ($('name').value.trim() || 'Player').slice(0, 10);
  $('name').value = name; set('jtj3.name', name); set('jtj3.color', String(colorIdx));
  $('joinmsg').textContent = 'Joining…';
  const hello = { t: 'hello', pid, name, color: PALETTE.players[colorIdx], shape: PALETTE.shapes[colorIdx] };
  if (client) client.close();
  client = createClient({
    mode, code, hello,
    onStatus: (s) => { $('banner').hidden = s === 'connected'; if (s === 'offline') $('joinmsg').textContent = 'Phone play is not available in this browser.'; },
    onMessage: (m) => {
      if (m.t === 'welcome') { $('join').hidden = true; $('play').hidden = false; show('spec'); $('next').textContent = 'Waiting for the TV…'; requestWake(); }
      else if (m.t === 'state') { $('join').hidden = true; $('play').hidden = false; render(m); }
      else if (m.t === 'buzz' && navigator.vibrate) navigator.vibrate(m.ms);
    },
  });
  window.__ctl = { client, get state() { return lastState; } };
});
if (isCode(roomParam) && get('jtj3.name', '')) { /* returning player: still wait for a tap so the browser allows wake lock and vibration */ }

// Offline support: cache the game files (sw.js). Skipped on file: pages and in unsupported browsers.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const reg = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
}
