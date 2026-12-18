// sound.js — tiny WebAudio synth: no audio files, everything is generated.
// Card snaps, shield chimes, hits and a win arpeggio. Starts on first click
// (browser autoplay rules) and can be muted with the button or the M key.

let ctx = null;
let muted = false;

export function soundMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain || 0.12, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  deal()   { tone(520, 0.09, "triangle", 0.06, 760); },
  play()   { tone(340, 0.12, "triangle", 0.13, 620); tone(880, 0.08, "sine", 0.05, null, 0.03); },
  hit()    { tone(150, 0.22, "sawtooth", 0.14, 60); tone(90, 0.26, "square", 0.08, 45); },
  shield() { tone(660, 0.18, "sine", 0.1, 990); tone(1320, 0.14, "sine", 0.05, null, 0.05); },
  heal()   { tone(523, 0.16, "sine", 0.09); tone(784, 0.2, "sine", 0.09, null, 0.1); },
  combo()  { [659, 880, 1175].forEach((f, i) => tone(f, 0.16, "triangle", 0.11, null, i * 0.07)); },
  hurt()   { tone(220, 0.24, "sawtooth", 0.13, 110); },
  turn()   { tone(440, 0.1, "triangle", 0.07, 554); },
  draft()  { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, "triangle", 0.1, null, i * 0.08)); },
  win()    { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.34, "triangle", 0.13, null, i * 0.13)); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "sine", 0.12, null, i * 0.2)); },
};
