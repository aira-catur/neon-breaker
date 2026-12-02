// Neon Breaker — the whole game as a pure, deterministic simulation.
// No DOM, no clock, no audio: step(dt, input) advances the world and returns
// a bitmask of events, so the browser shell can add sound and the test
// harness can play thousands of frames headlessly. The same seed and the
// same inputs always produce the same game.

import { BALL, BRICKS, DROPS, FIELD, MAX_LIVES, PADDLE, START_LIVES, WAVE_CLEAR_BONUS } from './config.js';
import { mulberry32 } from './random.js';

export const EV_NONE = 0;
export const EV_PADDLE = 1;
export const EV_WALL = 2;
export const EV_BRICK = 4;
export const EV_BREAK = 8;
export const EV_CATCH = 16;
export const EV_LAUNCH = 32;
export const EV_LOSE = 64;
export const EV_WAVE = 128;
export const EV_OVER = 256;

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

const BRICK_X0 = FIELD.wall + 10;
const BRICK_AREA = FIELD.width - 2 * (FIELD.wall + 10);
const BRICK_W = (BRICK_AREA - (BRICKS.cols - 1) * BRICKS.gap) / BRICKS.cols;

// Wave layouts: one character per brick, '.' is a gap, '1'..'3' are hit
// points. Twelve columns, matching BRICKS.cols. Later waves reuse the four
// shapes with tougher bricks and a faster ball.
const PATTERNS = [
  [
    '111111111111',
    '122222222221',
    '112222222211',
    '111222222111',
    '111122221111',
    '111111111111',
  ],
  [
    '2.2.2.2.2.2.',
    '.1.1.1.1.1.1',
    '2.2.2.2.2.2.',
    '.1.1.1.1.1.1',
    '111111111111',
    '............',
  ],
  [
    '3..11..11..3',
    '3..11..11..3',
    '3..111111..3',
    '3..111111..3',
    '3..11..11..3',
    '222222222222',
  ],
  [
    '.....11.....',
    '....1221....',
    '...123321...',
    '..12333321..',
    '.1222222221.',
    '111111111111',
  ],
];

// Which falling gift each marked brick carries, dealt at build time so a
// wave is identical for every player of the seed.
const DROP_KINDS = ['W', 'M', 'S', 'W', 'M', 'S', 'L'];

function makeBall(x, y, speed, angle) {
  return {
    x, y,
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
    speed,
    stuck: false,
    trail: [],
  };
}

export function createWorld(seed) {
  const world = {
    seed,
    rng: mulberry32(seed),
    state: null,
    reset(nextSeed) {
      if (nextSeed !== undefined) {
        this.seed = nextSeed;
        this.rng = mulberry32(nextSeed);
      }
      const s = {
        phase: PHASE_TITLE,
        time: 0,
        score: 0,
        hi: 0,
        lives: START_LIVES,
        wave: 1,
        combo: 0,
        mult: 1,
        paddle: { x: FIELD.width / 2, w: PADDLE.baseWidth, wideT: 0 },
        balls: [],
        bricks: [],
        bricksLeft: 0,
        parts: [],
        floats: [],
        drops: [],
        shake: 0,
        banner: '',
        bannerT: 0,
        serveT: 0,
        slowT: 0,
        overScore: 0,
        overWave: 0,
      };
      this.state = s;
      buildWave(this, 1);
      serveBall(this, true);
      return s;
    },
    startGame() {
      const s = this.state;
      s.score = 0;
      s.lives = START_LIVES;
      s.combo = 0;
      s.mult = 1;
      s.phase = PHASE_PLAY;
      s.drops.length = 0;
      s.floats.length = 0;
      buildWave(this, 1);
      serveBall(this, false);
    },
    step(dt, input) {
      return stepWorld(this, dt, input ?? {});
    },
  };
  world.reset(seed);
  return world;
}

export function buildWave(world, wave) {
  const s = world.state;
  s.wave = wave;
  s.bricks = [];
  const pattern = PATTERNS[(wave - 1) % PATTERNS.length];
  const toughen = Math.floor((wave - 1) / PATTERNS.length); // +1 hp to some bricks each lap
  let dropsToDeal = 3 + (wave % 3);
  for (let row = 0; row < pattern.length; row += 1) {
    for (let col = 0; col < BRICKS.cols; col += 1) {
      const ch = pattern[row][col];
      if (ch === '.') continue;
      let hp = ch.charCodeAt(0) - 48;
      if (toughen > 0 && hp < 3 && world.rng() < 0.22 * toughen) hp += 1;
      const brick = {
        x: BRICK_X0 + col * (BRICK_W + BRICKS.gap),
        y: BRICKS.top + row * (BRICKS.height + BRICKS.gap),
        w: BRICK_W,
        h: BRICKS.height,
        hp,
        maxHp: hp,
        drop: null,
      };
      s.bricks.push(brick);
    }
  }
  // Deal the wave's gifts to random surviving bricks.
  const carriers = [...s.bricks];
  while (dropsToDeal > 0 && carriers.length > 0) {
    const i = Math.floor(world.rng() * carriers.length);
    carriers[i].drop = DROP_KINDS[Math.floor(world.rng() * DROP_KINDS.length)];
    carriers.splice(i, 1);
    dropsToDeal -= 1;
  }
  s.bricksLeft = s.bricks.length;
  s.banner = `WAVE ${wave}`;
  s.bannerT = 1.6;
}

export function serveBall(world, attract) {
  const s = world.state;
  const speed = Math.min(BALL.maxSpeed, BALL.baseSpeed + (s.wave - 1) * BALL.speedPerWave);
  const ball = makeBall(s.paddle.x, PADDLE.y - BALL.radius - 1, speed, 0.5);
  ball.stuck = true;
  s.balls = [ball];
  s.serveT = attract ? 0.8 : 4;
  s.combo = 0;
  s.mult = 1;
}

function burst(s, x, y, color, count, power) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + (x % 7) * 0.13;
    const v = power * (0.35 + ((i * 37) % 10) / 14);
    s.parts.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      life: 0.55,
      maxLife: 0.55,
      size: 3 + (i % 3),
      color,
    });
  }
  if (s.parts.length > 420) s.parts.splice(0, s.parts.length - 420);
}

function addFloat(s, x, y, text, color) {
  s.floats.push({ x, y, text, color, life: 0.9 });
  if (s.floats.length > 24) s.floats.shift();
}

function applyDrop(world, kind) {
  const s = world.state;
  if (kind === 'W') s.paddle.wideT = PADDLE.wideSeconds;
  else if (kind === 'S') s.slowT = BALL.slowSeconds;
  else if (kind === 'L') s.lives = Math.min(MAX_LIVES, s.lives + 1);
  else if (kind === 'M') {
    const src = s.balls.find((b) => !b.stuck) ?? s.balls[0];
    if (src && s.balls.length < 4) {
      for (const da of [-0.5, 0.5]) {
        const sp = Math.hypot(src.vx, src.vy) || src.speed;
        const base = Math.atan2(src.vx, -src.vy);
        const ball = makeBall(src.x, src.y, src.speed, base + da);
        ball.vx = Math.sin(base + da) * sp;
        ball.vy = -Math.cos(base + da) * sp;
        s.balls.push(ball);
      }
    }
  }
}

/**
 * A simple autopilot used by the screenshot scenes and the headless harness:
 * chase the ball that lands soonest, take a falling gift when nothing is
 * about to land, and launch a stuck ball at once.
 */
export function pilotInput(state) {
  const input = { axis: 0, targetX: null, launch: false };
  const px = state.paddle.x;
  let best = null;
  for (const b of state.balls) {
    if (b.stuck) { input.launch = true; continue; }
    if (b.vy <= 0) continue;
    const t = (PADDLE.y - b.y) / b.vy;
    if (t < 0) continue;
    // Predict the landing x with wall bounces folded in.
    const span = FIELD.width - 2 * FIELD.wall - 2 * BALL.radius;
    let lx = (b.x + b.vx * t - FIELD.wall - BALL.radius) % (2 * span);
    if (lx < 0) lx += 2 * span;
    if (lx > span) lx = 2 * span - lx;
    lx += FIELD.wall + BALL.radius;
    if (best === null || t < best.t) best = { t, x: lx };
  }
  if (best !== null && best.t < 1.2) {
    // Steer the return: meet the ball off-centre so it leaves toward the
    // middle of what bricks remain, instead of drilling one column forever.
    let cx = 0;
    let n = 0;
    for (const br of state.bricks) {
      if (br.hp > 0) { cx += br.x + br.w / 2; n += 1; }
    }
    const aim = n > 0 ? cx / n : FIELD.width / 2;
    const off = Math.max(-34, Math.min(34, (aim - best.x) * 0.18));
    input.targetX = best.x - off;
  }
  else {
    const drop = state.drops[0];
    if (drop) input.targetX = drop.x;
    else if (best !== null) input.targetX = best.x;
    else {
      const any = state.balls.find((b) => !b.stuck);
      input.targetX = any ? any.x : FIELD.width / 2;
    }
  }
  if (input.targetX !== null) {
    const d = input.targetX - px;
    input.axis = Math.max(-1, Math.min(1, d / 26));
    if (Math.abs(d) < 4) input.axis = 0;
  }
  return input;
}

function stepWorld(world, dt, input) {
  const s = world.state;
  let ev = EV_NONE;
  s.time += dt;
  if (s.bannerT > 0) s.bannerT -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 26);
  if (s.paddle.wideT > 0) {
    s.paddle.wideT -= dt;
    if (s.paddle.wideT <= 0) s.paddle.w = PADDLE.baseWidth;
    else s.paddle.w = PADDLE.wideWidth;
  }
  if (s.slowT > 0) s.slowT -= dt;

  // Particles and floating score text always drift, whatever the phase.
  for (let i = s.parts.length - 1; i >= 0; i -= 1) {
    const p = s.parts[i];
    p.life -= dt;
    if (p.life <= 0) { s.parts.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 340 * dt;
  }
  for (let i = s.floats.length - 1; i >= 0; i -= 1) {
    const f = s.floats[i];
    f.life -= dt;
    f.y -= 44 * dt;
    if (f.life <= 0) s.floats.splice(i, 1);
  }
  if (s.phase === PHASE_OVER) return ev;
  if (s.phase === PHASE_TITLE) {
    // Attract mode: the autopilot plays behind the title, the floor is kind.
    ev |= movePaddle(world, dt, pilotInput(s));
    ev |= moveBalls(world, dt, true);
    return ev;
  }

  ev |= movePaddle(world, dt, input);
  if (input.launch) {
    for (const b of s.balls) {
      if (b.stuck) {
        b.stuck = false;
        ev |= EV_LAUNCH;
      }
    }
  }
  if (s.serveT > 0) {
    s.serveT -= dt;
    if (s.serveT <= 0) {
      for (const b of s.balls) if (b.stuck) { b.stuck = false; ev |= EV_LAUNCH; }
    }
  }
  ev |= moveBalls(world, dt, false);
  ev |= moveDrops(world, dt);
  return ev;
}

function movePaddle(world, dt, input) {
  const s = world.state;
  const p = s.paddle;
  let axis = input.axis ?? 0;
  if (input.targetX !== null && input.targetX !== undefined && axis === 0) {
    axis = Math.max(-1, Math.min(1, (input.targetX - p.x) / 26));
  }
  p.x += axis * PADDLE.speed * dt;
  const half = p.w / 2;
  p.x = Math.max(FIELD.wall + half, Math.min(FIELD.width - FIELD.wall - half, p.x));
  for (const b of s.balls) {
    if (b.stuck) {
      b.x = p.x;
      b.y = PADDLE.y - BALL.radius - 1;
    }
  }
  return EV_NONE;
}

function moveDrops(world, dt) {
  const s = world.state;
  let ev = EV_NONE;
  for (let i = s.drops.length - 1; i >= 0; i -= 1) {
    const d = s.drops[i];
    d.y += DROPS.fallSpeed * dt;
    const p = s.paddle;
    if (d.y + DROPS.height >= PADDLE.y && d.y <= PADDLE.y + PADDLE.height
      && Math.abs(d.x - p.x) <= p.w / 2 + DROPS.width / 2) {
      applyDrop(world, d.kind);
      addFloat(s, p.x, PADDLE.y - 26, d.kind === 'L' ? '+1 LIFE' : { W: 'WIDE!', M: 'MULTIBALL!', S: 'SLOW-MO!' }[d.kind], DROPS.colors[d.kind]);
      s.drops.splice(i, 1);
      ev |= EV_CATCH;
      continue;
    }
    if (d.y > FIELD.height + 20) s.drops.splice(i, 1);
  }
  return ev;
}

function moveBalls(world, dt, attract) {
  const s = world.state;
  let ev = EV_NONE;
  const slow = s.slowT > 0 ? BALL.slowFactor : 1;
  for (let bi = s.balls.length - 1; bi >= 0; bi -= 1) {
    const b = s.balls[bi];
    if (b.stuck) continue;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 9) b.trail.shift();
    b.x += b.vx * slow * dt;
    b.y += b.vy * slow * dt;

    // Walls.
    if (b.x < FIELD.wall + BALL.radius) { b.x = FIELD.wall + BALL.radius; b.vx = Math.abs(b.vx); ev |= EV_WALL; }
    if (b.x > FIELD.width - FIELD.wall - BALL.radius) { b.x = FIELD.width - FIELD.wall - BALL.radius; b.vx = -Math.abs(b.vx); ev |= EV_WALL; }
    if (b.y < FIELD.hud + BALL.radius) { b.y = FIELD.hud + BALL.radius; b.vy = Math.abs(b.vy); ev |= EV_WALL; }

    // Floor.
    if (b.y - BALL.radius > FIELD.height) {
      if (attract) {
        serveBall(world, true);
        return ev;
      }
      s.balls.splice(bi, 1);
      if (s.balls.length === 0) {
        s.lives -= 1;
        s.shake = 9;
        ev |= EV_LOSE;
        if (s.lives <= 0) {
          s.phase = PHASE_OVER;
          s.overScore = s.score;
          s.overWave = s.wave;
          if (s.score > s.hi) s.hi = s.score;
          ev |= EV_OVER;
        } else {
          serveBall(world, false);
        }
      }
      continue;
    }

    // Paddle.
    const p = s.paddle;
    if (b.vy > 0
      && b.y + BALL.radius >= PADDLE.y && b.y - BALL.radius <= PADDLE.y + PADDLE.height
      && Math.abs(b.x - p.x) <= p.w / 2 + BALL.radius) {
      const t = Math.max(-1, Math.min(1, (b.x - p.x) / (p.w / 2)));
      const angle = t * BALL.maxAngle;
      const sp = Math.min(BALL.maxSpeed, b.speed);
      b.vx = Math.sin(angle) * sp;
      b.vy = -Math.cos(angle) * sp;
      b.y = PADDLE.y - BALL.radius - 0.5;
      s.combo = 0;
      s.mult = 1;
      ev |= EV_PADDLE;
    }

    // Bricks: first overlapping live brick decides the bounce.
    for (const brick of s.bricks) {
      if (brick.hp <= 0) continue;
      if (b.x + BALL.radius < brick.x || b.x - BALL.radius > brick.x + brick.w
        || b.y + BALL.radius < brick.y || b.y - BALL.radius > brick.y + brick.h) continue;
      const overlapL = (b.x + BALL.radius) - brick.x;
      const overlapR = (brick.x + brick.w) - (b.x - BALL.radius);
      const overlapT = (b.y + BALL.radius) - brick.y;
      const overlapB = (brick.y + brick.h) - (b.y - BALL.radius);
      const minX = Math.min(overlapL, overlapR);
      const minY = Math.min(overlapT, overlapB);
      if (minX < minY) b.vx = overlapL < overlapR ? -Math.abs(b.vx) : Math.abs(b.vx);
      else b.vy = overlapT < overlapB ? -Math.abs(b.vy) : Math.abs(b.vy);
      // Anti-stall: a ball that ends up skimming almost horizontally can
      // bounce between bricks and walls for minutes without progress, so
      // every brick bounce guarantees a real vertical share of the speed.
      const sp2 = Math.hypot(b.vx, b.vy);
      if (sp2 > 0 && Math.abs(b.vy) < sp2 * 0.3) {
        b.vy = (b.vy < 0 ? -1 : 1) * sp2 * 0.3;
        b.vx = Math.sign(b.vx || 1) * Math.sqrt(Math.max(0, sp2 * sp2 - b.vy * b.vy));
      }
      ev |= hitBrick(world, brick, b);
      break;
    }
  }
  return ev;
}

function hitBrick(world, brick, ball) {
  const s = world.state;
  let ev = EV_BRICK;
  brick.hp -= 1;
  ball.speed = Math.min(BALL.maxSpeed, ball.speed + BALL.speedPerBrick);
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > 0) {
    ball.vx = (ball.vx / sp) * ball.speed;
    ball.vy = (ball.vy / sp) * ball.speed;
  }
  if (brick.hp > 0) {
    burst(s, ball.x, ball.y, BRICKS.colors[brick.hp], 4, 130);
    return ev;
  }
  s.bricksLeft -= 1;
  s.combo += 1;
  s.mult = Math.min(8, 1 + Math.floor(s.combo / 6));
  const gained = BRICKS.points[brick.maxHp] * s.mult;
  if (s.phase === PHASE_PLAY) {
    s.score += gained;
    addFloat(s, brick.x + brick.w / 2, brick.y + 6, `+${gained}`, BRICKS.colors[brick.maxHp]);
  }
  burst(s, brick.x + brick.w / 2, brick.y + brick.h / 2, BRICKS.colors[brick.maxHp], 14, 240);
  s.shake = Math.min(6, s.shake + 1.6);
  ev |= EV_BREAK;
  if (brick.drop !== null && s.phase === PHASE_PLAY) {
    s.drops.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h, kind: brick.drop });
  }
  if (s.bricksLeft <= 0 && s.phase === PHASE_PLAY) {
    s.score += WAVE_CLEAR_BONUS * s.wave;
    ev |= EV_WAVE;
    buildWave(world, s.wave + 1);
    serveBall(world, false);
  }
  return ev;
}
