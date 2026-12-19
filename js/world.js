// The 3D world: endless road built from recycled chunks, scenery, pickups, hazards, gates,
// sling, far mountains, clouds and a small particle pool. Forward is -Z; "d" is distance along the road.
import * as THREE from '../vendor/three.module.min.js';
import { hillH, hillSlope, ROAD_HALF, gateD, gateX } from './sim.js';
import { mat, mergeParts, vcMatFlat, geos } from './cars.js';

export const CHUNK = 60, ROWS = 15, ROW_LEN = CHUNK / ROWS;
const MAXC = 26, MAXH = 6, MAXP = 2, MAXT = 18, MAXR = 6, MAXRAMP = 1, AIRN = 18, PREVN = 36;
export { gateD, gateX };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const COL = {
  grassA: C(0x5DB85F), grassB: C(0x4FA852), roadA: C(0x575d69), roadB: C(0x5f6571),
  curbR: C(0xD55E00), curbW: C(0xffffff), dash: C(0xffffff),
};
const BANDS = [
  { x0: -700, x1: -11, k: 'grass', y: 0 }, { x0: -11, x1: -10, k: 'curb', y: 0.04 },
  { x0: -10, x1: 10, k: 'road', y: 0.02 }, { x0: 10, x1: 11, k: 'curb', y: 0.04 },
  { x0: 11, x1: 700, k: 'grass', y: 0 },
  { x0: -3.55, x1: -3.25, k: 'dash', y: 0.05 }, { x0: 3.25, x1: 3.55, k: 'dash', y: 0.05 },
];

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

export class World {
  constructor(scene, opts) {
    this.scene = scene; this.slotsN = opts.slots || 9; this.tv = !!opts.tv;
    this.slots = []; this.nextGate = 0; this.gates = []; this.fx = []; this.guide = false;
    this.air = { n: 0, d: new Float32Array(AIRN), y: new Float32Array(AIRN), on: new Uint8Array(AIRN), ringOn: 0, ringD: 0, ringX: 0, ringY: 0 };
    this.finishD = null; this.flashT = 9;
    this.dummy = new THREE.Object3D();
    this.buildSky(); this.buildRoad(); this.buildScenery(); this.buildItems(); this.buildGates();
    this.buildFar(); this.buildSling(); this.buildParticles(); this.buildExtras();
  }

  // ---------- sky, far scenery ----------
  buildSky() {
    const t = canvasTex(4, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#3f8fd6'); gr.addColorStop(0.55, '#8cc8f0'); gr.addColorStop(0.85, '#d6efff'); gr.addColorStop(1, '#eaf6ff');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    this.scene.background = t;
    this.scene.fog = new THREE.Fog(0xd6efff, 140, this.tv ? 400 : 480);
  }
  buildFar() {
    const r = rng(77);
    const cols = [0x7f93c4, 0x8f86bd, 0x6f8fb8, 0x9aa5d0];
    const cone = (seg) => new THREE.ConeGeometry(1, 1, seg);
    const parts = [];
    for (let i = 0; i < 14; i++) {
      const rad = 90 + r() * 120, h = 70 + r() * 150, side = i % 2 ? 1 : -1, seg = 5 + (i % 3), ry = r() * 3;
      const px = side * (180 + r() * 420), pz = -(330 + r() * 160);
      parts.push({ geo: cone(seg), color: cols[i % cols.length], pos: [px, h / 2 - 8, pz], scale: [rad, h, rad], rot: [0, ry, 0] });
      if (h > 130) parts.push({ geo: cone(seg), color: 0xffffff, pos: [px, h / 2 - 8 + h * 0.36, pz], scale: [rad * 0.3, h * 0.28, rad * 0.3], rot: [0, ry, 0] });
    }
    for (let i = 0; i < 5; i++) parts.push({ geo: cone(6), color: 0x7aa888, pos: [-160 + i * 80, 10, -420 - r() * 40], scale: [110, 50 + r() * 40, 110] });
    this.far = new THREE.Group(); this.scene.add(this.far);
    const fm = new THREE.Mesh(mergeParts(parts), vcMatFlat); fm.frustumCulled = false; this.far.add(fm);
    // clouds: one merged, unlit, slightly see-through mesh
    const ico = new THREE.IcosahedronGeometry(1, 0), cparts = [];
    for (let i = 0; i < 12; i++) {
      const cx = (r() - 0.5) * 700, cy = 70 + r() * 70, cz = -(80 + r() * 380);
      for (let j = 0; j < 3; j++) cparts.push({ geo: ico, color: 0xffffff, pos: [cx + (j - 1) * 9, cy + r() * 2, cz + r() * 3], scale: [10 + r() * 8, 4 + r() * 3, 6 + r() * 4] });
    }
    this.clouds = new THREE.Group(); this.scene.add(this.clouds);
    const cl = new THREE.Mesh(mergeParts(cparts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.92 }));
    cl.frustumCulled = false; this.clouds.add(cl);
  }

  // ---------- road chunks ----------
  buildRoad() {
    this.roadMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const quadsPer = BANDS.length * ROWS, vN = quadsPer * 4;
    for (let s = 0; s < this.slotsN; s++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vN * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vN * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vN * 3), 3));
      const idx = new Uint16Array(quadsPer * 6);
      for (let q = 0; q < quadsPer; q++) { const b = q * 4, i = q * 6;
        idx[i] = b; idx[i + 1] = b + 1; idx[i + 2] = b + 2; idx[i + 3] = b + 1; idx[i + 4] = b + 3; idx[i + 5] = b + 2; }
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mesh = new THREE.Mesh(geo, this.roadMat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.slots.push({ index: -999, mesh, geo,
        coinX: new Float32Array(MAXC), coinD: new Float32Array(MAXC), coinY: new Float32Array(MAXC), coinOn: new Uint8Array(MAXC), nCoin: 0,
        hazX: new Float32Array(MAXH), hazD: new Float32Array(MAXH), hazOn: new Uint8Array(MAXH), nHaz: 0,
        padX: new Float32Array(MAXP), padD: new Float32Array(MAXP), padOn: new Uint8Array(MAXP), nPad: 0,
        rampX: new Float32Array(MAXRAMP), rampD: new Float32Array(MAXRAMP), rampOn: new Uint8Array(MAXRAMP), nRamp: 0 });
    }
  }
  buildRoadGeometry(slot, index) {
    const pos = slot.geo.attributes.position.array, col = slot.geo.attributes.color.array, nor = slot.geo.attributes.normal.array;
    const d0 = index * CHUNK;
    let v = 0;
    for (const band of BANDS) {
      for (let r = 0; r < ROWS; r++) {
        const da = d0 + r * ROW_LEN, db = da + ROW_LEN;
        const ha = hillH(da), hb = hillH(db);
        const g = index * ROWS + r;
        const par = ((g % 2) + 2) % 2, par2 = ((Math.floor(g / 2) % 2) + 2) % 2;
        let c;
        if (band.k === 'grass') c = par2 ? COL.grassA : COL.grassB;
        else if (band.k === 'road') c = par2 ? COL.roadA : COL.roadB;
        else if (band.k === 'curb') c = par ? COL.curbR : COL.curbW;
        else c = (g % 4 === 0 || g % 4 === 1 || g % 4 === -3 || g % 4 === -2) ? COL.dash : (par2 ? COL.roadA : COL.roadB);
        const sa = hillSlope(da), sb = hillSlope(db);
        const xs = [band.x0, band.x1, band.x0, band.x1], ds = [da, da, db, db], hs = [ha, ha, hb, hb], ss = [sa, sa, sb, sb];
        for (let k = 0; k < 4; k++) {
          const o = v * 3; pos[o] = xs[k]; pos[o + 1] = hs[k] + band.y; pos[o + 2] = -ds[k];
          const n = 1 / Math.hypot(1, ss[k]); nor[o] = 0; nor[o + 1] = n; nor[o + 2] = ss[k] * n;
          col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; v++;
        }
      }
    }
    slot.geo.attributes.position.needsUpdate = true; slot.geo.attributes.color.needsUpdate = true; slot.geo.attributes.normal.needsUpdate = true;
  }

  // ---------- instanced scenery and items ----------
  inst(geo, material, count) {
    const m = new THREE.InstancedMesh(geo, material, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) m.setMatrixAt(i, z);
    this.scene.add(m); return m;
  }
  setI(m, i, x, y, z, sx, sy, sz, ry, rx) {
    const o = this.dummy; o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx || 0, ry || 0, 0); o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  hideI(m, i) { this.dummy.scale.set(0, 0, 0); this.dummy.updateMatrix(); m.setMatrixAt(i, this.dummy.matrix); }

  buildScenery() {
    const n = this.slotsN;
    const trunkG = new THREE.CylinderGeometry(0.35, 0.5, 1, 6).translate(0, 0.5, 0);
    const topG = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
    this.trunks = this.inst(trunkG, mat(0x6b4a2b), n * MAXT);
    this.tops = this.inst(topG, new THREE.MeshLambertMaterial({ color: 0xffffff }), n * MAXT);
    this.tops2 = this.inst(topG, new THREE.MeshLambertMaterial({ color: 0xffffff }), n * MAXT);
    this.rocks = this.inst(new THREE.DodecahedronGeometry(1, 0), mat(0x8d949c, { flatShading: true }), n * MAXR);
    this.treeCols = [0x2E8B57, 0x3b9c4f, 0x23764a, 0x4aa65a].map((h) => new THREE.Color(h));
    for (let i = 0; i < n * MAXT; i++) { this.tops.setColorAt(i, this.treeCols[i % 4]); this.tops2.setColorAt(i, this.treeCols[(i + 1) % 4]); }
  }
  buildItems() {
    const n = this.slotsN;
    const coinG = new THREE.CylinderGeometry(0.95, 0.95, 0.28, 14).rotateX(Math.PI / 2);
    const coinInG = new THREE.CylinderGeometry(0.55, 0.55, 0.36, 14).rotateX(Math.PI / 2);
    this.coinOut = this.inst(coinG, new THREE.MeshBasicMaterial({ color: 0xF0E442 }), n * MAXC + AIRN);
    this.coinIn = this.inst(coinInG, new THREE.MeshBasicMaterial({ color: 0xE69F00 }), n * MAXC + AIRN);
    // ramps: an orange wedge, low end toward the car
    const rs = new THREE.Shape(); rs.moveTo(0, 0); rs.lineTo(6, 0); rs.lineTo(6, 1.5); rs.closePath();
    const rg = new THREE.ExtrudeGeometry(rs, { depth: 5.2, bevelEnabled: false }).translate(0, 0, -2.6).rotateY(Math.PI / 2);
    this.ramps = this.inst(rg, mat(0xE69F00, { flatShading: true }), n * MAXRAMP);
    // hazards: hay bale, a box with straps; the shape plus stripes make it readable without color
    this.bales = this.inst(new THREE.BoxGeometry(1, 1, 1), mat(0xD55E00), n * MAXH);
    this.straps = this.inst(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), n * MAXH * 2);
    // boost pads: flat plane with chevron texture
    const tex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#0072B2'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.lineJoin = 'miter';
      for (let k = 0; k < 3; k++) { const y = 30 + k * 36; g.beginPath(); g.moveTo(24, y + 26); g.lineTo(64, y - 4); g.lineTo(104, y + 26); g.stroke(); }
    });
    this.pads = this.inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex }), n * MAXP);
  }

  // ---------- finish line, sky ring, aim arc dots, evolve flash ----------
  buildExtras() {
    const chk = canvasTex(256, 32, (g, w, h) => {
      for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); }
    });
    const fg = new THREE.Group();
    const fp = [];
    for (const sx of [-10.4, 10.4]) fp.push({ geo: geos.box, color: 0xffffff, pos: [sx, 4, 0], scale: [0.8, 8, 0.8] });
    fg.add(new THREE.Mesh(mergeParts(fp), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const banner = new THREE.Mesh(new THREE.BoxGeometry(21.6, 2, 0.8), new THREE.MeshBasicMaterial({ map: chk })); banner.position.y = 7.2; fg.add(banner);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(20, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: chk })); strip.position.y = 0.12; fg.add(strip);
    fg.visible = false; this.scene.add(fg); this.finish = fg;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.38, 8, 20), new THREE.MeshBasicMaterial({ color: 0xF0E442 }));
    this.ring.visible = false; this.scene.add(this.ring);
    const pg = new THREE.BufferGeometry();
    this.prevPos = new Float32Array(PREVN * 3); for (let i = 0; i < PREVN; i++) this.prevPos[i * 3 + 1] = -999;
    pg.setAttribute('position', new THREE.BufferAttribute(this.prevPos, 3));
    const dot = canvasTex(32, 32, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 14, 0, 6.3); c.fill(); });
    this.preview = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.9, color: 0xF0E442, map: dot, alphaTest: 0.4, sizeAttenuation: true, depthWrite: false }));
    this.preview.frustumCulled = false; this.scene.add(this.preview);
    this.flash = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.flash.visible = false; this.scene.add(this.flash);
  }
  setFinish(d) {
    this.finishD = d;
    if (d == null) { this.finish.visible = false; return; }
    this.finish.position.set(0, hillH(d), -d); this.finish.visible = true;
  }
  flashRing(x, y, z) { this.flash.position.set(x, y, z); this.flashT = 0; this.flash.visible = true; }
  // Dotted preview of the launch arc while aiming. arc: samples {d, y}; carZ: the car's z on the sling.
  setPreview(arc, carZ) {
    let k = 0, lastD = -99;
    if (arc) for (const a of arc) {
      if (a.d - lastD < 5 || a.y < 0.15 || k >= PREVN) continue; lastD = a.d;
      this.prevPos[k * 3] = 0; this.prevPos[k * 3 + 1] = a.y + 1.1; this.prevPos[k * 3 + 2] = carZ - a.d; k++;
    }
    for (; k < PREVN; k++) this.prevPos[k * 3 + 1] = -999;
    this.preview.geometry.attributes.position.needsUpdate = true;
  }
  // Sky coins and one ring along the real launch arc. startD is the car's distance at launch (negative: behind the line).
  setAir(arc, startD) {
    const A = this.air, base = this.slotsN * MAXC;
    A.n = 0; A.ringOn = 0; this.ring.visible = false;
    let lastD = -99, apex = null;
    for (const a of arc) {
      if (a.y > 3 && (!apex || a.y > apex.y)) apex = a;
      if (a.y < 1.2 || a.d - lastD < 6 || A.n >= AIRN - 1) continue; lastD = a.d;
      const k = A.n++; A.d[k] = startD + a.d; A.y[k] = a.y + 1.0; A.on[k] = 1;
    }
    for (let k = 0; k < AIRN; k++) {
      if (k < A.n) { const d = A.d[k], y = hillH(d) + A.y[k]; this.setI(this.coinOut, base + k, 0, y, -d, 1, 1, 1, 0); this.setI(this.coinIn, base + k, 0, y, -d, 1, 1, 1, 0); }
      else { this.hideI(this.coinOut, base + k); this.hideI(this.coinIn, base + k); }
    }
    if (apex) { A.ringOn = 1; A.ringD = startD + apex.d; A.ringX = 0; A.ringY = hillH(A.ringD) + apex.y + 1.0; this.ring.position.set(0, A.ringY, -A.ringD); this.ring.visible = true; }
    this.coinOut.instanceMatrix.needsUpdate = this.coinIn.instanceMatrix.needsUpdate = true;
  }
  clearAir() {
    const A = this.air, base = this.slotsN * MAXC; A.n = 0; A.ringOn = 0; this.ring.visible = false;
    for (let k = 0; k < AIRN; k++) { this.hideI(this.coinOut, base + k); this.hideI(this.coinIn, base + k); }
    this.coinOut.instanceMatrix.needsUpdate = this.coinIn.instanceMatrix.needsUpdate = true;
  }

  buildGates() {
    const arch = canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = '#CC79A7'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('▲ EVOLVE ▲', w / 2, h / 2 + 2);
    });
    const field = canvasTex(64, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.0)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 8;
      for (let k = 0; k < 3; k++) { const y = 20 + k * 38; g.beginPath(); g.moveTo(8, y + 18); g.lineTo(32, y); g.lineTo(56, y + 18); g.stroke(); }
    });
    for (let k = 0; k < 2; k++) {
      const g = new THREE.Group();
      const gp = [];
      for (const sx of [-4.9, 4.9]) {
        gp.push({ geo: geos.box, color: 0xCC79A7, pos: [sx, 4, 0], scale: [0.9, 8, 0.9] });
        gp.push({ geo: geos.box, color: 0xffffff, pos: [sx, 2, 0], scale: [0.95, 1.2, 0.95] });
        gp.push({ geo: geos.box, color: 0xffffff, pos: [sx, 5, 0], scale: [0.95, 1.2, 0.95] });
      }
      g.add(new THREE.Mesh(mergeParts(gp), new THREE.MeshLambertMaterial({ vertexColors: true })));
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.6, 0.9), new THREE.MeshBasicMaterial({ map: arch }));
      beam.position.y = 8; g.add(beam);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: field, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      f.position.y = 3.6; g.add(f);
      g.visible = false; this.scene.add(g);
      this.gates.push({ group: g, d: 0, x: 0, passed: true, index: -1 });
    }
  }

  // ---------- sling ----------
  buildSling() {
    const g = new THREE.Group(); this.sling = g; this.scene.add(g);
    const wood = mat(0x8a5a2b);
    for (const sx of [-3.4, 3.4]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.9), wood); p.position.set(sx, 2.1, -2.5); g.add(p);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat(0xE69F00)); f.position.set(sx, 4.3, -2.5); g.add(f);
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 14), mat(0x6d7280)); pad.position.set(0, 0.08, 1.5); g.add(pad);
    const bandMat = mat(0xD55E00);
    this.bands = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1), bandMat); g.add(b); return b; });
    // start line
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    sl.position.set(0, 0.07, -1); g.add(sl);
  }
  // pull 0..1. Returns the car's z.
  setPull(pull) {
    const z = 0.4 + pull * 5.5, y = 0.1 + pull * 0.15;
    const a = this._a || (this._a = new THREE.Vector3()), c = this._c || (this._c = new THREE.Vector3());
    this.bands.forEach((b, i) => {
      const sx = i ? 1 : -1;
      a.set(sx * 3.4, 4.3, -2.5); c.set(sx * 0.9, 1.2 + y, z + 1.3);
      b.position.copy(a).add(c).multiplyScalar(0.5); b.scale.set(1, 1, a.distanceTo(c)); b.lookAt(c);
    });
    return z;
  }
  slingVisible(on) { this.sling.visible = on; }

  // ---------- particles ----------
  buildParticles() {
    const N = 160; this.pN = N; this.pi = 0;
    const g = new THREE.BufferGeometry();
    this.pPos = new Float32Array(N * 3); this.pCol = new Float32Array(N * 3);
    this.pVel = new Float32Array(N * 3); this.pLife = new Float32Array(N);
    for (let i = 0; i < N; i++) this.pPos[i * 3 + 1] = -999;
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    const dot = canvasTex(32, 32, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 14, 0, 6.3); c.fill(); });
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.34, map: dot, alphaTest: 0.4, vertexColors: true, sizeAttenuation: true, depthWrite: false }));
    this.points.frustumCulled = false; this.scene.add(this.points);
  }
  burst(x, y, z, hex, n, speed) {
    const c = new THREE.Color(hex);
    for (let k = 0; k < n; k++) {
      const i = this.pi; this.pi = (this.pi + 1) % this.pN;
      this.pPos[i * 3] = x; this.pPos[i * 3 + 1] = y; this.pPos[i * 3 + 2] = z;
      const a = Math.random() * 6.283, e = Math.random() * 2 - 0.3;
      this.pVel[i * 3] = Math.cos(a) * speed * Math.random(); this.pVel[i * 3 + 1] = e * speed * 0.8 + 2; this.pVel[i * 3 + 2] = Math.sin(a) * speed * Math.random();
      this.pCol[i * 3] = c.r; this.pCol[i * 3 + 1] = c.g; this.pCol[i * 3 + 2] = c.b; this.pLife[i] = 0.5 + Math.random() * 0.5;
    }
  }
  updateParticles(dt) {
    for (let i = 0; i < this.pN; i++) {
      if (this.pLife[i] <= 0) { this.pPos[i * 3 + 1] = -999; continue; }
      this.pLife[i] -= dt; this.pVel[i * 3 + 1] -= 14 * dt;
      this.pPos[i * 3] += this.pVel[i * 3] * dt; this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt; this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }

  // ---------- chunk population ----------
  populate(slot, index, si) {
    const r = rng(index * 7919 + 13), d0 = index * CHUNK;
    slot.nCoin = 0; slot.nHaz = 0; slot.nPad = 0; slot.nRamp = 0;
    const calm = index < 1;
    // coins
    if (!calm) {
      const kind = Math.floor(r() * 4), lane = (Math.floor(r() * 3) - 1) * 6.4, n = kind === 3 ? 18 : 10;
      for (let i = 0; i < n && slot.nCoin < MAXC; i++) {
        const k = slot.nCoin++;
        let x = lane, d = d0 + 6 + i * (kind === 3 ? 2.6 : 4.4), y = 1.3;
        if (kind === 1) x = lane + Math.sin(i * 0.9) * 4.5;
        if (kind === 2) y = 1.3 + Math.sin(i / (n - 1) * Math.PI) * 1.5;
        if (kind === 3) { x = (i % 3 - 1) * 4.2; d = d0 + 6 + Math.floor(i / 3) * 6; }
        slot.coinX[k] = Math.max(-9, Math.min(9, x)); slot.coinD[k] = d; slot.coinY[k] = y; slot.coinOn[k] = 1;
      }
    }
    // first-run guide: a line of coins leading straight into the first EVOLVE gate
    if (this.guide) {
      for (let dd = gateD(0) - 55; dd < gateD(0) - 4; dd += 5) if (dd >= d0 && dd < d0 + CHUNK && slot.nCoin < MAXC) {
        const k = slot.nCoin++; slot.coinX[k] = gateX(0); slot.coinD[k] = dd; slot.coinY[k] = 1.3; slot.coinOn[k] = 1;
      }
    }
    // hazards and pads: more bales the further out you go
    if (index >= 2) {
      const nh = Math.min(4, Math.floor(r() * (3.2 + index / 10)));
      for (let i = 0; i < nh && slot.nHaz < MAXH; i++) { const k = slot.nHaz++; slot.hazX[k] = (r() * 2 - 1) * 8; slot.hazD[k] = d0 + 15 + r() * 40; slot.hazOn[k] = 1; }
    }
    // two bales ahead of every EVOLVE gate, off to the sides so the gate lane stays open
    for (let g = 0; gateD(g) < d0 + CHUNK + 40; g++) {
      for (let j = 0; j < 2; j++) {
        const dd = gateD(g) - 20 - j * 14;
        if (dd < d0 || dd >= d0 + CHUNK || slot.nHaz >= MAXH) continue;
        const k = slot.nHaz++; slot.hazX[k] = Math.max(-8, Math.min(8, gateX(g) + (j ? -1 : 1) * (g % 2 ? 1 : -1) * 5)); slot.hazD[k] = dd; slot.hazOn[k] = 1;
      }
    }
    if (index >= 1 && r() < 0.5) { const k = slot.nPad++; slot.padX[k] = (r() * 2 - 1) * 6.5; slot.padD[k] = d0 + 12 + r() * 36; slot.padOn[k] = 1; }
    if (index >= 2 && r() < 0.35) { const k = slot.nRamp++; slot.rampX[k] = (r() * 2 - 1) * 6; slot.rampD[k] = d0 + 8 + r() * 38; slot.rampOn[k] = 1; }
    // write instances
    for (let i = 0; i < MAXC; i++) { const gi = si * MAXC + i;
      if (i < slot.nCoin) { const x = slot.coinX[i], d = slot.coinD[i], y = hillH(d) + slot.coinY[i];
        this.setI(this.coinOut, gi, x, y, -d, 1, 1, 1, 0); this.setI(this.coinIn, gi, x, y, -d, 1, 1, 1, 0);
      } else { this.hideI(this.coinOut, gi); this.hideI(this.coinIn, gi); } }
    for (let i = 0; i < MAXH; i++) { const gi = si * MAXH + i;
      if (i < slot.nHaz) { const x = slot.hazX[i], d = slot.hazD[i], h = hillH(d), sl = hillSlope(d);
        this.setI(this.bales, gi, x, h + 0.7, -d, 2.4, 1.4, 1.8, 0, Math.atan(sl));
        this.setI(this.straps, gi * 2, x, h + 0.72, -d - 0.45, 2.5, 1.5, 0.22, 0, Math.atan(sl));
        this.setI(this.straps, gi * 2 + 1, x, h + 0.72, -d + 0.45, 2.5, 1.5, 0.22, 0, Math.atan(sl));
      } else { this.hideI(this.bales, gi); this.hideI(this.straps, gi * 2); this.hideI(this.straps, gi * 2 + 1); } }
    for (let i = 0; i < MAXRAMP; i++) { const gi = si * MAXRAMP + i;
      if (i < slot.nRamp) { const d = slot.rampD[i]; this.setI(this.ramps, gi, slot.rampX[i], hillH(d), -d, 1, 1, 1, 0, Math.atan(hillSlope(d))); }
      else this.hideI(this.ramps, gi); }
    for (let i = 0; i < MAXP; i++) { const gi = si * MAXP + i;
      if (i < slot.nPad) { const d = slot.padD[i]; this.setI(this.pads, gi, slot.padX[i], hillH(d) + 0.1, -d, 4.2, 1, 6, 0, Math.atan(hillSlope(d))); }
      else this.hideI(this.pads, gi); }
    // scenery: trees and rocks away from the road
    const treeN = this.tv ? 11 : MAXT;
    for (let i = 0; i < MAXT; i++) { const gi = si * MAXT + i;
      if (i < treeN) {
        const side = i % 2 ? 1 : -1, x = side * (13 + r() * (i < 8 ? 12 : 55)), d = d0 + r() * CHUNK, h = hillH(d);
        const s = 0.8 + r() * 1.1;
        this.setI(this.trunks, gi, x, h, -d, s, 2.2 * s, s, 0);
        this.setI(this.tops, gi, x, h + 1.6 * s, -d, 2.4 * s, 4.2 * s, 2.4 * s, r() * 3);
        this.setI(this.tops2, gi, x, h + 3.6 * s, -d, 1.7 * s, 3.4 * s, 1.7 * s, r() * 3);
      } else { this.hideI(this.trunks, gi); this.hideI(this.tops, gi); this.hideI(this.tops2, gi); } }
    for (let i = 0; i < MAXR; i++) { const gi = si * MAXR + i;
      const side = i % 2 ? 1 : -1, x = side * (12.5 + r() * 30), d = d0 + r() * CHUNK, s = 0.6 + r() * 1.4;
      this.setI(this.rocks, gi, x, hillH(d) + s * 0.4, -d, s * 1.3, s * 0.8, s, r() * 3); }
    this.trunks.instanceMatrix.needsUpdate = this.tops.instanceMatrix.needsUpdate = this.tops2.instanceMatrix.needsUpdate = true;
    this.rocks.instanceMatrix.needsUpdate = this.coinOut.instanceMatrix.needsUpdate = this.coinIn.instanceMatrix.needsUpdate = true;
    this.bales.instanceMatrix.needsUpdate = this.straps.instanceMatrix.needsUpdate = this.pads.instanceMatrix.needsUpdate = this.ramps.instanceMatrix.needsUpdate = true;
  }
  buildChunk(si, index) {
    const slot = this.slots[si]; slot.index = index;
    this.buildRoadGeometry(slot, index); this.populate(slot, index, si);
  }

  // ---------- run lifecycle ----------
  reset() {
    this.minIndex = -1;
    for (let i = 0; i < this.slotsN; i++) this.buildChunk(((this.minIndex + i) % this.slotsN + this.slotsN) % this.slotsN, this.minIndex + i);
    this.clearAir(); this.setFinish(null); this.setPreview(null, 0);
    this.nextGate = 0; this.gates.forEach((g) => { g.index = -1; g.passed = true; g.group.visible = false; }); this.placeGates();
  }
  placeGates() {
    for (let k = 0; k < 2; k++) {
      const gi = this.nextGate + k, g = this.gates[gi % 2];
      if (g.index === gi) continue;
      g.index = gi; g.d = gateD(gi); g.x = gateX(gi); g.passed = false;
      const h = hillH(g.d), sl = hillSlope(g.d);
      g.group.position.set(g.x, h, -g.d); g.group.rotation.x = 0; g.group.visible = true;
    }
  }
  update(carD, carZ, dt, t) {
    const want = Math.floor(carD / CHUNK) - 1;
    while (this.minIndex < want) {
      const si = ((this.minIndex % this.slotsN) + this.slotsN) % this.slotsN;
      this.minIndex++;
      this.buildChunk(si, this.minIndex + this.slotsN - 1);
    }
    let moved = false;
    while (gateD(this.nextGate) < carD - 40) { this.nextGate++; moved = true; }
    if (moved) this.placeGates();
    this.far.position.z = carZ; this.far.position.x = 0;
    this.clouds.position.z = carZ; this.clouds.position.x = Math.sin(t * 0.03) * 60;
    this.updateParticles(dt);
    if (this.flashT < 0.6) { this.flashT += dt; const f = this.flashT; this.flash.scale.setScalar(1 + f * 34); this.flash.material.opacity = Math.max(0, 1 - f / 0.6); this.flash.visible = f < 0.6; }
    if (this.ring.visible) this.ring.rotation.y = t * 2;
  }
  slotFor(idx) {
    const s = this.slots[((idx % this.slotsN) + this.slotsN) % this.slotsN];
    return s.index === idx ? s : null;
  }
  // Swept collision between the car's last and current distance. cb: coin(), hit(), pad(), gate(ok, g)
  collide(run, cb) {
    const d1 = run.d, d0 = Math.min(run._pd == null ? d1 : run._pd, d1); run._pd = d1;
    const i0 = Math.floor((d0 - 3) / CHUNK), i1 = Math.floor((d1 + 3) / CHUNK);
    const cy = run.ground + run.y + 1.0;
    for (let ci = i0; ci <= i1; ci++) {
      const s = this.slotFor(ci); if (!s) continue; const si = ((ci % this.slotsN) + this.slotsN) % this.slotsN;
      for (let i = 0; i < s.nCoin; i++) {
        if (!s.coinOn[i]) continue; const d = s.coinD[i];
        if (d < d0 - 1.4 || d > d1 + 1.4) continue;
        if (Math.abs(s.coinX[i] - run.x) > 2.0 || Math.abs(hillH(d) + s.coinY[i] - cy) > 2.4) continue;
        s.coinOn[i] = 0; const gi = si * MAXC + i; this.hideI(this.coinOut, gi); this.hideI(this.coinIn, gi);
        this.coinOut.instanceMatrix.needsUpdate = this.coinIn.instanceMatrix.needsUpdate = true;
        cb.coin(s.coinX[i], hillH(d) + s.coinY[i], -d);
      }
      for (let i = 0; i < s.nHaz; i++) {
        if (!s.hazOn[i]) continue; const d = s.hazD[i];
        if (d < d0 - 1.4 || d > d1 + 1.4 || Math.abs(s.hazX[i] - run.x) > 2.3 || run.y > 1.5) continue;
        s.hazOn[i] = 0; const gi = si * MAXH + i; this.hideI(this.bales, gi); this.hideI(this.straps, gi * 2); this.hideI(this.straps, gi * 2 + 1);
        this.bales.instanceMatrix.needsUpdate = this.straps.instanceMatrix.needsUpdate = true;
        cb.hit(s.hazX[i], hillH(d) + 1, -d);
      }
      for (let i = 0; i < s.nPad; i++) {
        if (!s.padOn[i]) continue; const d = s.padD[i];
        if (d < d0 - 3.2 || d > d1 + 3.2 || Math.abs(s.padX[i] - run.x) > 2.9 || run.y > 1.2) continue;
        s.padOn[i] = 0; cb.pad(s.padX[i], hillH(d), -d);
      }
      for (let i = 0; i < s.nRamp; i++) {
        if (!s.rampOn[i]) continue; const d = s.rampD[i];
        if (d1 < d + 4.5 || d0 > d + 8 || Math.abs(s.rampX[i] - run.x) > 2.7 || run.air) continue;
        s.rampOn[i] = 0; cb.ramp(run.x, hillH(d) + 1.5, -d - 5);
      }
    }
    const A = this.air, base = this.slotsN * MAXC;
    for (let i = 0; i < A.n; i++) {
      if (!A.on[i]) continue; const d = A.d[i];
      if (d < d0 - 1.4 || d > d1 + 1.4) continue;
      if (Math.abs(run.x) > 2.0 || Math.abs(hillH(d) + A.y[i] - cy) > 2.4) continue;
      A.on[i] = 0; this.hideI(this.coinOut, base + i); this.hideI(this.coinIn, base + i);
      this.coinOut.instanceMatrix.needsUpdate = this.coinIn.instanceMatrix.needsUpdate = true;
      cb.coin(0, hillH(d) + A.y[i], -d);
    }
    if (A.ringOn && A.ringD <= d1 + 1) {
      A.ringOn = 0;
      if (Math.abs(run.x - A.ringX) < 3.4 && Math.abs(run.ground + run.y + 1 - A.ringY) < 3.4) { this.ring.visible = false; cb.ring(0, A.ringY, -A.ringD); }
    }
    for (const g of this.gates) {
      if (g.passed || g.index < 0) continue;
      if (g.d <= d1) {
        g.passed = true; cb.gate(Math.abs(run.x - g.x) < 4.6, g);
      }
    }
  }
}
