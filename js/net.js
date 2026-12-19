// Room-code phone controllers over WebRTC, brokered by the public PeerJS server.
// Host side (TV or big screen). The game keeps working if this never connects.
import { setSrc, clearSrc, input } from './input.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';     // no I, L, O to avoid look-alikes
export function makeCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}
export const peerId = (code) => 'sonnet-evolve-' + code;

export const net = { code: '', status: 'off', phones: 0, onMessage: null };
const conns = new Map();
let peer = null, sameTries = 0, newTries = 0;
const CODE_KEY = 'sevo-host-code';
const savedCode = () => { try { const c = localStorage.getItem(CODE_KEY); return c && /^[A-Z]{4}$/.test(c) ? c : ''; } catch (e) { return ''; } };
const saveCode = (c) => { try { localStorage.setItem(CODE_KEY, c); } catch (e) { /* ignore */ } };

// The room code is kept in localStorage so a TV page reload keeps the same code and phones reconnect by themselves.
export function startHost(onChange, code) {
  if (!window.Peer) { net.status = 'off'; onChange(); return; }
  net.code = code || savedCode() || makeCode(); net.status = 'connecting'; onChange();
  try {
    peer = new window.Peer(peerId(net.code), { debug: 0 });
  } catch (e) { net.status = 'off'; onChange(); return; }
  peer.on('open', () => { saveCode(net.code); net.status = 'ready'; onChange(); });
  peer.on('error', (err) => {
    if (err && err.type === 'unavailable-id') {
      // the broker may still hold our old id for a few seconds after a reload: retry the same code, then take a new one
      const retry = sameTries++ < 4, again = retry ? net.code : makeCode();
      if (!retry && newTries++ >= 5) { net.status = 'offline'; onChange(); return; }
      try { peer.destroy(); } catch (e) { /* ignore */ }
      setTimeout(() => startHost(onChange, again), retry ? 2500 : 0); return;
    }
    if (err && err.type === 'peer-unavailable') return;
    if (net.status !== 'ready') { net.status = 'offline'; onChange(); }
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
  peer.on('connection', (c) => {
    const id = c.peer;
    c.on('open', () => { conns.set(id, c); net.phones = conns.size; onChange(); c.send({ k: 'hello' }); });
    c.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.k === 'in') {
        let any = false;
        for (const b of ['left', 'right', 'up', 'down', 'ok', 'back']) { setSrc('net-' + id, b, !!m[b]); any = any || !!m[b]; }
        if (any) input.device = 'phone';
      }
      if (net.onMessage) net.onMessage(m);
    });
    const drop = () => { conns.delete(id); clearSrc('net-' + id); net.phones = conns.size; onChange(); };
    c.on('close', drop); c.on('error', drop);
  });
}
export function broadcast(msg) {
  for (const c of conns.values()) { try { if (c.open) c.send(msg); } catch (e) { /* ignore */ } }
}
