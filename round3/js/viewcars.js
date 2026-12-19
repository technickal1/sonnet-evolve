// ?view=cars: all 8 cars in a row on turntables, for checking silhouettes.
import * as THREE from 'three';
import { buildCar, createCarMaterials } from './render/cars.js';
import { part, cyl, mergeParts } from './render/geo.js';

export function setupCarsView(R) {
  const mats = createCarMaterials();
  const scene = R.scene;
  scene.background = new THREE.Color(0x7EC8F0);
  scene.fog = null;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667766, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-4, 8, 6); scene.add(sun);
  const floor = new THREE.Mesh(mergeParts([part(cyl(60, 60, 0.1, 24), '#7BC96F', 0, -0.05, 0)]), mats.basic);
  scene.add(floor);
  const cars = [];
  for (let i = 0; i < 8; i++) {
    const c = buildCar(i, mats);
    const x = ((i % 4) - 1.5) * 5.2, z = i < 4 ? -3.5 : 3.5;
    const pad = new THREE.Mesh(mergeParts([part(cyl(2.3, 2.3, 0.12, 20), '#2A2A44', 0, 0.06, 0)]), mats.basic);
    pad.position.set(x, 0, z);
    c.group.position.set(x, 0.12, z);
    scene.add(pad, c.group);
    cars.push(c);
  }
  R.camera.fov = 42; R.camera.updateProjectionMatrix();
  R.camera.position.set(0, 9.5, 21); R.camera.lookAt(0, 0.8, 0);
  let t = 0;
  return { update(dt) { t += dt; cars.forEach((c, i) => { c.group.rotation.y = t * 0.6 + i * 0.4; c.wheelSpin(6, dt); if (c.flame) c.flame.scale.z = 0.8 + 0.3 * Math.sin(t * 30); }); } };
}
