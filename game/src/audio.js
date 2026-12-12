// WebAudio synth — no audio files. Crackling fire bed + one-shot effects.
// Everything is created lazily on the first user gesture (autoplay policy).
let ctx = null, master = null, muted = false, bedStarted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startFireBed();
  return true;
}
function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { // brownish noise: a low hearth rumble
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    d[i] = last * 3.2;
  }
  return buf;
}
function startFireBed() {
  if (bedStarted) return; bedStarted = true;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3); src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.16;
  src.connect(lp).connect(g).connect(master); src.start();
  // Random ember pops over the rumble.
  const pop = () => {
    if (!ctx) return;
    tone(900 + Math.random() * 1600, 0.03, 'square', 0.012, 300);
    setTimeout(pop, 180 + Math.random() * 1400);
  };
  setTimeout(pop, 600);
  // A slow minor drone, two detuned triangles through a gentle lowpass.
  for (const f of [110, 164.8]) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const og = ctx.createGain(); og.gain.value = 0.018;
    o.connect(og).connect(master); o.start();
  }
}
function tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseHit(dur, vol, freq) {
  if (!ctx) return;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(1);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(bp).connect(g).connect(master); src.start(); src.stop(ctx.currentTime + dur);
}
export const audio = {
  unlock() { ensure(); },
  setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
  play(name) {
    if (!ensure() || muted) return;
    switch (name) {
      case 'card': noiseHit(0.12, 0.12, 2400); tone(520, 0.08, 'triangle', 0.05, 760); break;
      case 'attack': noiseHit(0.18, 0.22, 900); tone(220, 0.16, 'sawtooth', 0.08, 70); break;
      case 'block': tone(340, 0.14, 'triangle', 0.12, 240); noiseHit(0.08, 0.06, 1800); break;
      case 'hurt': tone(160, 0.25, 'sawtooth', 0.14, 60); noiseHit(0.2, 0.16, 500); break;
      case 'fire': noiseHit(0.5, 0.2, 700); tone(90, 0.45, 'sine', 0.16, 45); break;
      case 'coin': tone(1320, 0.09, 'square', 0.05); tone(1760, 0.14, 'square', 0.05, null, 0.07); break;
      case 'draft': [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, null, i * 0.09)); break;
      case 'relic': [392, 587, 880, 1175].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, null, i * 0.11)); break;
      case 'turn': tone(440, 0.1, 'triangle', 0.07, 330); break;
      case 'step': noiseHit(0.09, 0.08, 600); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.14)); break;
      case 'lose': [330, 262, 196, 131].forEach((f, i) => tone(f, 0.55, 'triangle', 0.11, null, i * 0.18)); break;
      case 'click': tone(700, 0.05, 'triangle', 0.05, 900); break;
    }
  },
};
