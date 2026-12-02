// Kebun Lestari — tiny WebAudio sound effects. No audio files:
// every sound is an oscillator blip, so the game loads nothing extra.

let audioCtx = null;

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function blip(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
  const ac = ctx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  plant() { blip(520, 0.12, 'triangle', 0.07, 780); },
  water() { blip(900, 0.18, 'sine', 0.06, 420); },
  harvest() { blip(660, 0.1, 'triangle', 0.08); setTimeout(() => blip(880, 0.14, 'triangle', 0.08), 90); },
  pest() { blip(220, 0.12, 'square', 0.05, 160); },
  coin() { blip(1180, 0.1, 'sine', 0.06, 1560); },
  day() { blip(392, 0.15, 'triangle', 0.06); setTimeout(() => blip(523, 0.2, 'triangle', 0.06), 130); },
  error() { blip(180, 0.15, 'square', 0.05); },
  click() { blip(700, 0.05, 'sine', 0.04); },
};
