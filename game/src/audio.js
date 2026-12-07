// Sound: tiny WebAudio blips, no audio files. The context is created on
// the first user gesture (browsers block sound before that) and every
// call is guarded, so the game plays silently — never crashes — where
// audio is unavailable, including headless screenshot runs.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx || muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      muted = true;
      return;
    }
    ctx = new AC();
  } catch {
    muted = true;
  }
}

function blip(freq, dur, type, gain) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never stop the match.
  }
}

export function soundKick() {
  blip(150, 0.08, 'square', 0.12);
}

export function soundPass() {
  blip(320, 0.06, 'sine', 0.08);
}

export function soundGoal() {
  blip(523, 0.16, 'sine', 0.16);
  setTimeout(() => blip(659, 0.16, 'sine', 0.16), 120);
  setTimeout(() => blip(784, 0.3, 'sine', 0.18), 240);
}

export function soundWhistle(long) {
  blip(2200, long ? 0.7 : 0.25, 'square', 0.07);
  if (long) setTimeout(() => blip(2200, 0.5, 'square', 0.07), 800);
}

export function soundClick() {
  blip(660, 0.05, 'sine', 0.06);
}
