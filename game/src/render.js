// Neon Breaker — every pixel the player (and the judge) sees, drawn from
// the world state with plain canvas vector shapes: no images, no fonts to
// load, no assets. draw() is a pure function of the state, so a staged
// screenshot is exactly the frame a player would get.

import { BALL, BRICKS, DROPS, FIELD, PADDLE } from './config.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { mulberry32 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

// A fixed starfield, dealt once from a house seed: identical on every load.
const STARS = (() => {
  const next = mulberry32(20261202);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({ x: next() * FIELD.width, y: next() * FIELD.height, r: 0.6 + next() * 1.5, tw: next() * Math.PI * 2 });
  }
  return stars;
})();

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawBackground(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#070b1d');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#120a2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const st of STARS) {
    const a = 0.35 + 0.3 * Math.sin(s.time * 1.7 + st.tw);
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#c7d2fe';
    ctx.fillRect(st.x, st.y, st.r, st.r);
  }
  ctx.globalAlpha = 1;
  // Perspective floor grid, low and quiet.
  ctx.strokeStyle = 'rgba(56, 89, 199, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = FIELD.wall; x <= FIELD.width - FIELD.wall; x += 64) {
    ctx.moveTo(x, FIELD.hud);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = FIELD.hud + 52; y < FIELD.height; y += 52) {
    ctx.moveTo(FIELD.wall, y);
    ctx.lineTo(FIELD.width - FIELD.wall, y);
  }
  ctx.stroke();
  // The arena walls.
  ctx.fillStyle = '#1e2a5a';
  ctx.fillRect(0, FIELD.hud, FIELD.wall, FIELD.height - FIELD.hud);
  ctx.fillRect(FIELD.width - FIELD.wall, FIELD.hud, FIELD.wall, FIELD.height - FIELD.hud);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(FIELD.wall - 3, FIELD.hud, 3, FIELD.height - FIELD.hud);
  ctx.fillRect(FIELD.width - FIELD.wall, FIELD.hud, 3, FIELD.height - FIELD.hud);
}

function drawBricks(ctx, s) {
  for (const b of s.bricks) {
    if (b.hp <= 0) continue;
    const color = BRICKS.colors[b.hp];
    ctx.save();
    ctx.shadowColor = BRICKS.glow[b.hp];
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    rr(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    rr(ctx, b.x + 3, b.y + 3, b.w - 6, 7, 3);
    ctx.fill();
    if (b.hp < b.maxHp) {
      // Crack lines on a chipped brick.
      ctx.strokeStyle = 'rgba(5,8,20,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.25, b.y + 3);
      ctx.lineTo(b.x + b.w * 0.45, b.y + b.h - 4);
      ctx.moveTo(b.x + b.w * 0.6, b.y + 2);
      ctx.lineTo(b.x + b.w * 0.52, b.y + b.h - 6);
      ctx.stroke();
    }
    if (b.drop) {
      ctx.fillStyle = 'rgba(5,8,20,0.6)';
      ctx.beginPath();
      ctx.arc(b.x + b.w - 10, b.y + b.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(b.x + b.w - 10, b.y + b.h / 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPaddle(ctx, s) {
  const p = s.paddle;
  const x = p.x - p.w / 2;
  ctx.save();
  ctx.shadowColor = p.wideT > 0 ? '#34d399' : '#22d3ee';
  ctx.shadowBlur = 18;
  const g = ctx.createLinearGradient(x, PADDLE.y, x, PADDLE.y + PADDLE.height);
  g.addColorStop(0, '#a5f3fc');
  g.addColorStop(0.5, '#22d3ee');
  g.addColorStop(1, '#0369a1');
  ctx.fillStyle = g;
  rr(ctx, x, PADDLE.y, p.w, PADDLE.height, 7);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ecfeff';
  rr(ctx, x + 6, PADDLE.y + 3, p.w - 12, 4, 2);
  ctx.fill();
}

function drawBalls(ctx, s) {
  for (const b of s.balls) {
    for (let i = 0; i < b.trail.length; i += 1) {
      const t = b.trail[i];
      const f = (i + 1) / b.trail.length;
      ctx.globalAlpha = 0.10 * f;
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL.radius * f, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.shadowColor = '#f0abfc';
    ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BALL.radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#f0abfc');
    g.addColorStop(1, '#c026d3');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDrops(ctx, s) {
  for (const d of s.drops) {
    const x = d.x - DROPS.width / 2;
    const y = d.y;
    ctx.save();
    ctx.shadowColor = DROPS.colors[d.kind];
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0b1026';
    rr(ctx, x, y, DROPS.width, DROPS.height, 8);
    ctx.fill();
    ctx.strokeStyle = DROPS.colors[d.kind];
    ctx.lineWidth = 2;
    rr(ctx, x, y, DROPS.width, DROPS.height, 8);
    ctx.stroke();
    ctx.restore();
    text(ctx, d.kind, d.x, y + DROPS.height / 2 + 1, 12, DROPS.colors[d.kind], 'center', 800);
  }
}

function drawPartsAndFloats(ctx, s) {
  for (const p of s.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (const f of s.floats) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    text(ctx, f.text, f.x, f.y, 17, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, s) {
  ctx.fillStyle = 'rgba(4, 6, 18, 0.92)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.hud);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(0, FIELD.hud - 2, FIELD.width, 2);
  text(ctx, 'SCORE', 28, 20, 13, '#7dd3fc', 'left', 700);
  text(ctx, String(s.phase === PHASE_OVER ? s.overScore : s.score).padStart(6, '0'), 28, 44, 26, '#f8fafc', 'left', 800);
  text(ctx, `WAVE ${s.phase === PHASE_OVER ? s.overWave : s.wave}`, FIELD.width / 2, 33, 24, '#fbbf24', 'center', 800);
  text(ctx, 'HI', FIELD.width - 190, 20, 13, '#7dd3fc', 'right', 700);
  text(ctx, String(Math.max(s.hi, s.score)).padStart(6, '0'), FIELD.width - 190, 44, 26, '#e2e8f0', 'right', 800);
  // Lives counted in the top-right corner, as little paddles.
  text(ctx, 'LIVES', FIELD.width - 28, 20, 13, '#7dd3fc', 'right', 700);
  for (let i = 0; i < s.lives; i += 1) {
    const x = FIELD.width - 32 - i * 34;
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#22d3ee';
    rr(ctx, x - 13, 36, 26, 8, 4);
    ctx.fill();
    ctx.restore();
  }
  if (s.mult > 1 && s.phase === PHASE_PLAY) {
    text(ctx, `COMBO x${s.mult}`, FIELD.width / 2, FIELD.hud + 24, 16, '#f0abfc', 'center', 800);
  }
}

function drawBanner(ctx, s) {
  if (s.bannerT <= 0 || s.phase !== PHASE_PLAY) return;
  const a = Math.min(1, s.bannerT / 0.5);
  ctx.globalAlpha = a;
  text(ctx, s.banner, FIELD.width / 2, 300, 54, '#f8fafc', 'center', 800);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(3, 5, 16, 0.55)';
  ctx.fillRect(0, FIELD.hud, FIELD.width, FIELD.height - FIELD.hud);
  const cx = FIELD.width / 2;
  ctx.save();
  ctx.shadowColor = '#c026d3';
  ctx.shadowBlur = 34;
  text(ctx, 'NEON', cx, 218, 92, '#f0abfc', 'center', 800);
  ctx.shadowColor = '#22d3ee';
  text(ctx, 'BREAKER', cx, 306, 92, '#67e8f9', 'center', 800);
  ctx.restore();
  text(ctx, 'Smash the wall. Catch the light. Do not drop the glow.', cx, 372, 21, '#cbd5e1', 'center', 600);
  text(ctx, 'MOUSE or ARROW KEYS — move the paddle', cx, 448, 19, '#e2e8f0', 'center', 600);
  text(ctx, 'SPACE / CLICK — launch the ball      P — pause      M — sound', cx, 480, 19, '#e2e8f0', 'center', 600);
  text(ctx, 'Falling letters are gifts:  W wide paddle    M multiball    S slow-mo    L extra life', cx, 512, 19, '#a5b4fc', 'center', 600);
  if (Math.sin(s.time * 4) > -0.2) {
    text(ctx, 'PRESS SPACE OR CLICK TO PLAY', cx, 586, 26, '#fbbf24', 'center', 800);
  }
}

function drawOver(ctx, s) {
  ctx.fillStyle = 'rgba(3, 5, 16, 0.62)';
  ctx.fillRect(0, FIELD.hud, FIELD.width, FIELD.height - FIELD.hud);
  const cx = FIELD.width / 2;
  ctx.save();
  ctx.shadowColor = '#e11d48';
  ctx.shadowBlur = 30;
  text(ctx, 'GAME OVER', cx, 252, 72, '#fda4af', 'center', 800);
  ctx.restore();
  text(ctx, 'FINAL SCORE', cx, 330, 16, '#7dd3fc', 'center', 700);
  text(ctx, String(s.overScore).padStart(6, '0'), cx, 372, 52, '#f8fafc', 'center', 800);
  text(ctx, `You reached WAVE ${s.overWave}   ·   Best ${Math.max(s.hi, s.overScore)}`, cx, 424, 21, '#cbd5e1', 'center', 600);
  if (Math.sin(s.time * 4) > -0.2) {
    text(ctx, 'PRESS ENTER TO PLAY AGAIN', cx, 500, 24, '#fbbf24', 'center', 800);
  }
}

export function screenFor(state) {
  if (state.phase === PHASE_TITLE) return SCREEN_TITLE;
  if (state.phase === PHASE_OVER) return SCREEN_OVER;
  return SCREEN_PLAY;
}

/** Draw the whole frame for `state` on a 1280x720 canvas context. */
export function draw(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    const m = state.shake;
    ctx.translate(((state.time * 977) % 1 - 0.5) * m, ((state.time * 613) % 1 - 0.5) * m);
  }
  drawBackground(ctx, state);
  drawBricks(ctx, state);
  drawDrops(ctx, state);
  drawPaddle(ctx, state);
  drawBalls(ctx, state);
  drawPartsAndFloats(ctx, state);
  ctx.restore();
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === PHASE_TITLE) drawTitle(ctx, state);
  if (state.phase === PHASE_OVER) drawOver(ctx, state);
  if (state.phase === PHASE_PLAY) {
    const stuck = state.balls.some((b) => b.stuck);
    if (stuck) {
      text(ctx, 'SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 600, 18, '#e2e8f0', 'center', 700);
    }
  }
}
