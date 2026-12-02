// Neon Breaker — all sound is synthesized live with WebAudio: short neon
// blips for bounces, a pitch ladder for brick breaks, little arpeggios for
// gifts and jingles for wave clears and game over. No audio files, and
// every call is guarded so a browser without audio simply plays silently.

let ctx = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'square', vol = 0.05, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is decoration; a failed blip must never break the game.
  }
}

function noiseBurst(dur = 0.08, vol = 0.06) {
  if (!ctx || muted) return;
  try {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    // As above.
  }
}

/** Play the sounds for a world-step event bitmask (see world.js EV_*). */
export function playEvents(ev, combo) {
  if (!ctx || muted || ev === 0) return;
  // Bit values mirror world.js: PADDLE 1, WALL 2, BRICK 4, BREAK 8,
  // CATCH 16, LAUNCH 32, LOSE 64, WAVE 128, OVER 256.
  if (ev & 1) tone(190, 0.06, 'square', 0.045);
  if (ev & 2) tone(140, 0.04, 'square', 0.03);
  if (ev & 4 && !(ev & 8)) tone(320 + combo * 12, 0.05, 'triangle', 0.05);
  if (ev & 8) {
    noiseBurst(0.09, 0.07);
    tone(420 + Math.min(combo, 20) * 26, 0.1, 'triangle', 0.06, 880 + combo * 20);
  }
  if (ev & 16) {
    tone(523, 0.07, 'square', 0.05);
    tone(659, 0.07, 'square', 0.05, null, 0.06);
    tone(784, 0.1, 'square', 0.05, null, 0.12);
  }
  if (ev & 32) tone(262, 0.08, 'square', 0.045, 392);
  if (ev & 64) tone(300, 0.35, 'sawtooth', 0.05, 70);
  if (ev & 128) {
    tone(523, 0.09, 'square', 0.05);
    tone(659, 0.09, 'square', 0.05, null, 0.08);
    tone(784, 0.09, 'square', 0.05, null, 0.16);
    tone(1047, 0.16, 'square', 0.055, null, 0.24);
  }
  if (ev & 256) {
    tone(392, 0.16, 'triangle', 0.06);
    tone(330, 0.16, 'triangle', 0.06, null, 0.15);
    tone(262, 0.16, 'triangle', 0.06, null, 0.3);
    tone(196, 0.34, 'triangle', 0.06, null, 0.45);
  }
}
