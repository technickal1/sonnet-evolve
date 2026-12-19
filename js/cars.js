// Procedural low-poly cars. Six tiers, each with a different silhouette and a colorblind-safe
// (Okabe-Ito) color. Cars face -Z (forward).
import * as THREE from '../vendor/three.module.min.js';

const matCache = new Map();
export function mat(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {})));
  return matCache.get(key);
}
export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const vcMatFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2);
const coneGeo = new THREE.ConeGeometry(1, 1, 8);

// Merge many small parts (geometry + color + transform) into one vertex-colored geometry,
// so a whole car or gate costs one draw call instead of dozens.
export function mergeParts(parts) {
  const pos = [], nor = [], col = [], idx = []; let off = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  const tp = new THREE.Vector3(), ts = new THREE.Vector3();
  for (const p of parts) {
    const g = p.geo, P = g.attributes.position, N = g.attributes.normal;
    e.set(p.rot ? p.rot[0] : 0, p.rot ? p.rot[1] : 0, p.rot ? p.rot[2] : 0); q.setFromEuler(e);
    m.compose(tp.set(p.pos[0], p.pos[1], p.pos[2]), q, ts.set(p.scale[0], p.scale[1], p.scale[2])); nm.getNormalMatrix(m);
    c.set(p.color);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off);
    else for (let i = 0; i < P.count; i++) idx.push(i + off);
    off += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return out;
}
export const geos = { box: boxGeo, cone: coneGeo };

function box(parent, w, h, d, color, x, y, z, rx) {
  (parent.userData.parts = parent.userData.parts || []).push({ geo: boxGeo, color, pos: [x, y, z], scale: [w, h, d], rot: [rx || 0, 0, 0] });
}
function wheels(group, spec) {
  const list = [];
  for (const [x, z, r, w] of spec) {
    const holder = new THREE.Group(); holder.position.set(x, r, z);
    const mesh = new THREE.Mesh(mergeParts([
      { geo: wheelGeo, color: 0x222222, pos: [0, 0, 0], scale: [w, r, r] },
      { geo: wheelGeo, color: 0xdddddd, pos: [0, 0, 0], scale: [w + 0.04, r * 0.5, r * 0.5] },
      { geo: boxGeo, color: 0x888888, pos: [0, 0, 0], scale: [w + 0.06, r * 1.5, r * 0.25] },   // spoke so spinning is visible
    ]), vcMat);
    holder.add(mesh); group.add(holder); list.push(holder);
  }
  return list;
}
function lights(g, y, z, w) {
  box(g, 0.45, 0.22, 0.1, 0xffffff, -w, y, z, 0);
  box(g, 0.45, 0.22, 0.1, 0xffffff, w, y, z, 0);
}

const builders = [
  // 0 Rusty Roller: boxy cart with a crate
  (g) => {
    box(g, 2.0, 0.7, 3.4, 0xA0522D, 0, 0.95, 0);
    box(g, 1.7, 0.7, 1.3, 0x7a4a2a, 0, 1.6, 0.5);
    box(g, 1.5, 0.6, 1.0, 0xC9A66B, 0, 1.55, -0.8);     // crate
    box(g, 2.1, 0.12, 0.3, 0x555555, 0, 0.7, -1.75);    // bumper
    lights(g, 1.0, -1.72, 0.65);
    g.userData.wheels = wheels(g, [[-1.05, -1.1, 0.5, 0.35], [1.05, -1.1, 0.5, 0.35], [-1.05, 1.1, 0.5, 0.35], [1.05, 1.1, 0.5, 0.35]]);
  },
  // 1 Pip Pickup: blue truck with open bed
  (g) => {
    box(g, 2.1, 0.8, 4.0, 0x56B4E9, 0, 0.95, 0);
    box(g, 1.9, 0.8, 1.4, 0x3d8fc0, 0, 1.7, -0.7);       // cab
    box(g, 1.7, 0.3, 0.1, 0xCFEFFF, 0, 1.8, -1.42);      // windshield
    box(g, 1.9, 0.35, 1.6, 0x2f6f99, 0, 1.45, 1.1);      // bed walls
    lights(g, 1.05, -2.02, 0.7);
    g.userData.wheels = wheels(g, [[-1.1, -1.3, 0.55, 0.4], [1.1, -1.3, 0.55, 0.4], [-1.1, 1.3, 0.6, 0.45], [1.1, 1.3, 0.6, 0.45]]);
  },
  // 2 Zippy Hatch: green hatchback
  (g) => {
    box(g, 2.1, 0.75, 3.9, 0x009E73, 0, 0.9, 0);
    box(g, 1.85, 0.75, 2.1, 0x00805c, 0, 1.6, 0.35);
    box(g, 1.7, 0.45, 0.1, 0xCFEFFF, 0, 1.65, -0.72);
    box(g, 1.2, 0.1, 0.5, 0x006b4d, 0, 2.05, 1.3);       // little spoiler
    lights(g, 1.0, -1.97, 0.7);
    g.userData.wheels = wheels(g, [[-1.1, -1.25, 0.5, 0.4], [1.1, -1.25, 0.5, 0.4], [-1.1, 1.25, 0.5, 0.4], [1.1, 1.25, 0.5, 0.4]]);
  },
  // 3 Bolt Coupe: low vermillion coupe with wing
  (g) => {
    box(g, 2.2, 0.6, 4.4, 0xD55E00, 0, 0.8, 0);
    box(g, 1.7, 0.55, 1.9, 0xa84900, 0, 1.4, 0.3);
    box(g, 1.55, 0.35, 0.1, 0xCFEFFF, 0, 1.45, -0.68, -0.4);
    box(g, 2.3, 0.12, 0.7, 0x222222, 0, 1.55, 2.05);     // wing
    box(g, 0.14, 0.5, 0.14, 0x222222, -0.8, 1.25, 2.05);
    box(g, 0.14, 0.5, 0.14, 0x222222, 0.8, 1.25, 2.05);
    box(g, 0.5, 0.05, 4.3, 0xffffff, 0, 1.12, 0);        // racing stripe
    lights(g, 0.85, -2.22, 0.75);
    g.userData.wheels = wheels(g, [[-1.15, -1.4, 0.52, 0.45], [1.15, -1.4, 0.52, 0.45], [-1.15, 1.4, 0.55, 0.5], [1.15, 1.4, 0.55, 0.5]]);
  },
  // 4 Comet GT: long yellow GT with black stripes
  (g) => {
    box(g, 2.3, 0.55, 5.0, 0xF0E442, 0, 0.78, 0);
    box(g, 1.6, 0.5, 2.0, 0x222222, 0, 1.3, 0.4);
    box(g, 1.45, 0.3, 0.1, 0xCFEFFF, 0, 1.35, -0.62, -0.45);
    box(g, 0.45, 0.06, 5.0, 0x222222, -0.5, 1.07, 0);
    box(g, 0.45, 0.06, 5.0, 0x222222, 0.5, 1.07, 0);
    box(g, 2.5, 0.14, 0.8, 0x222222, 0, 1.75, 2.35);
    box(g, 0.14, 0.7, 0.14, 0x222222, -0.9, 1.4, 2.35);
    box(g, 0.14, 0.7, 0.14, 0x222222, 0.9, 1.4, 2.35);
    box(g, 2.4, 0.15, 0.4, 0x222222, 0, 0.5, -2.55);     // splitter
    lights(g, 0.85, -2.52, 0.8);
    g.userData.wheels = wheels(g, [[-1.2, -1.6, 0.55, 0.5], [1.2, -1.6, 0.55, 0.5], [-1.2, 1.6, 0.58, 0.55], [1.2, 1.6, 0.58, 0.55]]);
  },
  // 5 Nova Rocket: white rocket car with fins and flame
  (g) => {
    box(g, 1.9, 0.9, 5.2, 0xf4f4f4, 0, 1.0, 0);
    g.userData.parts.push({ geo: coneGeo, color: 0xCC79A7, pos: [0, 1.0, -3.6], scale: [1.0, 2.0, 1.0], rot: [-Math.PI / 2, 0, 0] });
    box(g, 1.2, 0.6, 1.4, 0x0072B2, 0, 1.65, -0.2);       // canopy
    box(g, 0.14, 1.3, 1.4, 0xCC79A7, -0.95, 1.4, 2.0, 0);  // fins
    box(g, 0.14, 1.3, 1.4, 0xCC79A7, 0.95, 1.4, 2.0, 0);
    box(g, 0.14, 1.6, 1.2, 0xCC79A7, 0, 1.9, 2.1, 0);
    box(g, 2.0, 0.2, 5.0, 0x0072B2, 0, 0.65, 0);
    const flame = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0xE69F00 }));
    flame.scale.set(0.6, 2.2, 0.6); flame.rotation.x = Math.PI / 2; flame.position.set(0, 1.0, 3.9);
    g.add(flame); g.userData.flame = flame;
    g.userData.wheels = wheels(g, [[-1.1, -1.5, 0.55, 0.45], [1.1, -1.5, 0.55, 0.45], [-1.1, 1.6, 0.6, 0.5], [1.1, 1.6, 0.6, 0.5]]);
  },
];
export const TIER_COLORS = [0xA0522D, 0x56B4E9, 0x009E73, 0xD55E00, 0xF0E442, 0xf4f4f4];

export function buildCars() {
  const root = new THREE.Group();
  const cars = builders.map((b) => { const g = new THREE.Group(); b(g); g.add(new THREE.Mesh(mergeParts(g.userData.parts), vcMat)); g.visible = false; root.add(g); return g; });
  // soft blob shadow
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  sh.scale.set(1.6, 1, 3.1); sh.position.y = 0.04;
  root.add(sh);
  root.userData.shadow = sh;
  return { root, cars, current: -1,
    show(tier) { cars.forEach((c, i) => { c.visible = i === tier; }); this.current = tier; } };
}
