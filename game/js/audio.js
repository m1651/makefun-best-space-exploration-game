// audio.js — the game's own sounds, synthesized with WebAudio: no audio
// files are loaded. A soft thrust hum, a scan ping, a discovery chime, a
// dull bump, and a quiet ambient pad that starts on the first input.

let audioCtx = null;
let master = null;
let thrustNodes = null;
let muted = false;

/** Create the audio context on first user input (browsers require a gesture). */
export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();
  master = audioCtx.createGain();
  master.gain.value = 0.5;
  master.connect(audioCtx.destination);
  startAmbientPad();
}

/** A low, slow pad that sits under the game. */
function startAmbientPad() {
  const padGain = audioCtx.createGain();
  padGain.gain.value = 0.035;
  padGain.connect(master);
  for (const freq of [55, 82.5, 110.3]) {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(padGain);
    osc.start();
  }
}

/** A short tone with a soft attack and decay. */
function blip(freq, dur, type, volume, slideTo) {
  if (!audioCtx || muted) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.05);
}

/** The scan ping: a rising two-note sweep. */
export function playScanPing() {
  blip(660, 0.5, 'sine', 0.25, 1320);
  setTimeout(() => blip(990, 0.4, 'sine', 0.18, 1480), 120);
}

/** The discovery chime: three notes climbing. */
export function playDiscoveryChime() {
  blip(523, 0.35, 'triangle', 0.22);
  setTimeout(() => blip(659, 0.35, 'triangle', 0.22), 110);
  setTimeout(() => blip(784, 0.6, 'triangle', 0.25), 220);
}

/** A dull thud for a bump against rock or a world. */
export function playBump(hard) {
  blip(hard ? 70 : 95, 0.25, 'sawtooth', hard ? 0.3 : 0.18, 45);
}

/** A warm refuel tone at the station. */
export function playRefuel() {
  blip(392, 0.5, 'sine', 0.2, 523);
  setTimeout(() => blip(523, 0.7, 'sine', 0.2, 659), 180);
}

/** A soft click for buttons and target changes. */
export function playClick() {
  blip(1200, 0.07, 'square', 0.08);
}

/** The engine hum while thrusting: a filtered sawtooth that follows thrust. */
export function setThrustSound(on) {
  if (!audioCtx) return;
  if (on && !thrustNodes) {
    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 68;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = audioCtx.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.06, audioCtx.currentTime + 0.15);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start();
    thrustNodes = { osc, gain };
  } else if (!on && thrustNodes) {
    const { osc, gain } = thrustNodes;
    thrustNodes = null;
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.2);
    setTimeout(() => {
      try { osc.stop(); } catch (e) { /* already stopped */ }
    }, 300);
  }
}

/** Toggle all sound. Returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  if (!muted) setThrustSound(false);
  return muted;
}
