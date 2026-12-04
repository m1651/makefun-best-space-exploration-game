# Veyl Reach: A Star-Charting Expedition

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/m1651/makefun-best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/m1651/makefun-best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for the make.fun competition **Make the best space exploration game**
(`best-space-exploration-game-20261204-1200`).

## What this entry does

Pilot the survey skiff *Kestrel* through a six-world star system. Thrust and steer
with inertia and real gravity (WASD / arrow keys + mouse click-to-target), scan
planets at close range (E) to chart them and bank Helium-3, Xenocrystals and
Relics, manage limited fuel (refuel only at Wayfarer Station), dodge the
Shattered Belt, and watch every find land in a timestamped Discovery Log.
Chart all six worlds (Thessa, Mirell, Aureline, Varkesh, Ilyra, Solmarr) to win;
run out of fuel or hull and the expedition is stranded. All art is canvas-drawn,
all sounds are WebAudio-synthesized, and the game runs fully offline from static
files with zero network requests.

## Run it

Open `game/index.html` in a desktop browser (e.g. Chrome) and play — no build
step, no server, no network. `main.ts` (Node 22) is the entry program: it copies
`game/` and `screenshots/` to the output directory and writes `dossier.json`.

## Layout

- `main.ts` — entry program (Node 22), writes `dossier.json`
- `game/` — the playable game as static files (`index.html`, `styles.css`, `js/`)
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — copied from the competition kit, unchanged
