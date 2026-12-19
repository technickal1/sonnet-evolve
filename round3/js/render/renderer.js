// Renderer, resize, quality, resolution governor and debug overlay (section 9).
import * as THREE from 'three';

export function createRenderer(canvas, { quality = 'high', showFps = false, governor = true } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: quality === 'high', alpha: false, stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 420);

  let scale = 1, cssW = 1, cssH = 1;
  let fps = 0, ms = 0;
  let accMs = 0, accN = 0, accT = 0, goodStreak = 0, ignoreUntil = 0, clock = 0, capScale = 1, capUntil = 0;
  let overlay = null, overlayTimer = 0;
  if (showFps) {
    overlay = document.createElement('div');
    overlay.setAttribute('data-debug', '1');
    overlay.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;font:600 14px/1.3 monospace;color:#fff;background:rgba(0,0,0,.55);padding:4px 8px;white-space:pre;pointer-events:none';
    document.body.appendChild(overlay);
  }

  function resize() {
    cssW = Math.max(1, window.innerWidth);
    cssH = Math.max(1, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    let w = quality === 'low' ? Math.min(1280, cssW) : Math.min(cssW * Math.min(dpr, 1.5), 1920);
    const h = w * cssH / cssW;
    renderer.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)), false);
    camera.aspect = cssW / cssH;
    camera.updateProjectionMatrix();
  }
  function setScale(s) { scale = Math.min(1, Math.max(0.6, s)); resize(); }
  function noteScreenChange() { ignoreUntil = clock + 3; accMs = 0; accN = 0; accT = 0; }

  // Called once per animation frame with the real frame time in ms.
  function frame(dtMs) {
    clock += dtMs / 1000;
    ms = ms ? ms * 0.9 + dtMs * 0.1 : dtMs;
    fps = 1000 / Math.max(1, ms);
    if (clock < ignoreUntil) return;
    accMs += dtMs; accN++; accT += dtMs / 1000;
    if (accT >= 2) {
      const avg = accMs / accN;
      if (governor) {
        if (avg > 30) {
          goodStreak = 0;
          if (scale > 0.6) { setScale(scale - 0.1); capScale = scale; capUntil = clock + 90; }
        } else if (avg < 20) {
          // After a drop, do not climb back above the level that just worked for 90 s: the garage and aim screens can be cheaper than a run,
          // so without this every run would start too sharp, stutter, and be stepped down again.
          if (++goodStreak >= 3) { goodStreak = 0; const top = clock < capUntil ? capScale : 1; if (scale < top - 0.001) setScale(Math.min(top, scale + 0.1)); }
        } else goodStreak = 0;
      }
      accMs = 0; accN = 0; accT = 0;
    }
  }

  function info() {
    const r = renderer.info.render;
    return { calls: r.calls, tris: r.triangles, fps: Math.round(fps), ms: Math.round(ms * 10) / 10, scale: Math.round(scale * 10) / 10, quality };
  }
  function render() {
    renderer.render(scene, camera);
    if (overlay && (clock - overlayTimer > 0.5 || overlayTimer > clock)) {
      overlayTimer = clock;
      const i = info();
      overlay.textContent = `fps ${i.fps}  ${i.ms} ms\ncalls ${i.calls}  tris ${i.tris}\nscale ${i.scale}  ${i.quality}`;
    }
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 100));
  return { renderer, scene, camera, resize, render, setScale, info, frame, noteScreenChange, quality };
}
