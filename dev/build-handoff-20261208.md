# Soccer v5 build handoff — SANDHAVEN vs DUNEFORD, The Tide Cup Final

**BUILD COMPLETE, VERIFIED, PUSHED, BUNDLED — NOT submitted, NOT gated.**
Gate vs live v4 (bar ≥0.65) and submit are the parent's job. Do NOT submit from PC.

## Repo

- https://github.com/Abkhas/soccer-entry-v5 — public
- Local clone: `~/workspace/soccer-entry-v5`
- Bounty: `best-soccer-game-20261207-1600` ($100 FREE, top 50 paid). Deadline Tue 8 Dec 2026 23:00 WIB; r3 cutoff Tue 17:00 WIB; final Tue 23:00 WIB.
- Live entry to beat: v4 "KILNWORKS vs NORTHLIGHT" (submission 01a253c3, r2 rank 241/12,105, 70.4410%).

## Commit

- Head (main + master, identical, verified via GitHub API): `20b1e03f85f2f11636704f8bd3c1ca5d2e1b65d6`
- 41 files, 1,686,476 B. `main.ts` AND `.makefun/freshness.json` IN the pushed commit (verified, paths only).
- Anchor: `1a275da6cc3e6a6509db4d1c3d727ea4c984cbc6`, drand round 34634267, wallet `BJ7NWfrJ19RVtsJ89GScVVX4vGr9EvJb2QwFUSPDwTit` (must be an entry wallet at submit time).
- Handoff committed separately after verification (docs-only; does not change the dossier — dev/ is not part of the entry output). Submit `--commit 20b1e03f85f2f11636704f8bd3c1ca5d2e1b65d6`.

## Kit check (fresh kit 157, rounds call prints NO level warning)

**5 passed, 1 failed, 17 skipped, 3 checked at submission.**
Passed: `competition_open`, `snapshot` (41 files, 1,686,476 B), `license_osi` (MIT), `entrypoint` (main.ts, node22), `repo_created_after_open` (beacon root 1a275da6, drand 34634267).
Failed (expected before bundling): `transcripts_present` only.

## Run-gate (exactly as the grader does, as user `nobody`)

- `run-gate.py` ×2: **PASS**, dossier 846,145 B, sha256 `ceafb0f24fda17fdf7ac5ee01969b0d530757a95df948ef823b0cb40d1c3c86e` (same both runs).
- 2 manual `nobody` runs from clean `git archive HEAD` checkouts: dossiers **byte-identical**, same sha256.
- Dossier 846,145 B < 1,572,864 B cap. Game tree: 22 files, 713,675 B.

## Playtest (live, CDP headless shell) — 22/22 PASS, 0 page errors

Goal path: full-power shot from close **scores** (1–0, phase `goal`). Bicycle kick sweet spot registers a shot + elevation (ball y 2.23); mistimed kick misses. Sprint drains stamina 100 → 87 under HEAT ×1.5. Press (T) wins the ball. Period 1 ends at 12:00 (phase `break`, fork panel shows, resumes to period 2). Full time at 36:00 with overlay. Rolling sub swaps a drained player. P opens/closes the proof panel. WASD carries the ball; charged pass and charged shot register.

## Screenshots (1280×720 JPEG q88, all ≤256 KiB, byte-deterministic — identical hashes across two captures)

- `01-cover.jpg` 131,302 B, sha256 `0ee0764396b7…` — 04:12 P1 0–0, bicycle kick + H 2.4m, keeper diving.
- `02-press.jpg` 145,129 B, sha256 `d9e28dbb0a1b…` — 15:37 P2 1–0, PRESSING, pass lane, PASS POWER 62%, ST 58/91, SAND −30% PACE.
- `03-proof.jpg` 124,191 B, sha256 `acc69bf1916f…` — 27:44 P3 1–1, proof panel (poss 54/46, passes 37/46 · 80% vs 38/52 · 73%, shots 7–5, SOT 4–3, stamina 58–63, bicycle kicks 2–1, subs 1–0, shape 2-2 ATTACK, pinch "SANDHAVEN NEED 1 GOAL TO LEAD — 08:16 LEFT IN P3 · STAMINA 58 · HEAT ×1.5").
- `04-fulltime.jpg` 151,057 B, sha256 `63bbd55e47b7…` — 36:00 FULL TIME **2–1** in 120px bold gold digits, scorers SHELL 15′ / MOOR 26′ / TIDE 34′, confetti, crowd 95.
- Eye-check: 3 rounds + contact-sheet (768px) + 320×180 thumbnail — pass. Contact sheets in `dev/`.

## Concept (one match, shot story)

04:12 P1 0–0 → 15:37 P2 1–0 → 27:44 P3 1–1 → 36:00 2–1. 3D beach soccer, 5-a-side, 3×12:00 periods, sand physics (SAND −30% PACE, soft bounce), bicycle kick (hold C, sweet spot 0.55–0.90), heat stamina (×1.5 drain), no offside + kick-ins, rolling subs, period-break tactic fork (2-2 ATTACK / 1-2-1 BALANCED / 3-1 HOLD), crowd meter. Controls: WASD move, Space pass (hold to charge), X shoot (hold to charge), Shift sprint, Q switch, T press, U rolling sub, P proof, C bicycle kick, mouse aim.

## Bugs found + fixed in-session

- **Keeper intercepted shots mid-flight** (tryPickup had no speed/shot check): a full-power shot at the far corner passed within 1.1 m of the keeper, who trapped it. Fix: `tryPickup` returns early while `game.pendingShot` is set (shots resolve only at the goal line: save or goal); a shot that dies in the sand clears the flag once it stops, so it becomes a loose ball again.
- **Clock froze on the break panel at load** (MatchClock.tick rewrite): the first rAF timestamp can predate module evaluation, giving a negative dt; seconds went negative, `periodOf` returned 0 ≠ 1, and the period-change branch snapped the clock to 12:00 / phase `break` permanently. Fix: `frame()` only accepts a sane forward dt (finite, ≥ lastNow), and `tick()` ignores non-finite/non-positive dt and only treats a FORWARD crossing (`period === prevPeriod + 1`) as a break. Verified by unit test (bad dt → null, seconds 0, phase play) and a live probe (clock advances, mouse lands, ball moves).
- **fastMode only recognised `?fast=1`**: `?fast=300` silently ran at rate 1. Fix: `fastMode = params.get('fast') !== null`, rate = 300 for `?fast=300`.
- **Press-strip freed the ball**: `ball.place()` sets `free = true` after the strip set `carrier`. Fix: set `free = false` after `place()` in the strip branch.
- **Playtest harness**: the headless shell renders ~2–4 fps, so waits were lengthened (post-shot 3 s, sprint hold 12 s, break/fulltime polls to 60 s, `?fast=300` for the full-time path); the press test now glues the whole home outfield around the carrier (the presser is the nearest defender, not the controlled player); chrome now launches with a fresh `--user-data-dir` per run (a reused profile restores the last tab).
- **Shot elevation model**: target-height arrival (driven up close, rising from distance) — the old fixed-vy model cleared the bar from close range. Bicycle kick vy lowered to `4.2 + charge*1.8` (peak ~2.2 m).
- Bicycle-kick charge block moved out of the carrier branch (works on a loose high ball); `tryPickup` requires ball.y ≤ 1.2; `pickReceiver` falls back to the nearest teammate; 0.6 s free-ball grace after every release, skipping the last kicker.

## Bundle — COMPLETE (coordinator, 8 Dec ~13:06 WIB)

- `dev/transcripts-soccer.tar.gz`, **776,843 B**, sha256 `fb07cfad6f86e85f4e9eac6377ef70c69a9ba33f493f38e8bbe61970538e0011`.
- Usage file: `dev/muse-usage.jsonl` — 1 row (builder session a5662a15, ipnext/avocado-5.17-v2, input 18,560,984, output 160,780) — same 1-row pattern as v3/v4, which passed.
- Bundle auto-discovered 4 sessions (builder a5662a15, 120 turns, 484 lines + coordinator 343ca0e6 + 2 parent sessions); usage rows cover only the builder — warning only, same pattern as v4.
- **Kit check with transcripts (fresh kit 157, commit 20b1e03f): 15 passed, 0 failed, 8 skipped, 3 checked at submission.** `thinking_reproduces` **86.1%** (2197/2551 authored, 0 pasted, entrypoint main.ts 25 authored lines); `thinking_revised` passes (game/src/main.js from 9 messages); `thinking_turns` 161. `thinking_fresh` is a SKIP/note only (0% — the builder session never shows the init anchor line before its first counted write, because the coordinator ran init before spawning the builder; the entry is NOT rejected and its reward, if it places, is paid as any other — same note as v4).
- NOTE: the first bundle dry-run exec session was interrupted by a runtime restart (no output, no file written); re-ran cleanly — dry-run exit 0, real bundle exit 0.
- Submit `--commit 20b1e03f85f2f11636704f8bd3c1ca5d2e1b65d6` (game commit; head b496acd7 is the docs-only handoff commit on top). Anchor wallet `BJ7NWfrJ19RVtsJ89GScVVX4vGr9EvJb2QwFUSPDwTit` must be an entry wallet at submit time. Do NOT submit from the PC.

## BUNDLE PENDING — resume steps for the coordinator (DONE, see above)

- Builder session/agent: `a5662a15-32f5-4de9-98da-ba255c4222bb`, model **ipnext/avocado-5.17-v2** (verified live from `agent.agents`; the runtime label "Muse Spark 1.3" is wrong — DB record supersedes it).
- Usage rows write only when this turn ends. Do NOT fake a bundle.
- Steps:
  1. `muse.db` — `SELECT u.agent_id, u.message_id, u.created_at, u.input_tokens, u.output_tokens, a.model FROM agent.agent_message_token_usage u JOIN agent.agents a ON a.agent_id = u.agent_id WHERE u.agent_id IN ('a5662a15-32f5-4de9-98da-ba255c4222bb') ORDER BY u.created_at DESC LIMIT 500` — write the rows to `dev/muse-usage.jsonl` (one JSON object per line).
  2. Bundle with fresh kit 157: `node ~/workspace/soccer-kit-fresh/kit-157-fresh/best-soccer-game-20261207-1600-kit/cli/makefun.mjs bundle --repo ~/workspace/soccer-entry-v5 --out ~/workspace/soccer-entry-v5/dev/transcripts-soccer.tar.gz --muse-usage ~/workspace/soccer-entry-v5/dev/muse-usage.jsonl --prompt-file ~/workspace/soccer-entry-v5/dev/prompt-file.txt --prompt-origin scheduled --prompt-via "soccer-rolling-loop (2h cron)" --model ipnext/avocado-5.17-v2 --provider meta --effort default --mcp none` (dry-run first if wanted: add `--dry-run`. No MCP server was used in this session, no system-prompt file exists separate from the session). Re-check kit level first; if the live level moved past 157, re-download fresh before bundling.
  3. Re-run the kit check with `--transcripts dev/transcripts-soccer.tar.gz` — expect `transcripts_present` to pass.
  4. Gate vs v4, then submit `--commit 20b1e03f85f2f11636704f8bd3c1ca5d2e1b65d6` (from the coordinator's machine, NOT the PC). Anchor wallet `BJ7NWfrJ19RVtsJ89GScVVX4vGr9EvJb2QwFUSPDwTit` must be an entry wallet at submit time.
