// Junk to Jet service worker (task 11). Caches only names that start with "jtj3-".
// Keep VERSION equal to js/config.js VERSION (tests/sw.test.mjs checks it and the file list).
const VERSION = '3.0.3';
const CACHE = 'jtj3-' + VERSION;
const FILES = [
  './', 'index.html', 'controller.html', 'manifest.webmanifest',
  'css/game.css', 'css/controller.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'js/audio.js', 'js/config.js', 'js/controller.js', 'js/device.js', 'js/economy.js', 'js/game.js', 'js/input.js', 'js/keys.js',
  'js/main.js', 'js/net.js', 'js/physics.js', 'js/rng.js', 'js/roomcode.js', 'js/save.js', 'js/ui.js', 'js/viewcars.js', 'js/worldgen.js',
  'js/render/camera.js', 'js/render/cars.js', 'js/render/fx.js', 'js/render/geo.js', 'js/render/renderer.js', 'js/render/world.js',
  'vendor/BufferGeometryUtils.js', 'vendor/peerjs.min.js', 'vendor/qrcode.js', 'vendor/three.core.js', 'vendor/three.module.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('jtj3-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // PeerJS server and anything else: plain network, never cached
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic' && url.pathname.startsWith(new URL('./', self.location.href).pathname)) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const page = (url.pathname.endsWith('controller.html') ? await cache.match('controller.html') : null) || await cache.match('index.html');
        if (page) return page;
      }
      throw err;
    }
  })());
});
