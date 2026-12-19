// Small geometry helpers: colored parts, merging, baked shading, shared materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export const LIGHT = new THREE.Vector3(-0.45, 0.8, -0.4).normalize();
export const shade = (n) => 0.55 + 0.45 * Math.max(0, n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z);

// Primitive geometries (unit-ish; scaled in part()).
export const box = (w = 1, h = 1, d = 1) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt = 0.5, rb = 0.5, h = 1, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r = 0.5, h = 1, seg = 8) => new THREE.ConeGeometry(r, h, seg);
export const sphere = (r = 0.5, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs);
export const ico = (r = 0.5) => new THREE.IcosahedronGeometry(r, 0);

// A flat-shaded, vertex-colored copy of `geo`, moved/rotated/scaled.
export function part(geo, hex, x = 0, y = 0, z = 0, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  g.computeVertexNormals();
  _c.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function mergeParts(parts) {
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return g;
}
// Multiply the vertex colors by the baked light of each face. Returns {pos, col, n} typed arrays.
export function bake(geo) {
  const pos = geo.attributes.position.array.slice();
  const col = geo.attributes.color.array.slice();
  const nor = geo.attributes.normal.array;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.length / 3; i++) {
    v.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    const k = shade(v);
    col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k;
  }
  return { pos, col, n: pos.length / 3 };
}
export function rgb(hex) { _c.set(hex); return [_c.r, _c.g, _c.b]; }

// At most 5 material instances in the whole game (section 9).
export function createMaterials() {
  return {
    body: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    basic: new THREE.MeshBasicMaterial({ vertexColors: true }),
    points: roundPoints(new THREE.PointsMaterial({ size: 0.45, vertexColors: true, sizeAttenuation: true })),
    shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  };
}

// Points are squares by default; cut the corners so smoke, sparks and confetti read as round dots (no texture needed).
function roundPoints(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\n  if (length(gl_PointCoord - vec2(0.5)) > 0.5) discard;');
  };
  return mat;
}
