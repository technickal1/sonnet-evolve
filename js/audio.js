// Tiny WebAudio synth. No audio files. Created on the first user gesture.
let ctx = null, master = null, engine = null, engGain = null, noiseBuf = null;
let enabled = true;

export function setEnabled(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.5 : 0;
}
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? 0.5 : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
function tone(freq, t0, dur, type, vol, slideTo) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + t0 + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + dur);
  o.connect(g); g.connect(master); o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + dur + 0.05);
}
function noise(t0, dur, freq, vol) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, ctx.currentTime + t0);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(ctx.currentTime + t0); s.stop(ctx.currentTime + t0 + dur);
}
export const sfx = {
  tick() { tone(660, 0, 0.06, 'square', 0.08); },
  buy() { tone(523, 0, 0.1, 'triangle', 0.2); tone(784, 0.09, 0.18, 'triangle', 0.2); },
  deny() { tone(160, 0, 0.18, 'sawtooth', 0.15, 110); },
  coin() { tone(988, 0, 0.07, 'square', 0.1); tone(1319, 0.06, 0.12, 'square', 0.1); },
  boost() { noise(0, 0.5, 1800, 0.35); tone(300, 0, 0.4, 'sawtooth', 0.08, 900); },
  hit() { noise(0, 0.25, 300, 0.5); tone(120, 0, 0.2, 'square', 0.2, 60); },
  launch() { tone(900, 0, 0.35, 'sawtooth', 0.18, 120); noise(0, 0.3, 1200, 0.3); },
  evolve() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.08, 0.2, 'triangle', 0.22)); },
  land() { noise(0, 0.15, 220, 0.4); },
  result() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.2)); },
  pull(p) { tone(180 + p * 500, 0, 0.05, 'triangle', 0.06); },
};
export function engineStart() {
  if (!ctx || engine) return;
  engine = ctx.createOscillator(); engGain = ctx.createGain();
  engine.type = 'sawtooth'; engine.frequency.value = 60;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  engGain.gain.value = 0.0;
  engine.connect(lp); lp.connect(engGain); engGain.connect(master); engine.start();
}
export function engineUpdate(speed, grounded) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(50 + speed * 1.6, t, 0.08);
  engGain.gain.setTargetAtTime(speed > 2 ? (grounded ? 0.06 : 0.025) : 0, t, 0.1);
}
export function engineStop() {
  if (!engine) return;
  try { engine.stop(); } catch (e) { /* already stopped */ }
  engine = null; engGain = null;
}
