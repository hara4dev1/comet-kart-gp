// Synthesised sound: engine hum, countdown beeps, pickups, boosts, jingles.
// Everything is oscillators and noise — no audio files, works offline.
let ctx = null, master = null, engineOsc = null, engineGain = null;
export let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt).connect(engineGain).connect(master);
    engineOsc.start();
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.05 : 0, t, 0.1);
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 900) {
  if (!ctx) return;
  const t = ctx.currentTime, len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start(t);
}
export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.12),
  goBeep: () => tone(880, 0.45, 'square', 0.16),
  pickup: () => { tone(720, 0.1, 'sine', 0.2); tone(1080, 0.14, 'sine', 0.2, null, 0.07); },
  boost: () => { noise(0.5, 0.2, 600); tone(300, 0.45, 'sawtooth', 0.1, 900); },
  driftBoost: () => { noise(0.35, 0.16, 1200); tone(500, 0.3, 'triangle', 0.16, 1100); },
  spin: () => tone(700, 0.55, 'triangle', 0.22, 140),
  shieldPop: () => { tone(1200, 0.12, 'sine', 0.2, 600); noise(0.15, 0.1, 2000); },
  rocket: () => { noise(0.6, 0.18, 1500); tone(900, 0.5, 'sawtooth', 0.07, 1800); },
  bump: () => noise(0.12, 0.14, 300),
  lap: () => { tone(660, 0.12, 'square', 0.1); tone(990, 0.2, 'square', 0.1, null, 0.1); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.22, null, i * 0.14)),
  click: () => tone(600, 0.06, 'sine', 0.12),
};
