// Synthesised sounds, no files (section 6). The AudioContext starts on the first user input.
export function createAudio() {
  let ctx = null, master = null, noise = null, isMuted = false;
  let voices = [];
  let eng = null, lastEng = -1;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = isMuted ? 0 : 0.6; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function add(stop, dur) {
    const now = ctx.currentTime;
    voices = voices.filter((v) => v.end > now);
    voices.push({ stop, end: now + dur });
    while (voices.length > 12) { const v = voices.shift(); try { v.stop(); } catch (e) { /* ignore */ } }
  }
  function tone(type, f0, f1, dur, vol, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    add(() => o.stop(), dur + delay);
  }
  function hiss(dur, vol, f0, f1, type = 'bandpass', delay = 0) {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); f.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
    add(() => s.stop(), dur + delay);
  }
  const SOUNDS = {
    stretch: () => tone('square', 110, 320, 1.3, 0.05),
    twang: () => { tone('triangle', 560, 130, 0.4, 0.28); tone('sine', 280, 70, 0.3, 0.2); },
    coin: (o) => { const f = 880 * Math.pow(2, Math.min(12, (o && o.streak) || 0) / 12); tone('sine', f, f, 0.1, 0.18); tone('sine', f * 1.5, f * 1.5, 0.14, 0.18, 0.07); },
    boost: () => hiss(0.55, 0.3, 400, 2600),
    jump: () => tone('sine', 220, 700, 0.28, 0.2),
    land: () => { tone('sine', 130, 45, 0.2, 0.3); hiss(0.14, 0.2, 500, 120, 'lowpass'); },
    bonk: () => { tone('square', 160, 60, 0.14, 0.2); hiss(0.1, 0.15, 900, 200, 'lowpass'); },
    fanfare: () => { [523, 659, 784, 1047].forEach((f, i) => { tone('triangle', f, f, i === 3 ? 0.9 : 0.2, 0.22, i * 0.13); tone('sine', f * 2, f * 2, i === 3 ? 0.9 : 0.2, 0.07, i * 0.13); }); },
    tick: () => tone('sine', 1000, 900, 0.04, 0.08),
    buy: () => { tone('sine', 700, 700, 0.1, 0.2); tone('sine', 1050, 1050, 0.2, 0.2, 0.09); },
    deny: () => tone('square', 150, 110, 0.14, 0.1),
    perfect: () => { [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.16, 0.2, i * 0.06)); },
    cheer: () => { hiss(0.6, 0.18, 1200, 2400); [660, 880, 1100].forEach((f, i) => tone('sine', f, f * 1.1, 0.2, 0.12, i * 0.08)); },
  };
  return {
    unlock() { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    play(name, opts) { if (!ctx || isMuted || ctx.state !== 'running') return; const f = SOUNDS[name]; if (f) f(opts); },
    engine(speed01, throttle01) {
      if (!ctx || ctx.state !== 'running') return;
      // Called every frame; the hum only needs retuning about 15 times a second (each call queues two automation events).
      const now = ctx.currentTime;
      if (now - lastEng < 0.065 && (speed01 !== 0 || throttle01 !== 0)) return;
      lastEng = now;
      const level = isMuted ? 0 : throttle01 * 0.05 * (0.4 + speed01);
      if (!eng) {
        if (level <= 0) return;
        const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(master); o.start();
        eng = { o, g };
      }
      const t = ctx.currentTime;
      eng.o.frequency.setTargetAtTime(48 + speed01 * 150, t, 0.1);
      eng.g.gain.setTargetAtTime(level, t, 0.1);
    },
    setMuted(b) { isMuted = !!b; if (master) master.gain.value = isMuted ? 0 : 0.6; if (isMuted && eng) eng.g.gain.value = 0; },
    muted: () => isMuted,
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
  };
}
