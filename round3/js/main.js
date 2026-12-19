import * as THREE from 'three';
import { VERSION } from './config.js';
import { getDevice } from './device.js';
import { createRenderer } from './render/renderer.js';

const dev = getDevice();
const canvas = document.getElementById('game');
const R = createRenderer(canvas, { quality: dev.quality, showFps: dev.fps, governor: dev.gov });
R.scene.background = new THREE.Color(0x56B4E9);
R.scene.fog = new THREE.Fog(0x56B4E9, 120, 300);
R.scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-3, 6, 2); R.scene.add(sun);
const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshLambertMaterial({ color: 0xE69F00 }));
R.scene.add(box); R.camera.position.set(0, 2, 6); R.camera.lookAt(0, 0, 0);

window.__jtj = { version: VERSION, info: () => R.info() };
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  R.frame(dt * 1000);
  box.rotation.y += dt; box.rotation.x += dt * 0.5;
  R.render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
