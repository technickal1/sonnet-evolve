// Road chunks, instance pools, slingshot, BEST gate, biomes (sections 5, 6, 9).
import * as THREE from 'three';
import { TUNING, BIOMES, PALETTE } from '../config.js';
import { generateChunk, biomeBlend } from '../worldgen.js';
import { box, cyl, cone, sphere, ico, part, mergeParts, bake, rgb, shade, LIGHT } from './geo.js';

const W = TUNING.world;
const CH = W.chunk;
const NSLOTS = W.chunksAhead + W.chunksBack + 1; // 8 chunks live: 400 m
const MAXV = 14000;

// ---- 3x5 pixel font for the BEST gate and the distance signs ----
const FONT = {
  B: ['110', '101', '110', '101', '110'], E: ['111', '100', '110', '100', '111'], S: ['111', '100', '111', '001', '111'], T: ['111', '010', '010', '010', '010'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'],
};

class Builder {
  constructor(max) { this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.n = 0; this.max = max; }
  reset() { this.n = 0; }
  tri(a, b, c, col, k = -1) {
    if (this.n + 3 > this.max) return;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (k < 0) {
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      k = 0.55 + 0.45 * Math.max(0, nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z);
    }
    const p = this.pos, q = this.col; let i = this.n * 3;
    for (const v of [a, b, c]) { p[i] = v[0]; p[i + 1] = v[1]; p[i + 2] = v[2]; q[i] = col[0] * k; q[i + 1] = col[1] * k; q[i + 2] = col[2] * k; i += 3; }
    this.n += 3;
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  flat(x0, z0, x1, z1, y, col) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col); }
  box(cx, cy, cz, sx, sy, sz, col, skipBottom = true) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    if (!skipBottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  // Pixel text on a board facing -z (readable from the driver's side). Left to right is +x.
  text(str, cx, y0, z, cell, col) {
    const w = str.length * 3 * cell + (str.length - 1) * cell;
    let x = cx - w / 2;
    for (const ch of str) {
      const g = FONT[ch];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
        if (g[r][c] === '1') this.box(x + (c + 0.5) * cell, y0 + (4 - r + 0.5) * cell, z, cell, cell, cell * 0.5, col);
      }
      x += 4 * cell;
    }
    return w;
  }
  append(t, x, y, z, rotY, s, tint) {
    if (this.n + t.n > this.max) return;
    const c = Math.cos(rotY) * s, sn = Math.sin(rotY) * s;
    const p = this.pos, q = this.col;
    let i = this.n * 3;
    for (let j = 0; j < t.n; j++) {
      const px = t.pos[j * 3], py = t.pos[j * 3 + 1], pz = t.pos[j * 3 + 2];
      p[i] = x + px * c + pz * sn; p[i + 1] = y + py * s; p[i + 2] = z - px * sn + pz * c;
      q[i] = t.col[j * 3] * tint; q[i + 1] = t.col[j * 3 + 1] * tint; q[i + 2] = t.col[j * 3 + 2] * tint;
      i += 3;
    }
    this.n += t.n;
  }
}

// ---- scenery templates (baked light, vertex colors) ----
function makeTemplates() {
  const T = {};
  const B = (parts) => bake(mergeParts(parts));
  for (const b of BIOMES) {
    T['tree:' + b.id] = [0, 1, 2].map((v) => B([
      part(cyl(0.2, 0.28, 1.6 + v * 0.2, 6), b.trunk, 0, 0.8, 0),
      part(ico(1.35 + v * 0.1), b.tree, 0, 2.5 + v * 0.1, 0, { sy: 1.1 }),
      part(ico(0.9), b.tree, 0.2, 3.5 + v * 0.1, 0.1),
    ]));
  }
  const cactus = [
    part(cyl(0.34, 0.4, 3.4, 6), '#5E9A4A', 0, 1.7, 0),
    part(box(0.9, 0.28, 0.28), '#5E9A4A', 0.55, 1.5, 0), part(cyl(0.2, 0.2, 1.0, 5), '#5E9A4A', 1.0, 1.95, 0),
    part(box(0.8, 0.28, 0.28), '#5E9A4A', -0.5, 1.9, 0), part(cyl(0.2, 0.2, 0.9, 5), '#5E9A4A', -0.9, 2.3, 0),
  ];
  T['tree:desert'] = [0, 1, 2].map(() => B(cactus.map((g) => g.clone())));
  T['tree:snow'] = [0, 1, 2].map((v) => B([
    part(cyl(0.2, 0.25, 1.0, 6), '#6B4A2B', 0, 0.5, 0),
    part(cone(1.6, 2.2, 7), '#2F6B4F', 0, 2.0, 0), part(cone(1.25, 1.9, 7), '#2F6B4F', 0, 3.2, 0), part(cone(0.85, 1.6, 7), '#2F6B4F', 0, 4.3, 0),
    part(cone(0.5, 0.8, 7), '#F5F8FA', 0, 5.0 + v * 0.1, 0),
  ]));
  T.light = [B([
    part(cyl(0.1, 0.13, 5.2, 6), '#8A8AA0', 0, 2.6, 0), part(box(1.4, 0.12, 0.14), '#8A8AA0', 0.6, 5.2, 0), part(box(0.5, 0.18, 0.3), '#FFE9A8', 1.2, 5.1, 0),
  ])];
  T.building = [0, 1, 2].map((v) => {
    const h = 9 + v * 6, col = ['#5B4A8A', '#3F5C8F', '#7A4A7A'][v], lit = '#FFD98A';
    const p = [part(box(6, h, 6), col, 0, h / 2, 0)];
    for (let r = 0; r < 4; r++) p.push(part(box(5.2, 0.7, 0.2), r % 2 ? lit : '#2A2A44', 0, 2.2 + r * ((h - 3) / 4), -3.05));
    p.push(part(box(6.4, 0.5, 6.4), '#2A2A44', 0, h + 0.25, 0));
    return B(p);
  });
  T.rock = [0, 1].map((v) => B([part(ico(0.9), v ? '#B8A98A' : '#9AA0A6', 0, 0.45, 0, { sy: 0.7 }), part(ico(0.5), '#8A9096', 0.7, 0.25, 0.3, { sy: 0.7 })]));
  return T;
}

function lerpRgb(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
const BRGB = {};
for (const b of BIOMES) BRGB[b.id] = { ground: rgb(b.ground), ground2: rgb(b.ground2), road: rgb(b.road), sky: rgb(b.sky) };
const WHITE = rgb('#FFFFFF'), SHOULDER = rgb('#D6D0C2'), WOOD = rgb('#B07A45'), RAIL = rgb('#F2E8D0');
const _tmpC = [0, 0, 0];
function blendKey(z, key) {
  const b = biomeBlend(z);
  const a = BRGB[b.from.id][key], c = BRGB[b.to.id][key];
  return lerpRgb(a, c, b.t);
}

// ---- item geometry ----
function starPart(zface, flip) {
  const g = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.14 : 0.34, a = Math.PI / 2 + i * Math.PI / 5; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const v = [];
  for (let i = 0; i < 10; i++) {
    const a = pts[i], b = pts[(i + 1) % 10];
    if (flip) v.push(0, 0, zface, b[0], b[1], zface, a[0], a[1], zface); else v.push(0, 0, zface, a[0], a[1], zface, b[0], b[1], zface);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}
function coinGeo() {
  return mergeParts([
    part(cyl(0.55, 0.55, 0.1, 14), PALETTE.coin, 0, 0, 0, { rx: Math.PI / 2 }),
    part(cyl(0.6, 0.6, 0.07, 14), PALETTE.coinRim, 0, 0, 0, { rx: Math.PI / 2 }),
    part(starPart(0.075, false), PALETTE.coinRim), part(starPart(-0.075, true), PALETTE.coinRim),
  ]);
}
function padGeo() {
  const p = [part(box(1, 0.08, 1), PALETTE.boost, 0, 0.04, 0)];
  for (const z of [-0.3, 0, 0.3]) {
    p.push(part(box(0.5, 0.03, 0.12), PALETTE.boost2, -0.2, 0.095, z, { ry: -0.46 }));
    p.push(part(box(0.5, 0.03, 0.12), PALETTE.boost2, 0.2, 0.095, z, { ry: 0.46 }));
  }
  return mergeParts(p);
}
function rampGeo() {
  const g = new THREE.BufferGeometry();
  const o = PALETTE.ramp;
  const pos = [], col = [];
  const c = new THREE.Color();
  const push = (pts, hex) => { c.set(hex); for (const p of pts) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); } };
  const q = (a, b, cc, d, hex) => push([a, b, cc, a, cc, d], hex);
  q([-0.5, 0, -1], [0.5, 0, -1], [0.5, 1, 0], [-0.5, 1, 0], o);
  q([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], '#B87A00');
  q([0.5, 0, 0], [0.5, 0, -1], [0.5, 1, 0], [0.5, 1, 0], '#C98A00');
  push([[0.5, 0, -1], [0.5, 1, 0], [0.5, 0, 0]], '#C98A00');
  push([[-0.5, 0, -1], [-0.5, 0, 0], [-0.5, 1, 0]], '#C98A00');
  // dark arrowheads on the slope, pointing up the ramp
  for (const zc of [-0.75, -0.4]) {
    const y = (z) => z + 1 + 0.015;
    push([[0, y(zc + 0.16), zc + 0.16], [-0.3, y(zc - 0.04), zc - 0.04], [-0.1, y(zc - 0.04), zc - 0.04]], '#5A3A00');
    push([[0, y(zc + 0.16), zc + 0.16], [0.1, y(zc - 0.04), zc - 0.04], [0.3, y(zc - 0.04), zc - 0.04]], '#5A3A00');
  }
  // reorder so winding faces outward: use DoubleSide-free approach by computing normals and flipping per triangle
  const P = new Float32Array(pos), C = new Float32Array(col);
  for (let i = 0; i < P.length; i += 9) {
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (P[i] + P[i + 3] + P[i + 6]) / 3, my = (P[i + 1] + P[i + 4] + P[i + 7]) / 3 - 0.4, mz = (P[i + 2] + P[i + 5] + P[i + 8]) / 3 + 0.3;
    if (nx * mx + ny * my + nz * mz < 0) { // swap vertices 1 and 2
      for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; const tc = C[i + 3 + k]; C[i + 3 + k] = C[i + 6 + k]; C[i + 6 + k] = tc; }
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
function baleGeo() {
  const p = [part(box(2, 1, 1.5), PALETTE.obstacle, 0, 0.5, 0)];
  for (const x of [-0.65, 0, 0.65]) p.push(part(box(0.24, 1.03, 1.53), '#FFFFFF', x, 0.5, 0));
  return mergeParts(p);
}
function conesGeo() {
  const p = [part(box(2, 0.1, 1.4), '#2A2A44', 0, 0.05, 0)];
  for (const x of [-0.5, 0.5]) {
    p.push(part(cone(0.55, 1.3, 8), PALETTE.obstacle, x, 0.75, 0));
    p.push(part(cyl(0.34, 0.34, 0.16, 8), '#FFFFFF', x, 0.62, 0));
  }
  return mergeParts(p);
}

export function createWorld(scene, quality, materials) {
  const T = makeTemplates();
  const builder = new Builder(MAXV);
  const root = new THREE.Group();
  scene.add(root);

  // chunk slots
  const slots = [];
  for (let i = 0; i < NSLOTS; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(g, materials.basic);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    slots.push({ index: null, mesh, chunk: null });
  }

  // instance pools
  const pools = {};
  function pool(name, geo, cap) {
    const m = new THREE.InstancedMesh(geo, materials.body, cap);
    m.frustumCulled = false; m.count = 0; m.matrixAutoUpdate = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    pools[name] = { mesh: m, cap, n: 0 };
  }
  pool('coin', coinGeo(), 90); pool('boost', padGeo(), 20); pool('ramp', rampGeo(), 12);
  pool('bale', baleGeo(), 28); pool('cones', conesGeo(), 28);

  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  function put(name, x, y, z, ry, sx, sy, sz, rx = 0) {
    const p = pools[name];
    if (p.n >= p.cap) return;
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, 0); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    p.mesh.setMatrixAt(p.n++, dummy.matrix);
  }

  // slingshot: static posts + dynamic band
  const post = (s) => [
    part(box(0.5, 2.7, 0.5), '#B07A45', s * 2.3, 1.35, 0), part(box(0.9, 0.2, 0.2), '#8A5A2B', s * 2.1, 2.75, 0, { rz: s * 0.5 }),
    part(cyl(0.85, 0.85, 0.35, 12), '#23232E', s * 2.3, 0.18, 0), part(cyl(0.85, 0.85, 0.35, 12), '#2E2E3C', s * 2.3, 0.55, 0), part(cyl(0.3, 0.3, 0.36, 8), '#8A8AA0', s * 2.3, 0.9, 0),
  ];
  const sling = new THREE.Mesh(mergeParts([...post(-1), ...post(1)]), materials.basic);
  sling.matrixAutoUpdate = false; root.add(sling);
  const SEG = 8;
  const bandGeo = new THREE.BufferGeometry();
  const bandPos = new Float32Array(2 * SEG * 8 * 3), bandCol = new Float32Array(2 * SEG * 8 * 3), bandIdx = [];
  {
    const o = rgb(PALETTE.ramp), wh = rgb('#FFFFFF');
    for (let s = 0; s < 2 * SEG; s++) {
      const c = (s % SEG) % 2 ? wh : o;
      for (let v = 0; v < 8; v++) { bandCol.set(c, (s * 8 + v) * 3); }
      const b = s * 8;
      for (const f of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) bandIdx.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]);
    }
  }
  bandGeo.setAttribute('position', new THREE.BufferAttribute(bandPos, 3).setUsage(THREE.DynamicDrawUsage));
  bandGeo.setAttribute('color', new THREE.BufferAttribute(bandCol, 3));
  bandGeo.setIndex(bandIdx);
  const band = new THREE.Mesh(bandGeo, materials.basic);
  band.frustumCulled = false; root.add(band);
  let bandZ = 99;
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
  function setBand(zEnd) {
    if (Math.abs(zEnd - bandZ) < 0.005) return;
    bandZ = zEnd;
    const slack = Math.max(0, 1 - Math.abs(zEnd) / 1.5);
    for (let side = 0; side < 2; side++) {
      const sx = side ? 1 : -1;
      P0.set(sx * 2.3, 2.7, 0); P1.set(sx * 0.4, 1.0, zEnd);
      D.subVectors(P1, P0); const len = D.length(); D.normalize();
      S.crossVectors(D, new THREE.Vector3(0, 1, 0)).normalize(); U.crossVectors(S, D).normalize();
      for (let s = 0; s < SEG; s++) {
        const t0 = s / SEG, t1 = (s + 1) / SEG - 0.01;
        const sag0 = -Math.sin(t0 * Math.PI) * 0.9 * slack, sag1 = -Math.sin(t1 * Math.PI) * 0.9 * slack;
        A.copy(P0).addScaledVector(D, len * t0); A.y += sag0; Bv.copy(P0).addScaledVector(D, len * t1); Bv.y += sag1;
        const h = 0.09;
        const base = (side * SEG + s) * 8 * 3;
        const corners = [[A, -1, -1], [A, 1, -1], [A, 1, 1], [A, -1, 1], [Bv, -1, -1], [Bv, 1, -1], [Bv, 1, 1], [Bv, -1, 1]];
        for (let v = 0; v < 8; v++) {
          const [pt, a, b] = corners[v];
          bandPos[base + v * 3] = pt.x + S.x * h * a + U.x * h * b;
          bandPos[base + v * 3 + 1] = pt.y + S.y * h * a + U.y * h * b;
          bandPos[base + v * 3 + 2] = pt.z + S.z * h * a + U.z * h * b;
        }
      }
    }
    bandGeo.attributes.position.needsUpdate = true;
  }
  setBand(0);

  // turntable and shadow
  const turntable = new THREE.Mesh(mergeParts([part(cyl(2.4, 2.4, 0.2, 24), '#3A3A5A', 0, 0.1, 0), part(cyl(2.5, 2.5, 0.1, 24), '#F0E442', 0, 0.04, 0)]), materials.basic);
  turntable.position.set(0, 0, -1); turntable.matrixAutoUpdate = true; root.add(turntable);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), materials.shadow);
  shadow.renderOrder = 1; shadow.visible = false; root.add(shadow);

  // BEST gate
  const gate = new THREE.Mesh(new THREE.BufferGeometry(), materials.basic);
  gate.frustumCulled = false; gate.visible = false; root.add(gate);
  function buildGate(z) {
    const b = new Builder(6000);
    const dark = rgb('#2A2A44'), yel = rgb(PALETTE.coin), wh = rgb('#FFFFFF'), vm = rgb(PALETTE.obstacle);
    for (const sx of [-6.6, 6.6]) for (let k = 0; k < 6; k++) b.box(sx, 0.6 + k * 1.2, z, 0.6, 1.2, 0.6, k % 2 ? wh : vm);
    b.box(0, 6.4, z, 14, 4.2, 0.5, dark);
    b.box(0, 8.6, z, 14.4, 0.3, 0.7, yel);
    b.box(0, 4.2, z, 14.4, 0.3, 0.7, yel);
    b.text('BEST', 0, 4.9, z - 0.35, 0.62, yel);
    const g = gate.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(b.pos.slice(0, b.n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.col.slice(0, b.n * 3), 3));
    g.computeBoundingSphere();
    gate.visible = true;
  }

  // ---- chunk building ----
  const sceneryBiome = (z) => (biomeBlend(z).t > 0.5 ? biomeBlend(z).to : biomeBlend(z).from);
  const itemById = new Map();
  function buildChunk(slot, index, seed) {
    // forget the items of the chunk being recycled
    if (slot.chunk) for (const it of slot.chunk.items) itemById.delete(it.id);
    const c = generateChunk(index, seed);
    slot.index = index; slot.chunk = c;
    for (const it of c.items) itemById.set(it.id, it);
    const b = builder; b.reset();
    const z0 = c.z0;
    for (let s = 0; s < 5; s++) {
      const zs = z0 + s * 10, zm = zs + 5;
      const stripe = Math.floor(zs / 10) & 1;
      const gc = blendKey(zm, stripe ? 'ground2' : 'ground'), rc = blendKey(zm, 'road');
      b.flat(-150, zs, -7.5, zs + 10, 0, gc); b.flat(7.5, zs, 150, zs + 10, 0, gc);
      b.flat(-6, zs, 6, zs + 10, 0, rc);
      b.flat(-7.5, zs, -6, zs + 10, 0, SHOULDER); b.flat(6, zs, 7.5, zs + 10, 0, SHOULDER);
      b.flat(-5.75, zs, -5.55, zs + 10, 0.02, WHITE); b.flat(5.55, zs, 5.75, zs + 10, 0.02, WHITE);
      for (const x of [-1.75, 1.75]) for (const dz of [0, 5]) b.flat(x - 0.1, zs + dz, x + 0.1, zs + dz + 2.6, 0.02, WHITE);
    }
    if (index === 0) { // start line: checkered strip
      for (let k = 0; k < 12; k++) for (let r = 0; r < 2; r++) b.flat(-6 + k, -0.5 + r * 0.5 + 0.5, -5 + k, 0.5 + r * 0.5 + 0.5 - 0.5, 0.03, (k + r) & 1 ? rgb('#1B1B2F') : WHITE);
    }
    const city = sceneryBiome(z0 + 25).id === 'city';
    for (const s of c.scenery) {
      const bio = sceneryBiome(s.z);
      if (s.kind === 'post') {
        b.box(s.x, 0.55, s.z, 0.3, 1.1, 0.3, city ? rgb('#8A8AA0') : WOOD);
        if (s.z < z0 + 40.5 || true) b.box(s.x, 0.85, s.z + 5, 0.1, 0.16, 10, city ? rgb('#B8B8C8') : RAIL);
      } else if (s.kind === 'tree') {
        const key = 'tree:' + (bio.id === 'city' ? 'meadow' : bio.id);
        b.append(T[key][s.variant % 3], s.x, 0, s.z, s.rot, s.scale, 0.92 + 0.16 * ((s.variant * 7) % 3) / 2);
      } else if (s.kind === 'rock') b.append(T.rock[s.variant % 2], s.x, 0, s.z, s.rot, s.scale, 1);
      else if (s.kind === 'light') b.append(T.light[0], s.x, 0, s.z, s.rot, 1, 1);
      else if (s.kind === 'building') b.append(T.building[s.variant % 3], s.x, 0, s.z, 0, s.scale, 1);
      else if (s.kind === 'sign') {
        const txt = String(s.variant);
        b.box(s.x - 2.2, 1.7, s.z, 0.25, 3.4, 0.25, WOOD); b.box(s.x + 2.2, 1.7, s.z, 0.25, 3.4, 0.25, WOOD);
        b.box(s.x, 3.3, s.z + 0.05, 5.4, 2.1, 0.15, rgb('#1F6F54'));
        b.text(txt, s.x, 2.65, s.z - 0.1, 0.27, WHITE);
      }
    }
    const g = slot.mesh.geometry;
    g.attributes.position.array.set(b.pos.subarray(0, b.n * 3));
    g.attributes.color.array.set(b.col.subarray(0, b.n * 3));
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.setDrawRange(0, b.n);
  }

  // ---- state ----
  let seed = 1, best = 0, time = 0, lastLo = -999;
  const near = [];
  const flying = [];
  const skyColor = new THREE.Color();

  function ensure(carZ, maxBuild = 8) {
    const lo = Math.floor((carZ - 50) / CH) - 0;
    const hi = lo + NSLOTS - 1;
    let built = 0;
    for (let idx = lo; idx <= hi && built < maxBuild; idx++) {
      if (slots.some((s) => s.index === idx)) continue;
      const slot = slots.find((s) => s.index === null || s.index < lo || s.index > hi);
      if (!slot) break;
      buildChunk(slot, idx, seed); built++;
    }
  }

  function updateSky(z) {
    const col = blendKey(z, 'sky');
    skyColor.setRGB(col[0], col[1], col[2]);
    if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color();
    scene.background.copy(skyColor);
    if (!scene.fog) scene.fog = new THREE.Fog(skyColor.getHex(), 120, 300);
    scene.fog.color.copy(skyColor);
  }

  const api = {
    reset(newSeed, bestDistance) {
      seed = newSeed | 0; best = bestDistance || 0;
      for (const s of slots) { s.index = null; s.chunk = null; s.mesh.geometry.setDrawRange(0, 0); }
      itemById.clear(); flying.length = 0;
      ensure(0);
      if (best > 20) buildGate(best); else gate.visible = false;
      setBand(0);
      updateSky(0);
    },
    update(carZ, dt) {
      time += dt;
      ensure(carZ, 3);
      updateSky(carZ + 60);
      for (const k in pools) pools[k].n = 0;
      const zMin = carZ - 25, zMax = carZ + 330;
      for (const s of slots) {
        if (!s.chunk) continue;
        for (const it of s.chunk.items) {
          if (it.taken || it.z < zMin || it.z > zMax) continue;
          // Far items grow a little so they stay readable at Skylark speeds; they are normal size within 50 m.
          const f = 1 + Math.min(1.6, Math.max(0, (it.z - carZ - 50) / 110));
          if (it.kind === 'coin') put('coin', it.x, 1.15 * f + 0.1 * Math.sin(time * 3 + it.z), it.z, time * 3.5 + it.z * 0.4, f, f, f);
          else if (it.kind === 'boost') put('boost', it.x, 0.01, it.z, 0, it.w * Math.min(f, 1.8), 1, it.len);
          else if (it.kind === 'ramp') put('ramp', it.x, 0, it.z, 0, it.w, 1.1, it.len);
          else put(it.variant ? 'cones' : 'bale', it.x, 0, it.z, 0, f, f, f);
        }
      }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt; f.vy -= 20 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.rx += f.sx * dt; f.ry += f.sy * dt;
        if (f.t > 1.6 || f.y < -1) { flying.splice(i, 1); continue; }
        put(f.variant ? 'cones' : 'bale', f.x, Math.max(0, f.y), f.z, f.ry, 1, 1, 1, f.rx);
      }
      for (const k in pools) { const p = pools[k]; p.mesh.count = p.n; p.mesh.instanceMatrix.needsUpdate = true; p.mesh.visible = p.n > 0; }
    },
    itemsNear(z0, z1) {
      near.length = 0;
      for (const s of slots) {
        const c = s.chunk;
        if (!c || c.z1 < z0 || c.z0 > z1) continue;
        for (const it of c.items) if (!it.taken && it.z > z0 && it.z <= z1) near.push(it);
      }
      return near;
    },
    findItem: (id) => itemById.get(id),
    removeItem(id, how) {
      const it = itemById.get(id);
      if (!it) return null;
      it.taken = true;
      if (how === 'knock' && flying.length < 8) {
        flying.push({ variant: it.variant, x: it.x, y: 0.5, z: it.z, vx: (it.x >= 0 ? 1 : -1) * (3 + Math.random() * 4), vy: 8 + Math.random() * 4, vz: 10 + Math.random() * 8, rx: 0, ry: 0, sx: 6 + Math.random() * 6, sy: 4 + Math.random() * 6, t: 0 });
      }
      return it;
    },
    setAimStretch(pull) { setBand(-1 - pull - 0.9); },
    setBandRest() { setBand(0); },
    setBandFollow(carZ) { setBand(Math.min(0, carZ - 0.9)); },
    setGarage(on) { turntable.visible = on; },
    setShadow(x, y, z, scaleX, scaleZ) {
      shadow.visible = true;
      shadow.position.set(x, 0.04, z);
      const s = 1 / (1 + Math.max(0, y) * 0.25);
      shadow.scale.set(scaleX * s, 1, scaleZ * s);
    },
    hideShadow() { shadow.visible = false; },
    gateZ: () => (gate.visible ? best : -1),
    biomeAt: (z) => (biomeBlend(z).t > 0.5 ? biomeBlend(z).to : biomeBlend(z).from),
    drawCalls() {
      let n = 0;
      root.traverse((o) => { if (o.isMesh && o.visible && (!o.isInstancedMesh || o.count > 0)) n++; });
      return n;
    },
    root, turntable, slots,
  };
  turntable.visible = false;
  return api;
}
