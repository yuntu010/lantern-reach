# Lantern Reach

A complete, original 2D space exploration game. Pilot the survey ship
**Lantern Reach** across a nine-world star map, scan glowing survey sites,
log what you find, and bring all nine Lantern Relics home before Day 60.

## How to play

Serve `game/` with any static server and open `game/index.html` in a
desktop browser. The game plays offline — no network requests, no files
outside `game/`, no libraries. Sound is synthesized in code (WebAudio).

## Controls

- **W / ↑** — thrust (burns fuel, watch the drift)
- **A D / ← →** — steer
- **S / ↓** — brake
- **Click** — mark a scan target on the map
- **E** — scan a survey site in range (costs fuel and part of a day)
- **F** — dock at a Haven (refuel, buy upgrades)
- **P** — pause · **M** — mute · **Enter** — launch / restart

## The goal

- Each planet has 2–4 survey sites. Scanning one reveals a discovery —
  a Lantern Relic, a crystal seam, a signal anomaly or a derelict hull —
  and banks survey data and crystals in the discovery log.
- **Win:** find all 9 Lantern Relics (one hidden on each world) before
  Day 60.
- **Lose:** run out of fuel while adrift, or reach Day 60 with the
  Atlas unfinished.
- Three Haven stations refuel you and sell three upgrades: a long-range
  tank, a deep scanner and an ion engine (bought with crystals).

## Screenshots

`shots.json` lists the four staged scenes; each is a real render of the
game played forward by its autopilot from a fresh world
(`?shot=start|play|survey|end&seed=7`):

1. `1-title.jpg` — title screen over Lantern Home
2. `2-flight.jpg` — mid-flight, steering for a planet
3. `3-survey.jpg` — surveying a site, log filling up
4. `4-atlas.jpg` — Atlas complete, victory screen

## Files

- `game/src/config.js` — tuning, names, colours
- `game/src/world.js` — map, ship state, scanning, log, win/lose rules
- `game/src/physics.js` — thrust, drag, drift, planet bounce
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — starfield, planets, ship, screens
- `game/src/hud.js` — resources, missions, log, minimap, Haven shop
- `game/src/audio.js` — synthesized WebAudio bleeps
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and the game loop

## Handing in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuntu010/lantern-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yuntu010/lantern-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
