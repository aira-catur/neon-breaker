// Neon Breaker — the browser shell: canvas, fixed-step loop, input and
// sound around the pure world simulation. With ?shot=<scene>&seed=<n> in
// the URL it stages one deterministic frame instead (that is how the
// screenshots in /screenshots were taken); otherwise it just plays.

import { FIELD, STEP } from './config.js';
import { createWorld, PHASE_OVER, PHASE_PLAY } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { initAudio, playEvents, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '7') >>> 0;
const world = createWorld(seed);

// Remember the best score between visits; the world keeps its own copy.
try {
  world.state.hi = Number(localStorage.getItem('neon-breaker-hi') ?? 0) || 0;
} catch { /* private mode: the hi-score just lasts the session */ }

const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  draw(ctx, world.state);
  if (status) status.textContent = `Neon Breaker screenshot scene: ${shot}`;
} else {
  play();
}

function play() {
  const input = createInput();
  input.attach(canvas);
  let paused = false;
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (input.take('muteQueued')) {
      initAudio();
      const m = toggleMute();
      if (status) status.textContent = m ? 'Sound off' : 'Sound on';
    }
    if (input.take('pauseQueued') && world.state.phase === PHASE_PLAY) {
      paused = !paused;
      if (status) status.textContent = paused ? 'Paused' : 'Playing';
    }
    const start = input.take('startQueued');
    const launch = input.take('launchQueued');
    if (start) initAudio();
    if (paused) {
      draw(ctx, world.state);
      ctx.fillStyle = 'rgba(3,5,16,0.55)';
      ctx.fillRect(0, FIELD.hud, FIELD.width, FIELD.height - FIELD.hud);
      ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('PAUSED', FIELD.width / 2, 360);
      return;
    }
    acc += dt;
    let ev = 0;
    while (acc >= STEP) {
      acc -= STEP;
      const s = world.state;
      if (start && s.phase !== PHASE_PLAY) {
        world.startGame();
      }
      const axis = input.axis();
      const move = {
        axis,
        targetX: axis === 0 ? input.pointerX : null,
        launch,
      };
      ev |= world.step(STEP, move);
      if (launch && s.phase === PHASE_PLAY) move.launch = false;
    }
    if (ev !== 0) playEvents(ev, world.state.combo);
    if (world.state.phase === PHASE_OVER) {
      try {
        const best = Math.max(world.state.hi, world.state.overScore);
        localStorage.setItem('neon-breaker-hi', String(best));
        world.state.hi = best;
      } catch { /* as above */ }
    }
    draw(ctx, world.state);
  }
  requestAnimationFrame(frame);
}
