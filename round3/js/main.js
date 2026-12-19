import * as THREE from 'three';
import { VERSION } from './config.js';
import { getDevice } from './device.js';
import { createRenderer } from './render/renderer.js';
import { createCarMaterials } from './render/cars.js';
import { loadSave } from './save.js';

const dev = getDevice();
dev.touch = dev.touch && !dev.tv;
const canvas = document.getElementById('game');
const R = createRenderer(canvas, { quality: dev.quality, showFps: dev.fps, governor: dev.gov });
window.__jtj = { version: VERSION, info: () => R.info() };

function safeStorage() { try { const s = window.localStorage; s.getItem('jtj3.probe'); return s; } catch (e) { return null; } }

let view = null, game = null;
if (dev.view === 'cars') {
  const { setupCarsView } = await import('./viewcars.js');
  view = setupCarsView(R);
} else {
  const [{ createWorld }, { createChaseCamera }, { createFx }, { createUI }, { createInput }, { createGame }, { createAudio }] = await Promise.all([
    import('./render/world.js'), import('./render/camera.js'), import('./render/fx.js'), import('./ui.js'), import('./input.js'), import('./game.js'), import('./audio.js'),
  ]);
  const materials = createCarMaterials();
  // Three.js looks down -z with +x on the right. The game drives toward +z with +x on the driver's right,
  // so the whole scene is mirrored in x (the renderer flips triangle winding for negative determinants).
  R.scene.scale.x = -1;
  R.scene.add(new THREE.HemisphereLight(0xffffff, 0x8A8A70, 1.15));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-4, 8, -3); R.scene.add(sun);
  const world = createWorld(R.scene, dev.quality, materials);
  const cam = createChaseCamera(R.camera);
  const fx = createFx(R.scene, dev.quality, materials);
  const ui = createUI(document.getElementById('ui'), { tv: dev.tv, touch: dev.touch });
  const input = createInput({ target: canvas, isTouch: dev.touch });
  const audio = createAudio();
  const storage = safeStorage();
  game = createGame({ R, world, cam, fx, ui, input, audio, storage, save: loadSave(storage), dev, materials });
  window.__jtj.game = game;
  window.__jtj.state = () => game.state();
  window.__jtj.setSave = (o) => game.setSave(o);
  if (dev.dev) {
    window.__jtj.devRun = (o) => game.devRun(o);
    window.__jtj.jumpTo = (s) => game.jumpTo(s);
    window.__jtj.world = world;
  }
  const { createHost } = await import('./net.js');
  const host = createHost({
    mode: dev.net === 'local' ? 'local' : (dev.net === 'off' ? 'off' : 'peer'),
    onPlayers: (list) => game.onPlayers(list),
    onInput: (pid, msg) => game.onNetMsg(pid, msg),
    onStatus: () => game.titleRoom(),
  });
  game.attachNet(host);
  window.__jtj.net = host;
  game.boot();
  document.getElementById('game').focus && document.getElementById('game').focus();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  R.frame(dt * 1000);
  if (view) view.update(dt);
  if (game) game.update(dt);
  R.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Offline support: cache the game files (sw.js). Skipped on file: pages and in unsupported browsers.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const reg = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
}
