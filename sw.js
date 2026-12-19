// Offline cache for the whole game. Bump VERSION when files change.
const VERSION = 'sevo-v3';
const FILES = ['./', 'index.html', 'controller.html', 'manifest.webmanifest', 'css/style.css',
  'js/main.js', 'js/sim.js', 'js/save.js', 'js/audio.js', 'js/input.js', 'js/net.js', 'js/cars.js', 'js/world.js', 'js/ui.js',
  'vendor/three.module.min.js', 'vendor/peerjs.min.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // network first so updates arrive, cache as the offline fallback
  // no-cache: skip the HTTP cache (GitHub Pages sends max-age=600) so a new push never mixes with old modules; only keep good responses
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});
