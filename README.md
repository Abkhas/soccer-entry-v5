# SANDHAVEN vs DUNEFORD — The Tide Cup Final

A 3D beach-soccer game for the make.fun `best-soccer-game-20261207-1600`
bounty: 5-a-side, three 12-minute periods, on the white sand of Sunspill
Beach — turquoise sea on the horizon, palms, beach huts, and a crowd on the
sand behind rope lines.

## The game

- **Sand physics** — every pass and shot pays the sand tax (SAND −30% PACE);
  the ball decelerates on sand and bounces soft and high.
- **Bicycle kick** — hold C to charge the acrobatic kick, release to launch.
  A well-timed kick (sweet spot 55–90%) scores more than a normal shot; a
  mistimed one misses wildly.
- **Three periods of 12:00** — period breaks are tactic forks: pick a shape
  (2-2 ATTACK / 1-2-1 BALANCED / 3-1 HOLD) and the five on the sand re-shape.
- **Heat stamina** — sand + sun drain stamina 1.5× faster than grass.
  Sprinting and pressing cost more; drained players slow down and misplace
  passes. Rolling subs swap a drained player for a fresh one mid-play.
- **No offside, kick-ins** — real beach rules; the game flows differently.
- **Crowd** — a noise meter driven by match events, spiking on goals, with
  a GOAL! banner, confetti and camera flashes.

## Controls

WASD move · Space pass (hold to charge) · X shoot (hold to charge) ·
C bicycle kick (hold to charge) · Shift sprint · T press · Q switch player ·
U rolling sub · P proof panel · mouse aim · Enter resumes after a break.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

## Shots

The four screenshots are deterministic staged states of one match
(04:12 P1 0–0 → 15:37 P2 1–0 → 27:44 P3 1–1 → FULL TIME 36:00 2–1),
captured with `node dev/capture.mjs [--twice]`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT license. All names, clubs and the cup are invented.
