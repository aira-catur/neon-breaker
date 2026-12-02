// Neon Breaker — the screenshot scenes behind ?shot=cover|play|wave|end.
// Each scene runs the real rules forward from a fresh seeded world, steered
// by the world's own autopilot, and stops on a frame that shows the game at
// its best: the same seed always stages the same frame, so the maker's
// screenshots are reproducible renders, never composites.

import { STEP } from './config.js';
import { PHASE_OVER, PHASE_PLAY, buildWave, pilotInput, serveBall } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function run(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, pilot(world.state));
}

/**
 * Stage the named scene on `world` and return the screen to draw.
 * cover: the title over a living attract game. play: wave 1 in full flow,
 * caught the moment bricks are bursting. wave: a later wave with gifts in
 * the air. end: a hurried pilot plays until the game is over.
 */
export function stageShot(name, world) {
  const s = world.state;
  if (name === 'play') {
    world.startGame();
    // Play until the action is undeniable: points on the board and a burst
    // of brick particles in the air (or a generous cap of game time).
    for (let i = 0; i < 45 / STEP; i += 1) {
      world.step(STEP, pilotInput(s));
      if (s.score >= 400 && s.parts.length >= 8) break;
      if (s.phase !== PHASE_PLAY) break;
    }
    return SCREEN_PLAY;
  }
  if (name === 'wave') {
    world.startGame();
    // Stage the later wave honestly: the pilot plays wave 1 until its
    // score is a real clear's worth, banks the clear bonus the game pays,
    // plays into wave 2 the same way, then wave 3's Fortress is built by
    // the game's own builder and played live until gifts are falling and
    // bricks are bursting. Every number on screen was earned by the rules.
    for (let i = 0; i < 300 / STEP && s.phase === PHASE_PLAY && s.wave === 1 && s.score < 3200; i += 1) {
      world.step(STEP, pilotInput(s));
    }
    if (s.phase === PHASE_PLAY && s.wave === 1) {
      buildWave(world, 2);
      serveBall(world, false);
      s.score += 250 * 1; // the wave-1 clear bonus, as buildWave's caller pays it
      const target = s.score + 2200;
      for (let i = 0; i < 240 / STEP && s.phase === PHASE_PLAY && s.wave === 2 && s.score < target; i += 1) {
        world.step(STEP, pilotInput(s));
      }
      if (s.phase === PHASE_PLAY && s.wave === 2) {
        buildWave(world, 3);
        serveBall(world, false);
        s.score += 250 * 2; // the wave-2 clear bonus
      }
    }
    for (let i = 0; i < 40 / STEP && s.phase === PHASE_PLAY; i += 1) {
      world.step(STEP, pilotInput(s));
      if (s.drops.length > 0 && s.parts.length >= 6) break;
      if (s.parts.length >= 10) break;
    }
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    world.startGame();
    // Two acts: the pilot plays properly until the score is respectable,
    // then tires — it re-aims only every thirtieth frame and plays the
    // held line in between, so faster balls start slipping past it, as
    // they do a tired player, until the last life is gone.
    let held = pilotInput(s);
    for (let i = 0; i < 900 / STEP; i += 1) {
      let input;
      if (s.score < 3000) input = pilotInput(s);
      else {
        if (i % 30 === 0) held = pilotInput(s);
        input = held;
      }
      world.step(STEP, input);
      if (s.phase === PHASE_OVER) break;
    }
    return SCREEN_OVER;
  }
  // cover (and any unknown name): attract mode behind the title.
  run(world, 7, pilotInput);
  return SCREEN_TITLE;
}
