// SPDX-License-Identifier: MIT
// Neon Breaker: the hand-in program for the make.fun best-arcade-game
// bounty (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a
// desktop browser and play — no build step, no network). This program
// copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json there with the vendored make.fun
// library, byte for byte what the scorer computes from the same files.
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: only text_max_bytes shapes the
// dossier bytes; the rest refuse an entry the scorer itself would refuse
// (more than 4 screenshots or one over 256 KiB, more than 993 entries or
// 48 MiB under game/, a game/ path over 1,000 UTF-8 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: Neon Breaker handed in — game/, screenshots/ and dossier.json are in the output directory.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local run is
  // where a refusal is read: name it plainly and fail the run.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
