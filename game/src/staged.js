// staged.js — the four screenshots, as fixed, reproducible match states.
// One match, one story: 04:12 P1 0-0 -> 15:37 P2 1-0 -> 27:44 P3 1-1 ->
// FULL TIME 36:00 2-1. Every number on a shot matches its own HUD, and the
// numbers agree across shots. No animation runs in staged mode, so a
// re-capture renders byte-identical pixels.
import { STORY } from './config.js';

// Player spots per shot: [name, x, z, pose] — pose: '' | 'bike' | 'dive' | 'cheer'
const SHOT1_SPOTS = [
  ['COVE', -16.4, 0, ''], ['REEF', -8, -5, ''], ['MARLIN', -2, 5, ''],
  ['SHELL', 6, -3, ''], ['TIDE', 7.5, 1, 'bike'],
  ['CLIFF', 15.8, 0.3, 'dive'], ['MOOR', 10, 6, ''], ['FERN', 8, -4, ''],
  ['STONE', 2, 3, ''], ['HEATH', -2, -6, ''],
];
const SHOT2_SPOTS = [
  ['COVE', -16.4, 0, ''], ['REEF', 2, -2, ''], ['MARLIN', -6, 4, ''],
  ['SHELL', 8, -5, ''], ['TIDE', 10, 5, ''],
  ['CLIFF', 16.4, 0, ''], ['MOOR', 6, 6, ''], ['FERN', 0.8, -1.2, ''],
  ['STONE', -2, 2, ''], ['HEATH', -4, -6, ''],
];
const SHOT3_SPOTS = [
  ['COVE', -16.4, 0, ''], ['REEF', -6, -4, ''], ['MARLIN', -1, 3, ''],
  ['SHELL', 4, -5, ''], ['TIDE', 7, 4, ''],
  ['CLIFF', 16.4, 0, ''], ['MOOR', 9, -5, ''], ['FERN', 3, -2, ''],
  ['STONE', -3, 5, ''], ['HEATH', -7, -3, ''],
];
const SHOT4_SPOTS = [
  ['COVE', -14, 2, 'cheer'], ['REEF', 9, -3, 'cheer'], ['MARLIN', 11, 4, 'cheer'],
  ['SHELL', 13, -4, 'cheer'], ['TIDE', 15, 1, 'cheer'],
  ['CLIFF', 16.6, 1.2, 'dive'], ['MOOR', 12, -6, ''], ['FERN', 6, 5, ''],
  ['STONE', 2, -4, ''], ['HEATH', -2, 6, ''],
];

// Shot-map dots for the proof panel: 7 home + 5 away, matching shots 7-5.
// On-target dots are marked; positions are pitch coordinates.
const SHOT_MAP = [
  { team: 'home', x: 12, z: -1, onTarget: true },
  { team: 'home', x: 14, z: 2, onTarget: true },
  { team: 'home', x: 9, z: -3, onTarget: true },
  { team: 'home', x: 15, z: -2, onTarget: false },
  { team: 'home', x: 6, z: 4, onTarget: true },
  { team: 'home', x: 11, z: 3, onTarget: false },
  { team: 'home', x: 13, z: 0, onTarget: false },
  { team: 'away', x: -12, z: 1, onTarget: true },
  { team: 'away', x: -14, z: -2, onTarget: true },
  { team: 'away', x: -9, z: 3, onTarget: true },
  { team: 'away', x: -15, z: 2, onTarget: false },
  { team: 'away', x: -6, z: -4, onTarget: false },
];

function placePlayers(game, spots, staminaOverrides) {
  for (const [name, x, z, pose] of spots) {
    const p = game.players.find((q) => q.name === name);
    if (!p) continue;
    p.x = x; p.z = z;
    p.homeX = x; p.homeZ = z;
    p.upsideDown = pose === 'bike';
    p.diveT = pose === 'dive' ? 1 : 0;
    p.celebrateT = pose === 'cheer' ? 1 : 0;
    if (staminaOverrides && staminaOverrides[name] !== undefined) p.stamina = staminaOverrides[name];
    p.syncFigure();
  }
}

function setStats(game, patch) {
  Object.assign(game.stats.possession, patch.possession || {});
  Object.assign(game.stats.passes.home, patch.passesH || {});
  Object.assign(game.stats.passes.away, patch.passesA || {});
  Object.assign(game.stats.shots, patch.shots || {});
  Object.assign(game.stats.shotsOnTarget, patch.sot || {});
  Object.assign(game.stats.bicycleKicks, patch.bike || {});
  Object.assign(game.stats.subsUsed, patch.subs || {});
  if (patch.shotMap) game.stats.shotMap = patch.shotMap;
}

export const STAGED = {
  1: {
    clock: 252, score: [0, 0], scorers: [],
    camera: { pos: [0, 17, 25], look: [0, 0, -2] },
    ball: { x: 8.2, y: 2.85, z: 1.2, trail: true },
    crowd: 62, banner: null, charge: null,
    ticker: 'TIDE CUP FINAL · 04:12 · SANDHAVEN PRESS HIGH — TIDE GOES ACROBATIC',
    callouts: [
      { x: 8.2, y: 4.3, z: 1.2, text: 'BICYCLE KICK!', kind: 'hot' },
      { x: 8.2, y: 1.4, z: 1.2, text: 'H 2.4m', kind: 'info' },
    ],
    passLane: null, proof: false, fulltime: false,
    apply(game) {
      placePlayers(game, SHOT1_SPOTS);
      game.controlled = game.players.find((p) => p.name === 'TIDE');
      game.carrier = null;
    },
  },
  2: {
    clock: 937, score: [1, 0], scorers: [STORY.goals[0]],
    camera: { pos: [0, 13, 20], look: [0, 0, -1] },
    ball: { x: 2.6, y: 0.45, z: -2, trail: false },
    crowd: 55, banner: null, charge: { kind: 'pass', power: 0.62 },
    ticker: '15:37 · SHELL 15′ · FERN PRESSES REEF — PASS LANE OPEN TO MARLIN · SAND −30% PACE',
    callouts: [
      { x: 0.8, y: 2.4, z: -1.2, text: 'PRESSING', kind: 'hot' },
      { x: -3, y: 2.4, z: 0.8, text: 'SAND −30% PACE', kind: 'info' },
    ],
    // Pass lane from REEF (carrier) to MARLIN (receiver).
    passLane: { from: [2, -2], to: [-6, 4] },
    proof: false, fulltime: false,
    apply(game) {
      placePlayers(game, SHOT2_SPOTS, { REEF: 58, MARLIN: 91 });
      game.controlled = game.players.find((p) => p.name === 'REEF');
      game.carrier = game.controlled;
      game.presser = game.players.find((p) => p.name === 'FERN');
      game.presser.pressing = true;
      setStats(game, {
        possession: { home: 312, away: 260 },
        passesH: { att: 24, comp: 20 }, passesA: { att: 22, comp: 16 },
        shots: { home: 3, away: 2 }, sot: { home: 2, away: 1 },
        bike: { home: 1, away: 0 }, subs: { home: 0, away: 0 },
      });
    },
  },
  3: {
    clock: 1664, score: [1, 1], scorers: [STORY.goals[0], STORY.goals[1]],
    camera: { pos: [0, 17, 25], look: [0, 0, -2] },
    ball: { x: 0, y: 0.45, z: 0, trail: false },
    crowd: 58, banner: null, charge: null,
    ticker: '27:44 · SHELL 15′ · MOOR 26′ · PERIOD 3 — SANDHAVEN CHASE THE WINNER',
    callouts: [],
    passLane: null, proof: true, fulltime: false,
    apply(game) {
      // Stamina left averages 58 home / 63 away — the numbers the proof
      // panel and the pinch line both print (58 + 63 are the team means).
      placePlayers(game, SHOT3_SPOTS, {
        COVE: 70, REEF: 45, MARLIN: 62, SHELL: 55, TIDE: 58,
        CLIFF: 72, MOOR: 60, FERN: 58, STONE: 65, HEATH: 60,
      });
      game.tactics.chooseShape('2-2');
      setStats(game, {
        possession: { home: 540, away: 460 },
        passesH: { att: 46, comp: 37 }, passesA: { att: 52, comp: 38 },
        shots: { home: 7, away: 5 }, sot: { home: 4, away: 3 },
        bike: { home: 2, away: 1 }, subs: { home: 1, away: 0 },
        shotMap: SHOT_MAP,
      });
    },
  },
  4: {
    clock: 2160, score: [2, 1], scorers: STORY.goals,
    camera: { pos: [2, 13, 20], look: [6, 0, 0] },
    ball: { x: 18.4, y: 0.45, z: 1.2, trail: false },
    crowd: 95, banner: null, charge: null,
    ticker: 'FULL TIME · SANDHAVEN 2–1 DUNEFORD · TIDE 34′ WINS THE TIDE CUP',
    callouts: [
      { x: 14, y: 2.6, z: 1, text: 'CHAMPIONS!', kind: 'hot' },
    ],
    passLane: null, proof: false, fulltime: true,
    apply(game) {
      placePlayers(game, SHOT4_SPOTS);
      game.controlled = game.players.find((p) => p.name === 'TIDE');
      game.clock.phase = 'fulltime';
      game.crowd.onFullTime(performance.now());
      setStats(game, {
        possession: { home: 660, away: 540 },
        passesH: { att: 58, comp: 46 }, passesA: { att: 61, comp: 44 },
        shots: { home: 9, away: 6 }, sot: { home: 5, away: 3 },
        bike: { home: 3, away: 1 }, subs: { home: 1, away: 1 },
      });
    },
  },
};

export function applyStaged(game, n) {
  const s = STAGED[n];
  if (!s) return null;
  game.clock.seconds = s.clock;
  game.clock.phase = s.fulltime ? 'fulltime' : 'play';
  game.score.home = s.score[0];
  game.score.away = s.score[1];
  game.scorers = [...s.scorers];
  game.crowd.level = s.crowd;
  game.crowd.banner = s.banner;
  game.ball.place(s.ball.x, s.ball.z, s.ball.y);
  if (s.ball.trail) {
    // A short trail behind the rising ball, so the kick travels.
    game.ball.trailPoints = [
      [5.5, 1.2, 1.6], [6.2, 1.8, 1.5], [6.9, 2.3, 1.4],
      [7.6, 2.6, 1.3], [8.2, 2.85, 1.2],
    ];
    game.ball.syncMesh();
  }
  game.camera.position.set(...s.camera.pos);
  game.camera.lookAt(...s.camera.look);
  game.staged = s;
  s.apply(game);
  // The controlled-player marker must follow the staged controlled player.
  for (const p of game.players) p.isControlled = false;
  if (game.controlled) game.controlled.isControlled = true;
  return s;
}
