// Chase, aim, garage and evolve cameras with shake and speed FOV (section 6).
import * as THREE from 'three';

export function createChaseCamera(camera) {
  const pos = new THREE.Vector3(4.6, 3, 3.6), look = new THREE.Vector3(0, 1, -1);
  const tp = new THREE.Vector3(), tl = new THREE.Vector3(), mirrored = new THREE.Vector3();
  let mode = 'garage', fov = 60;
  let shakeAmt = 0, shakeT = 0, shakeDur = 1, kick = 0, kickT = 0, kickDur = 1;

  function targets(car) {
    switch (mode) {
      case 'chase': tp.set(car.x * 0.6, 3 + car.y * 0.5, car.z - 7); tl.set(car.x * 0.6, 1 + car.y * 0.3, car.z + 10); break;
      case 'aim': tp.set(7.6, 3.2, -4.6); tl.set(0.2, 1.3, -1.9); break;
      case 'evolve': tp.set(3.4, 2.3, -4.4); tl.set(0, 1.2, -1); break;
      default: tp.set(5.6, 3.5, -5.6); tl.set(0, 1.0, -1); break; // garage and title
    }
  }
  const api = {
    mode(name) { mode = name; },
    getMode: () => mode,
    snap(car) { targets(car); pos.copy(tp); look.copy(tl); },
    update(car, dt) {
      targets(car);
      const chase = mode === 'chase';
      const kxy = chase ? 6 : 4, kz = chase ? 14 : 4, kl = chase ? 12 : 5;
      pos.x += (tp.x - pos.x) * (1 - Math.exp(-kxy * dt));
      pos.y += (tp.y - pos.y) * (1 - Math.exp(-kxy * dt));
      pos.z += (tp.z - pos.z) * (1 - Math.exp(-kz * dt));
      look.x += (tl.x - look.x) * (1 - Math.exp(-kl * dt));
      look.y += (tl.y - look.y) * (1 - Math.exp(-kl * dt));
      look.z += (tl.z - look.z) * (1 - Math.exp(-kl * dt));
      let sx = 0, sy = 0;
      if (shakeT > 0) {
        shakeT -= dt;
        const k = Math.max(0, shakeT / shakeDur) * shakeAmt;
        sx = (Math.random() - 0.5) * 2 * k; sy = (Math.random() - 0.5) * 2 * k;
      }
      // The scene is mirrored in x (see main.js) so that +x is the driver's right; mirror the camera too.
      camera.position.set(-(pos.x + sx), pos.y + sy, pos.z);
      mirrored.set(-look.x, look.y, look.z);
      camera.lookAt(mirrored);
      let target = 60;
      if (chase) target += 15 * Math.min(1, Math.max(0, car.v || 0) / 60);
      if (kickT > 0) { kickT -= dt; target += kick * Math.max(0, kickT / kickDur); }
      fov += (target - fov) * (1 - Math.exp(-8 * dt));
      if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    shake(amount, seconds) { shakeAmt = amount; shakeDur = seconds; shakeT = seconds; },
    kickFov(deg, seconds) { kick = deg; kickDur = seconds; kickT = seconds; },
  };
  return api;
}
