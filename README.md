# Neon Breaker

[![Competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/aira-catur/neon-breaker/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/aira-catur/neon-breaker/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Entry for the [Best Arcade Game](https://make.fun/bounty/best-arcade-game-20261201-2000) competition on make.fun: an original neon brick-breaker that runs in a desktop browser from plain static files — no build step, no network requests, no libraries, no image or audio assets (every sprite is drawn with canvas vector shapes and every sound is synthesized live with WebAudio).

## The game

One screen, the full arcade contract: the score at the top, lives counted as little paddles in the top-right corner, the wave number front and centre, and a game over that shows the final score.

- **Smash the wall** — bounce the glowing ball off your paddle and through twelve columns of neon bricks. Bricks take one to three hits (watch for the cracks), and every sixth brick in a row without touching the paddle raises the combo multiplier, up to x8.
- **Catch the light** — some bricks carry falling gift letters: **W** stretches the paddle, **M** splits the ball into three, **S** slows time, **L** is a rare extra life.
- **Wave after wave** — four hand-drawn wall shapes (the Diamond, the Rain, the Fortress, the Pyramid) cycle with tougher bricks and a faster ball each lap. Clearing a wall pays a wave bonus.
- **Feel** — brick bursts, score pop-ups, screen shake, a ball trail, an attract mode playing behind the title, and a synthesized soundtrack of blips, pitch-ladder breaks and jingles. P pauses, M mutes.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit http://localhost:8080). Move with the mouse or the arrow keys, launch with Space or a click, and do not let the ball pass you: three lives, then the final score.

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied from the competition kit unchanged.
- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (`world.js` is the whole deterministic simulation, `render.js` draws it, `shots.js` stages the screenshots).
- `screenshots/` — four real renders of the game itself (the title over its attract game, wave 1 in full flow, a later wave with gifts falling, the game-over screen), staged deterministically through the game's own `?shot=` scenes listed in `shots.json`.
- `serve.ts` — a tiny static server for local play-testing; not part of the hand-in.

## License

MIT — see `LICENSE`.
