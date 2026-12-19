// The 8 cars and Bolt, built from primitives (section 2). Front of every car faces +z.
import * as THREE from 'three';
import { box, cyl, cone, sphere, ico, part, mergeParts, createMaterials } from './geo.js';

export const createCarMaterials = createMaterials;
const PI = Math.PI;

// ---- shared wheel: radius 1, width 1, axis along x; scaled per instance ----
let wheelGeo = null;
function getWheelGeo() {
  if (wheelGeo) return wheelGeo;
  const parts = [
    part(cyl(1, 1, 1, 10), '#23232E', 0, 0, 0, { rz: PI / 2 }),
    part(cyl(0.55, 0.55, 1.08, 10), '#D8D8E0', 0, 0, 0, { rz: PI / 2 }),
    part(box(1.14, 0.2, 1.7), '#8A8A98'),
    part(box(1.14, 1.7, 0.2), '#8A8A98'),
  ];
  wheelGeo = mergeParts(parts);
  return wheelGeo;
}

// ---- Bolt, the little round robot ----
function bolt(x, y, z, { arms = false, scale = 1 } = {}) {
  const s = scale;
  const p = [
    part(sphere(0.3 * s, 10, 8), '#EEF3FA', x, y, z),
    part(box(0.4 * s, 0.14 * s, 0.1 * s), '#1B1B2F', x, y + 0.03 * s, z + 0.27 * s),
    part(box(0.08 * s, 0.07 * s, 0.04 * s), '#F0E442', x - 0.09 * s, y + 0.03 * s, z + 0.33 * s),
    part(box(0.08 * s, 0.07 * s, 0.04 * s), '#F0E442', x + 0.09 * s, y + 0.03 * s, z + 0.33 * s),
    part(cyl(0.025 * s, 0.025 * s, 0.26 * s, 5), '#9AA3B2', x, y + 0.4 * s, z),
    part(sphere(0.07 * s, 6, 5), '#D55E00', x, y + 0.56 * s, z),
    part(cyl(0.2 * s, 0.24 * s, 0.3 * s, 8), '#9AA3B2', x, y - 0.32 * s, z),
  ];
  if (arms) {
    p.push(part(cyl(0.05 * s, 0.05 * s, 0.5 * s, 5), '#9AA3B2', x - 0.32 * s, y - 0.1 * s, z, { rz: -0.5 }));
    p.push(part(cyl(0.05 * s, 0.05 * s, 0.5 * s, 5), '#9AA3B2', x + 0.32 * s, y - 0.1 * s, z, { rz: 0.5 }));
  }
  return p;
}

// ---- the eight designs: {parts, wheels:[x,y,z]x4 (front pair first), r, w, exhaust, height, length, flame} ----
const DESIGNS = [
  // 0 Crate Cart
  () => {
    const wood = '#C98A4B', dark = '#8A5A2B';
    const p = [
      part(box(1.5, 0.75, 1.7), wood, 0, 0.78, 0),
      part(box(1.6, 0.1, 1.8), dark, 0, 1.18, 0),
      part(box(0.12, 0.8, 0.12), dark, -0.75, 0.8, 0.85), part(box(0.12, 0.8, 0.12), dark, 0.75, 0.8, 0.85),
      part(box(0.12, 0.8, 0.12), dark, -0.75, 0.8, -0.85), part(box(0.12, 0.8, 0.12), dark, 0.75, 0.8, -0.85),
      part(box(1.55, 0.08, 0.1), dark, 0, 0.9, 0.86), part(box(1.55, 0.08, 0.1), dark, 0, 0.65, 0.86),
      part(box(0.9, 0.06, 0.06), '#E8D9A8', 0, 0.55, 1.5), part(box(0.06, 0.06, 0.7), '#E8D9A8', -0.45, 0.55, 1.15), part(box(0.06, 0.06, 0.7), '#E8D9A8', 0.45, 0.55, 1.15),
      part(box(0.1, 0.1, 0.6), dark, 0, 0.45, 1.25),
      ...bolt(0, 1.45, -0.1, { arms: true }),
    ];
    return { parts: p, wheels: [[-0.9, 0.35, 0.6], [0.9, 0.35, 0.6], [-0.9, 0.35, -0.6], [0.9, 0.35, -0.6]], r: 0.35, w: 0.08, exhaust: [0, 0.4, -1], height: 2.1, length: 1.8 };
  },
  // 1 Putter: open go-kart
  () => {
    const red = '#2A9D8F';
    const p = [
      part(box(1.4, 0.25, 2.6), red, 0, 0.42, 0),
      part(box(1.0, 0.12, 0.9), red, 0, 0.55, 1.1), // nose
      part(box(1.6, 0.14, 0.2), '#D8D8E0', 0, 0.4, 1.45), // front bumper
      part(box(0.9, 0.55, 0.2), '#2A2A44', 0, 0.85, -0.15), // seat back
      part(box(0.9, 0.12, 0.7), '#2A2A44', 0, 0.58, 0.15), // seat
      part(cyl(0.2, 0.2, 0.08, 8), '#1B1B2F', 0, 1.0, 0.55, { rx: 1.0 }), // steering wheel
      part(cyl(0.04, 0.04, 0.45, 5), '#8A8A98', 0, 0.8, 0.45, { rx: 0.5 }),
      part(box(0.55, 0.4, 0.55), '#6B6B7A', 0, 0.75, -0.95), // lawnmower engine
      part(box(0.25, 0.18, 0.25), '#F0E442', 0, 1.02, -0.95), // pull-cord handle block
      part(cyl(0.07, 0.07, 0.55, 6), '#C0C0CC', 0.3, 0.95, -1.15), // exhaust
      ...bolt(0, 1.3, -0.1, { scale: 0.95 }),
    ];
    return { parts: p, wheels: [[-0.85, 0.32, 0.9], [0.85, 0.32, 0.9], [-0.85, 0.32, -0.9], [0.85, 0.32, -0.9]], r: 0.32, w: 0.3, exhaust: [0.3, 1.2, -1.2], height: 1.9, length: 2.8 };
  },
  // 2 Tin Can: rusty round hatchback
  () => {
    const rust = '#B5651D';
    const p = [
      part(sphere(0.5, 12, 8), rust, 0, 0.95, 0, { sx: 1.8, sy: 1.15, sz: 3.0 }),
      part(box(1.5, 0.35, 2.8), '#8F4F1A', 0, 0.55, 0),
      part(box(0.06, 0.5, 0.9), '#8A4614', 0.9, 0.95, 0.1), part(box(0.06, 0.5, 0.9), '#8A4614', -0.9, 0.95, 0.1), // dented doors
      part(box(1.3, 0.38, 1.0), '#9DB8D6', 0, 1.3, 0.35), // windshield band
      part(box(0.12, 0.05, 1.3), '#2A2A44', -0.5, 1.58, -0.2), part(box(0.12, 0.05, 1.3), '#2A2A44', 0.5, 1.58, -0.2), // roof rack rails
      part(box(1.1, 0.05, 0.1), '#2A2A44', 0, 1.58, 0.3), part(box(1.1, 0.05, 0.1), '#2A2A44', 0, 1.58, -0.7),
      part(box(0.7, 0.3, 0.5), '#E69F00', 0, 1.78, -0.2), // luggage
      part(cyl(0.12, 0.12, 0.08, 8), '#F0E442', -0.5, 0.78, 1.45, { rx: PI / 2 }), part(cyl(0.12, 0.12, 0.08, 8), '#F0E442', 0.5, 0.78, 1.45, { rx: PI / 2 }),
      ...bolt(0, 1.25, 0.1, { scale: 0.7 }),
    ];
    return { parts: p, wheels: [[-0.85, 0.38, 0.95], [0.85, 0.38, 0.95], [-0.85, 0.38, -0.95], [0.85, 0.38, -0.95]], r: 0.38, w: 0.3, exhaust: [0.45, 0.35, -1.5], height: 2.0, length: 3.0 };
  },
  // 3 Mud Pup: chunky pickup
  () => {
    const g = '#5B7F3B', mud = '#6B4A2B';
    const p = [
      part(box(1.9, 0.7, 3.4), g, 0, 1.05, 0),
      part(box(1.7, 0.7, 1.3), g, 0, 1.7, 0.5), // cab
      part(box(1.5, 0.35, 1.0), '#9DB8D6', 0, 1.78, 0.62), // window
      part(box(1.9, 0.12, 1.5), '#3E5A28', 0, 1.46, -1.1), // bed floor
      part(box(0.1, 0.45, 1.6), g, -0.9, 1.75, -1.0), part(box(0.1, 0.45, 1.6), g, 0.9, 1.75, -1.0), part(box(1.9, 0.45, 0.1), g, 0, 1.75, -1.8),
      part(cyl(0.45, 0.45, 0.25, 10), '#23232E', 0, 1.95, -1.1, { rz: PI / 2 }), part(cyl(0.22, 0.22, 0.28, 8), '#D8D8E0', 0, 1.95, -1.1, { rz: PI / 2 }), // spare wheel
      part(box(1.5, 0.3, 0.12), '#2A2A44', 0, 0.85, 1.75), // front bumper
      part(box(0.3, 0.15, 0.08), '#F0E442', -0.65, 1.1, 1.72), part(box(0.3, 0.15, 0.08), '#F0E442', 0.65, 1.1, 1.72),
      part(box(0.5, 0.2, 0.06), mud, -0.95, 0.85, 0.5), part(box(0.4, 0.25, 0.06), mud, 0.95, 0.8, -0.6), part(box(0.6, 0.2, 0.06), mud, -0.95, 0.8, -1.2),
      ...bolt(0, 1.95, 0.55, { scale: 0.75 }),
    ];
    return { parts: p, wheels: [[-1.0, 0.55, 1.1], [1.0, 0.55, 1.1], [-1.0, 0.55, -1.1], [1.0, 0.55, -1.1]], r: 0.55, w: 0.45, exhaust: [-0.6, 0.55, -1.8], height: 2.4, length: 3.5 };
  },
  // 4 Beach Bus: tall two-tone camper van with a surfboard
  () => {
    const p = [
      part(box(1.9, 0.9, 3.3), '#F4A261', 0, 1.0, 0),
      part(box(1.9, 0.95, 3.3), '#FFF1D0', 0, 1.95, 0),
      part(box(1.94, 0.1, 3.34), '#E76F51', 0, 1.47, 0), // belt line
      part(box(1.5, 0.45, 0.08), '#2A2A44', 0, 2.05, 1.66), // windshield
      part(box(0.06, 0.4, 2.2), '#2A6F97', 0.97, 2.05, -0.15), part(box(0.06, 0.4, 2.2), '#2A6F97', -0.97, 2.05, -0.15), // side windows
      part(box(1.6, 0.18, 2.6), '#FFF1D0', 0, 2.5, -0.3), // pop-up roof
      part(box(0.55, 0.06, 3.4), '#56B4E9', 0.2, 2.65, -0.1, { rz: 0.05 }), part(box(0.18, 0.07, 3.0), '#FFFFFF', 0.2, 2.67, -0.1), // surfboard
      part(cone(0.28, 0.6, 6), '#56B4E9', 0.2, 2.65, 1.85, { rx: PI / 2 }),
      part(cyl(0.2, 0.2, 0.1, 8), '#F0E442', -0.6, 1.05, 1.67, { rx: PI / 2 }), part(cyl(0.2, 0.2, 0.1, 8), '#F0E442', 0.6, 1.05, 1.67, { rx: PI / 2 }),
      part(box(1.7, 0.2, 0.16), '#D8D8E0', 0, 0.6, 1.7),
      ...bolt(0, 2.2, 1.0, { scale: 0.7 }),
    ];
    return { parts: p, wheels: [[-0.95, 0.42, 1.1], [0.95, 0.42, 1.1], [-0.95, 0.42, -1.1], [0.95, 0.42, -1.1]], r: 0.42, w: 0.3, exhaust: [0.6, 0.45, -1.7], height: 2.9, length: 3.5 };
  },
  // 5 Thunderbug: long-hood muscle car with twin stripes
  () => {
    const red = '#CC2936';
    const p = [
      part(box(1.9, 0.6, 3.9), red, 0, 0.65, 0),
      part(box(1.5, 0.5, 1.4), '#2A2A44', 0, 1.15, -0.35), // cabin glass
      part(box(1.6, 0.12, 1.2), red, 0, 1.45, -0.35), // roof
      part(box(1.7, 0.3, 0.7), red, 0, 0.9, 1.1), // hood
      part(box(0.55, 0.2, 0.8), '#2A2A44', 0, 1.1, 1.15), // hood scoop
      part(box(0.2, 0.04, 3.9), '#FFFFFF', -0.35, 0.99, 0), part(box(0.2, 0.04, 3.9), '#FFFFFF', 0.35, 0.99, 0), // twin stripes
      part(box(0.2, 0.04, 1.2), '#FFFFFF', -0.35, 1.52, -0.35), part(box(0.2, 0.04, 1.2), '#FFFFFF', 0.35, 1.52, -0.35),
      part(box(1.8, 0.1, 0.5), '#2A2A44', 0, 1.1, -1.9), part(box(0.1, 0.25, 0.1), '#2A2A44', -0.7, 0.98, -1.85), part(box(0.1, 0.25, 0.1), '#2A2A44', 0.7, 0.98, -1.85), // spoiler
      part(cyl(0.16, 0.16, 0.1, 8), '#F0E442', -0.65, 0.85, 1.97, { rx: PI / 2 }), part(cyl(0.16, 0.16, 0.1, 8), '#F0E442', 0.65, 0.85, 1.97, { rx: PI / 2 }),
      part(cyl(0.1, 0.1, 0.5, 6), '#C0C0CC', -0.5, 0.35, -2.0, { rx: PI / 2 }), part(cyl(0.1, 0.1, 0.5, 6), '#C0C0CC', 0.5, 0.35, -2.0, { rx: PI / 2 }),
      ...bolt(0, 1.7, -0.3, { scale: 0.62 }),
    ];
    return { parts: p, wheels: [[-0.98, 0.42, 1.35], [0.98, 0.42, 1.35], [-0.98, 0.42, -1.25], [0.98, 0.42, -1.25]], r: 0.42, w: 0.4, exhaust: [0.5, 0.4, -2.25], height: 2.1, length: 4.0 };
  },
  // 6 Dust Devil: rally hatch with roof light bar, mud flaps, number roundel
  () => {
    const blue = '#1D70B8';
    const p = [
      part(box(1.85, 0.75, 3.1), blue, 0, 0.85, 0),
      part(box(1.6, 0.6, 1.9), blue, 0, 1.45, -0.25),
      part(box(1.5, 0.4, 0.08), '#2A2A44', 0, 1.5, 0.72, { rx: -0.35 }), // windshield
      part(box(1.62, 0.36, 1.2), '#2A2A44', 0, 1.5, -0.55), // side glass band
      part(box(1.2, 0.14, 0.3), '#2A2A44', 0, 1.82, 0.35), // light bar
      part(box(0.2, 0.12, 0.2), '#F0E442', -0.45, 1.93, 0.35), part(box(0.2, 0.12, 0.2), '#F0E442', -0.15, 1.93, 0.35), part(box(0.2, 0.12, 0.2), '#F0E442', 0.15, 1.93, 0.35), part(box(0.2, 0.12, 0.2), '#F0E442', 0.45, 1.93, 0.35),
      part(box(0.7, 0.04, 0.5), '#2A2A44', -0.4, 1.28, 1.0), part(box(0.7, 0.04, 0.5), '#2A2A44', 0.4, 1.28, 1.0), // hood vents
      part(cyl(0.3, 0.3, 0.06, 10), '#FFFFFF', 0.95, 1.0, 0.1, { rz: PI / 2 }), part(cyl(0.16, 0.16, 0.08, 10), '#1B1B2F', 0.96, 1.0, 0.1, { rz: PI / 2 }),
      part(cyl(0.3, 0.3, 0.06, 10), '#FFFFFF', -0.95, 1.0, 0.1, { rz: PI / 2 }), part(cyl(0.16, 0.16, 0.08, 10), '#1B1B2F', -0.96, 1.0, 0.1, { rz: PI / 2 }),
      part(box(0.08, 0.4, 0.4), '#1B1B2F', -0.95, 0.5, -0.9), part(box(0.08, 0.4, 0.4), '#1B1B2F', 0.95, 0.5, -0.9), // mud flaps
      part(box(0.08, 0.4, 0.4), '#1B1B2F', -0.95, 0.5, 1.1), part(box(0.08, 0.4, 0.4), '#1B1B2F', 0.95, 0.5, 1.1),
      part(box(2.1, 0.12, 0.2), '#2A2A44', 0, 0.55, 1.58), part(cyl(0.14, 0.14, 0.1, 8), '#F0E442', -0.6, 0.95, 1.58, { rx: PI / 2 }), part(cyl(0.14, 0.14, 0.1, 8), '#F0E442', 0.6, 0.95, 1.58, { rx: PI / 2 }),
      ...bolt(0, 1.95, -0.2, { scale: 0.62 }),
    ];
    return { parts: p, wheels: [[-0.98, 0.42, 1.05], [0.98, 0.42, 1.05], [-0.98, 0.42, -1.05], [0.98, 0.42, -1.05]], r: 0.42, w: 0.38, exhaust: [0.5, 0.4, -1.65], height: 2.3, length: 3.3 };
  },
  // 7 Skylark: jet car with a needle nose, stub wings, tail fin and a glowing nozzle
  () => {
    const sil = '#DDE3EA';
    const p = [
      part(cyl(0.5, 0.6, 2.8, 10), sil, 0, 0.9, -0.2, { rx: PI / 2 }),
      part(cone(0.5, 2.0, 10), sil, 0, 0.9, 2.2, { rx: PI / 2 }), // needle nose (cone points +y, rotated to +z)
      part(box(2.6, 0.08, 0.9), '#CC2936', 0, 0.8, 0.0, { rz: 0.0 }), // stub wings
      part(box(0.1, 0.1, 0.9), '#CC2936', -1.3, 0.85, 0.0), part(box(0.1, 0.1, 0.9), '#CC2936', 1.3, 0.85, 0.0),
      part(box(0.1, 0.9, 0.9), '#CC2936', 0, 1.55, -1.5), // tail fin
      part(box(1.4, 0.07, 0.5), '#CC2936', 0, 0.95, -1.6), // tail plane
      part(sphere(0.38, 10, 8), '#9DD6F5', 0, 1.35, 0.5, { sy: 0.8, sz: 1.6 }), // canopy
      part(cyl(0.34, 0.42, 0.5, 10), '#2A2A44', 0, 0.9, -1.75, { rx: PI / 2 }), // nozzle
      part(cyl(0.22, 0.22, 0.12, 10), '#FFB000', 0, 0.9, -2.0, { rx: PI / 2 }),
      part(box(0.2, 0.04, 2.6), '#F0E442', 0, 1.4, -0.1), // racing stripe
      ...bolt(0, 1.45, 0.5, { scale: 0.55 }),
    ];
    return { parts: p, wheels: [[-0.85, 0.32, 1.0], [0.85, 0.32, 1.0], [-0.85, 0.32, -0.9], [0.85, 0.32, -0.9]], r: 0.32, w: 0.22, exhaust: [0, 0.9, -2.1], height: 2.1, length: 4.5, flame: [0, 0.9, -2.1] };
  },
];

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export function buildCar(tierIndex, materials) {
  const d = DESIGNS[tierIndex]();
  const group = new THREE.Group();
  const body = new THREE.Mesh(mergeParts(d.parts), materials.body);
  group.add(body);
  const wheels = new THREE.InstancedMesh(getWheelGeo(), materials.body, 4);
  wheels.frustumCulled = false;
  group.add(wheels);
  let flame = null;
  if (d.flame) {
    const fg = mergeParts([part(cone(0.3, 1.6, 8), '#FFB000', 0, 0, 0, { rx: -PI / 2 }), part(cone(0.16, 1.1, 8), '#FFF3B0', 0, 0, 0.1, { rx: -PI / 2 })]);
    flame = new THREE.Mesh(fg, materials.basic);
    flame.position.set(d.flame[0], d.flame[1], d.flame[2] - 0.8);
    group.add(flame);
  }
  let spin = 0, steer = 0;
  function writeWheels() {
    for (let i = 0; i < 4; i++) {
      const w = d.wheels[i];
      _e.set(spin, i < 2 ? steer * 0.45 : 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      _p.set(w[0], w[1], w[2]);
      _s.set(d.w, d.r, d.r);
      _m.compose(_p, _q, _s);
      wheels.setMatrixAt(i, _m);
    }
    wheels.instanceMatrix.needsUpdate = true;
  }
  writeWheels();
  return {
    group, wheels, flame, height: d.height, length: d.length,
    exhaustPoint: new THREE.Vector3(d.exhaust[0], d.exhaust[1], d.exhaust[2]),
    wheelSpin(radPerSec, dt) { spin += radPerSec * dt; writeWheels(); },
    setSteer(s) { if (Math.abs(s - steer) > 0.01) { steer = s; writeWheels(); } },
    setPitch(rad) { group.rotation.x = -rad; },
    dispose() { body.geometry.dispose(); },
  };
}
