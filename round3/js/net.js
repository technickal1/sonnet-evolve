// Transports for phone controllers (section 8): PeerJS in production, BroadcastChannel for tests (?net=local).
// ?net=off turns networking off (the TV shows the offline note).
import { makeCode, normalizeCode, peerId, validMessage } from './roomcode.js';
import { qrSvg } from './ui.js';

const DROP_MS = 8000;
const MAX_PLAYERS = 6;

function roomUrl(code, mode) {
  // The TV app serves the game from a fake origin; it sets JTJ_BASE to the real web address so phones can reach the controller page.
  const u = new URL('controller.html', window.JTJ_BASE || location.href);
  u.search = '';
  u.searchParams.set('room', code);
  if (mode === 'local') u.searchParams.set('net', 'local');
  return u.href;
}

export function createHost({ mode = 'peer', code, onPlayers = () => {}, onInput = () => {}, onStatus = () => {} } = {}) {
  let status = mode === 'off' ? 'offline' : 'connecting';
  let theCode = code || sessionStorage.getItem('jtj3.room') || makeCode();
  sessionStorage.setItem('jtj3.room', theCode);
  const players = new Map(); // pid -> {pid,name,color,shape,last,send}
  let peer = null, channel = null, timer = null, closed = false;

  const list = () => [...players.values()].map((p) => ({ pid: p.pid, name: p.name, color: p.color, shape: p.shape }));
  const notifyPlayers = () => onPlayers(list());
  const setStatus = (s) => { if (status !== s) { status = s; onStatus(s); } };

  function handle(from, data, sender, src) {
    if (!validMessage(data)) return false;
    if (data.t === 'hello') {
      let p = players.get(data.pid);
      if (!p && players.size >= MAX_PLAYERS) return false;
      // A seat belongs to the page that claimed it: a second page may only take it over once the first has gone quiet.
      if (p && p.src !== src && performance.now() - p.last < 3000) return false;
      const isNew = !p;
      p = p || { pid: data.pid };
      Object.assign(p, { name: data.name, color: data.color, shape: data.shape, last: performance.now(), send: sender, src });
      players.set(p.pid, p);
      sender({ t: 'welcome', pid: p.pid });
      if (isNew) notifyPlayers();
      onInput(p.pid, { t: 'hello' });
      return true;
    }
    const p = players.get(from);
    if (!p || p.src !== src) return false;
    p.last = performance.now(); p.send = sender;
    if (data.t === 'ping') return true;
    onInput(p.pid, data);
    return true;
  }

  function startLocal() {
    channel = new BroadcastChannel('jtj3-' + theCode);
    channel.onmessage = (e) => {
      const m = e.data;
      if (!m || m.to !== 'host') return;
      handle(m.from, m.msg, (msg) => channel.postMessage({ to: m.from, from: 'host', msg }), m.from);
    };
    setStatus('ready');
  }
  function startPeer(attempt = 0) {
    if (!window.Peer) { setStatus('offline'); return; }
    try {
      peer = new window.Peer(peerId(theCode), { debug: 0 });
    } catch (e) { setStatus('offline'); return; }
    clearTimeout(timer);
    timer = setTimeout(() => { if (status !== 'ready') setStatus('offline'); }, 8000);
    peer.on('open', () => { clearTimeout(timer); setStatus('ready'); });
    peer.on('error', (err) => {
      if (err && err.type === 'unavailable-id' && attempt < 5) {
        try { peer.destroy(); } catch (e) { /* ignore */ }
        theCode = makeCode(); sessionStorage.setItem('jtj3.room', theCode);
        startPeer(attempt + 1); onStatus(status);
      } else if (status !== 'ready') { clearTimeout(timer); setStatus('offline'); }
    });
    peer.on('connection', (conn) => {
      let pid = null;
      const send = (msg) => { try { if (conn.open) conn.send(msg); } catch (e) { /* ignore */ } };
      conn.on('data', (d) => {
        if (d && d.t === 'hello') { if (!pid || pid === d.pid) { if (handle(d.pid, d, send, conn.peer)) pid = d.pid; } return; }
        handle(pid, d, send, conn.peer);
      });
    });
  }

  if (mode === 'local') startLocal();
  else if (mode === 'peer') startPeer();

  const sweep = setInterval(() => {
    const now = performance.now(); let changed = false;
    for (const [pid, p] of players) if (now - p.last > DROP_MS) { players.delete(pid); changed = true; onInput(pid, { t: 'steer', s: 0 }); }
    if (changed) notifyPlayers();
  }, 1000);

  const api = {
    get code() { return theCode; },
    get status() { return status; },
    players: list,
    send(pid, msg) { const p = players.get(pid); if (p && p.send) p.send(msg); },
    broadcast(msg) { for (const p of players.values()) if (p.send) p.send(msg); },
    buzz(pid, ms) { api.send(pid, { t: 'buzz', ms }); },
    roomInfo() {
      const url = roomUrl(theCode, mode);
      return { code: theCode, status, url, shortUrl: url.replace(/^https?:\/\//, '').replace(/controller\.html\?room=/, '…?room='), qr: status === 'offline' ? '' : qrSvg(url) };
    },
    close() { closed = true; clearInterval(sweep); clearTimeout(timer); try { peer && peer.destroy(); } catch (e) { /* ignore */ } try { channel && channel.close(); } catch (e) { /* ignore */ } },
  };
  return api;
}

export function createClient({ mode = 'peer', code, hello, onMessage = () => {}, onStatus = () => {} } = {}) {
  code = normalizeCode(code);
  let channel = null, peer = null, conn = null, closed = false, retry = null, status = 'connecting';
  const setStatus = (s) => { if (s !== status) { status = s; onStatus(s); } };
  const pid = hello.pid;

  function sendRaw(msg) {
    if (mode === 'local') { channel.postMessage({ to: 'host', from: pid, msg }); return; }
    try { if (conn && conn.open) conn.send(msg); } catch (e) { /* ignore */ }
  }
  if (mode === 'local') {
    channel = new BroadcastChannel('jtj3-' + code);
    channel.onmessage = (e) => { const m = e.data; if (m && m.to === pid && validMessage(m.msg)) { setStatus('connected'); onMessage(m.msg); } };
    sendRaw(hello);
    retry = setInterval(() => { if (status !== 'connected') sendRaw(hello); }, 1500);
  } else {
    const connect = () => {
      if (closed || !peer || peer.destroyed || (conn && conn.open)) return;
      setStatus('connecting');
      conn = peer.connect(peerId(code), { reliable: true });
      conn.on('open', () => { sendRaw(hello); });
      conn.on('data', (d) => { if (validMessage(d)) { setStatus('connected'); onMessage(d); } });
      conn.on('close', () => setStatus('connecting'));
      conn.on('error', () => setStatus('connecting'));
    };
    if (!window.Peer) setStatus('offline');
    else {
      peer = new window.Peer({ debug: 0 });
      peer.on('open', connect);
      peer.on('error', () => setStatus('connecting'));
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
      // Until the TV answers, keep saying hello: the first one can be refused while a seat is still held by the old page.
      retry = setInterval(() => { if (status === 'connected') return; if (conn && conn.open) sendRaw(hello); else connect(); }, 2000);
    }
  }
  const ping = setInterval(() => sendRaw({ t: 'ping' }), 2000);
  return {
    send: sendRaw,
    get status() { return status; },
    close() { closed = true; clearInterval(retry); clearInterval(ping); try { channel && channel.close(); } catch (e) { /* ignore */ } try { peer && peer.destroy(); } catch (e) { /* ignore */ } },
  };
}
