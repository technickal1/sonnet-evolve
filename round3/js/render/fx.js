// One Points object for all particles (section 9). No allocation per frame.
import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { rgb } from './geo.js';

const KINDS = {
  coin:     { n: 8,  life: 0.55, spread: 3.5, up: 4.5, g: 9,  size: 1, colors: ['#F0E442', '#FFF8B0'] },
  straw:    { n: 16, life: 1.0,  spread: 6,   up: 6,   g: 16, size: 1, colors: ['#E0B84A', '#F2D27A', '#D55E00'] },
  dust:     { n: 8,  life: 0.7,  spread: 2.5, up: 1.6, g: -1, size: 1, colors: ['#E8DCC0', '#CBBF9F'] },
  sparkle:  { n: 20, life: 0.9,  spread: 5,   up: 4,   g: 4,  size: 1, colors: ['#FFFFFF', '#F0E442', '#FFD54A'] },
  confetti: { n: 44, life: 2.0,  spread: 7,   up: 9,   g: 9,  size: 1, colors: PALETTE.players.concat(['#FFFFFF']) },
  exhaust:  { n: 1,  life: 0.5,  spread: 0.4, up: 0.9, g: -0.5, size: 1, colors: ['#8A8A98', '#6B6B7A'] },
  flame:    { n: 2,  life: 0.22, spread: 0.5, up: 0.2, g: 0,  size: 1, colors: ['#FFB000', '#FFF3B0'] },
};

export function createFx(scene, quality, materials) {
  const N = quality === 'low' ? 200 : 400;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3);
  const life = new Float32Array(N), grav = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -1000;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(geo, materials.points);
  pts.frustumCulled = false;
  scene.add(pts);
  const cache = {};
  const colorsFor = (k) => cache[k] || (cache[k] = KINDS[k].colors.map((c) => rgb(c)));
  let head = 0, trailOn = false, trailT = 0;
  const follow = new THREE.Vector3();
  const counts = { total: 0 };

  function spawn(x, y, z, vx, vy, vz, l, c, g) {
    const i = head; head = (head + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    life[i] = l; grav[i] = g;
  }
  const api = {
    counts,
    burst(kind, p, colorHex) {
      const k = KINDS[kind]; if (!k) return;
      counts.total++; counts[kind] = (counts[kind] || 0) + 1;
      const cs = colorsFor(kind);
      const own = colorHex ? rgb(colorHex) : null;
      for (let i = 0; i < k.n; i++) {
        const a = Math.random() * Math.PI * 2, s = Math.random() * k.spread;
        const c = own && i % 2 === 0 ? own : cs[(Math.random() * cs.length) | 0];
        spawn(p.x, p.y, p.z, Math.cos(a) * s, k.up * (0.4 + Math.random() * 0.8), Math.sin(a) * s * (kind === 'dust' ? 0.5 : 1), k.life * (0.7 + Math.random() * 0.5), c, k.g);
      }
    },
    trail(on) { trailOn = on; trailT = 0; },
    follow(p) { follow.copy(p); },
    update(dt) {
      if (trailOn) {
        trailT += dt;
        while (trailT > 0.02) {
          trailT -= 0.02;
          const cs = colorsFor('sparkle');
          spawn(follow.x + (Math.random() - 0.5) * 0.8, follow.y + 0.6 + Math.random() * 0.6, follow.z - 1.4, (Math.random() - 0.5) * 1.5, Math.random() * 1.5, -1, 0.8, cs[1 + ((Math.random() * 2) | 0)], 0);
        }
      }
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -1000; continue; }
        vel[i * 3 + 1] -= grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < 0.02 && grav[i] > 0) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] = 0; vel[i * 3] *= 0.8; vel[i * 3 + 2] *= 0.8; }
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
  return api;
}
