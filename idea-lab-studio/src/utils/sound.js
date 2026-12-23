// Zero-dependency subtle Web Audio API synthesizer for tactile workbench feedback.
// Safe in browsers where AudioContext is unavailable or blocked until first gesture.

let ctx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq, duration = 0.06, type = 'sine', gainPeak = 0.04, endFreq = null) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export const sfx = {
  click(on) {
    if (!on) return;
    tone(520, 0.035, 'triangle', 0.03, 380);
  },
  snap(on) {
    if (!on) return;
    tone(320, 0.045, 'triangle', 0.04, 640);
  },
  pop(on) {
    if (!on) return;
    tone(420, 0.055, 'sine', 0.035, 720);
  },
  chime(on) {
    if (!on) return;
    tone(523.25, 0.14, 'sine', 0.035);
    setTimeout(() => tone(659.25, 0.18, 'sine', 0.032), 75);
    setTimeout(() => tone(783.99, 0.24, 'sine', 0.028), 155);
  },
  warn(on) {
    if (!on) return;
    tone(220, 0.11, 'sawtooth', 0.02, 165);
    setTimeout(() => tone(175, 0.14, 'sawtooth', 0.02, 130), 100);
  },
  tick(on) {
    if (!on) return;
    tone(920, 0.022, 'sine', 0.018);
  },
};
