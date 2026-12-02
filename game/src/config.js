// Neon Breaker — tuning constants. The field is a fixed 1280x720 logical
// stage; the browser shell scales it to the window, so every rule and every
// screenshot works in these coordinates.

export const FIELD = { width: 1280, height: 720, hud: 64, wall: 14 };

export const STEP = 1 / 120;

export const PADDLE = {
  y: 664,
  height: 14,
  baseWidth: 132,
  wideWidth: 196,
  speed: 980,
  wideSeconds: 20,
};

export const BALL = {
  radius: 9,
  baseSpeed: 430,
  maxSpeed: 860,
  speedPerBrick: 2.5,
  speedPerWave: 26,
  maxAngle: (Math.PI * 65) / 180,
  slowSeconds: 10,
  slowFactor: 0.68,
};

export const BRICKS = {
  cols: 12,
  gap: 6,
  top: 108,
  height: 26,
  // Points for a brick of each hit-point tier, before the combo multiplier.
  points: [0, 50, 80, 120],
  // Neon palette by hit points: a brick cools as it is chipped down.
  colors: ['', '#22d3ee', '#a78bfa', '#fb7185'],
  glow: ['', '#0e7490', '#7c3aed', '#e11d48'],
};

export const DROPS = {
  fallSpeed: 150,
  width: 34,
  height: 16,
  // Letters and colours: W wide paddle, M multiball, S slow-mo, L extra life.
  colors: { W: '#34d399', M: '#fbbf24', S: '#38bdf8', L: '#fb7185' },
};

export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const WAVE_CLEAR_BONUS = 250;
