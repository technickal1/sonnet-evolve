import * as THREE from 'three';
import { VERSION } from './config.js';
import { getDevice } from './device.js';
import { createRenderer } from './render/renderer.js';

const dev = getDevice();
const canvas = document.getElementById('game');
const R = createRenderer(canvas, { quality: dev.quality, showFps: dev.fps, governor: dev.gov });
window.__jtj = { version: VERSION, info: () => R.info() };

let view = null;
if (dev.view === 'cars') {
  const { setupCarsView } = await import('./viewcars.js');
  view = setupCarsView(R);
} else {
  R.scene.background = new THREE.Color(0x56B4E9);
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  R.frame(dt * 1000);
  if (view) view.update(dt);
  R.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
