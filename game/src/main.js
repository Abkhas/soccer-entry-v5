// main.js — boot, game loop, wiring only. The match itself lives in the
// modules: clock, beach, ball, players, AI, passing, shooting, bicycle kick,
// sand, heat, tactics, crowd, scoreboard, stats, audio, input, staged.
import { PITCH, MATCH, SQUADS, TEAMS } from './config.js';
import { MatchClock } from './match_clock.js';
import { buildBeach, animateCrowd } from './beach.js';
import { Ball } from './ball.js';
import { Player, makePlayerFigure } from './player.js';
import { formationSpot, pickPresser, keeperSpot, keeperSaveChance, clampToPitch } from './team_ai.js';
import { PassCharge, pickReceiver, executePass } from './passing.js';
import { ShotCharge, aimPoint, executeShot } from './shooting.js';
import { BicycleKick, bicycleAvailable, executeBicycleKick } from './bicycle_kick.js';
import { tickStamina } from './heat_stamina.js';
import { Tactics, rollingSub, applyShape } from './tactics.js';
import { Crowd } from './crowd.js';
import { Scoreboard } from './scoreboard.js';
import { Stats, renderProof } from './stats.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { applyStaged } from './staged.js';
import { mulberry32, BEACH_SEED } from './random.js';

const THREE = window.THREE;
const params = new URLSearchParams(location.search);
const shotNum = Number(params.get('shot') || 0);
const fastMode = params.get('fast') !== null;

// --- Scene ---------------------------------------------------------------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1280 / 720, 0.1, 300);
camera.position.set(0, 20, 27);
camera.lookAt(0, 0, 0);
const world = buildBeach(THREE, scene);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// --- Game state ----------------------------------------------------------
const game = {
  THREE, scene, camera, renderer, world,
  clock: new MatchClock(),
  score: { home: 0, away: 0 },
  scorers: [],
  players: [],
  ball: new Ball(THREE, scene),
  crowd: new Crowd(),
  stats: new Stats(),
  tactics: new Tactics(),
  audio: new AudioEngine(),
  input: new Input(canvas),
  carrier: null,
  controlled: null,
  presser: null,
  showProof: false,
  staged: null,
  pendingPass: null,
  pendingShot: null,
  goalTimer: 0,
  breakTimer: 0,
  lastTouch: 'home',
  passCharge: new PassCharge(),
  shotCharge: new ShotCharge(),
  bikeCharge: new BicycleKick(),
  aim: { x: 18, z: 0 },
};
game.clock.rate = fastMode ? (params.get('fast') === '1' ? 120 : Number(params.get('fast')) || 120) : 1;
window.__game = game;
window.__state = () => ({
  phase: game.clock.phase,
  score: { h: game.score.home, a: game.score.away },
  ball: { x: +game.ball.x.toFixed(2), y: +game.ball.y.toFixed(2), z: +game.ball.z.toFixed(2) },
  clock: game.clock.text,
  period: game.clock.period,
  crowd: Math.round(game.crowd.level),
  carrier: game.carrier ? game.carrier.name : null,
  controlled: game.controlled ? game.controlled.name : null,
});

// --- Players -------------------------------------------------------------
function buildSquads() {
  const mk = (def, teamKey, onCourt) => {
    const p = new Player(def, teamKey);
    p.onCourt = onCourt;
    p.figure = makePlayerFigure(THREE, teamKey, def.role === 'GK');
    p.figure.visible = onCourt;
    p.syncFigure();
    scene.add(p.figure);
    return p;
  };
  const list = [];
  for (const def of SQUADS.home) list.push(mk(def, 'home', true));
  for (const def of SQUADS.homeBench) list.push(mk(def, 'home', false));
  for (const def of SQUADS.away) list.push(mk(def, 'away', true));
  for (const def of SQUADS.awayBench) list.push(mk(def, 'away', false));
  return list;
}
game.players = buildSquads();
game.controlled = game.players.find((p) => p.name === 'MARLIN');
game.controlled.isControlled = true;
// Opening: the controlled player takes the ball at the centre spot.
game.controlled.x = 0; game.controlled.z = 0;
game.controlled.syncFigure();
game.carrier = game.controlled;
game.ball.place(game.carrier.x + 0.6, game.carrier.z);
game.ball.free = false;

// --- Pass lane (a line from passer to receiver while charging) -----------
const laneGeo = new THREE.BufferGeometry();
laneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
const lane = new THREE.Line(laneGeo, new THREE.LineBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9 }));
lane.visible = false;
lane.frustumCulled = false;
scene.add(lane);
const laneDot = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.7, 20),
  new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide }),
);
laneDot.rotation.x = -Math.PI / 2;
laneDot.visible = false;
scene.add(laneDot);
function drawLane(from, to) {
  const pos = laneGeo.attributes.position.array;
  pos[0] = from.x; pos[1] = 0.3; pos[2] = from.z;
  pos[3] = to.x; pos[4] = 0.3; pos[5] = to.z;
  laneGeo.attributes.position.needsUpdate = true;
  lane.visible = true;
  laneDot.position.set(to.x, 0.05, to.z);
  laneDot.visible = true;
}
function hideLane() { lane.visible = false; laneDot.visible = false; }

// --- HUD -----------------------------------------------------------------
const hud = new Scoreboard(document);
game.hud = hud;

// Confetti: fixed seeded pieces, toggled visible on goals / full time.
(function seedConfetti() {
  const rnd = mulberry32(BEACH_SEED + 21);
  const box = document.getElementById('confetti');
  const colors = ['#ffd23f', '#e84a3f', '#2f7fd0', '#4caf50', '#ffffff'];
  let html = '';
  for (let i = 0; i < 70; i++) {
    const left = (rnd() * 100).toFixed(1);
    const top = (rnd() * 60).toFixed(1);
    const c = colors[i % colors.length];
    const r = (rnd() * 360).toFixed(0);
    html += `<i style="left:${left}%;top:${top}%;background:${c};transform:rotate(${r}deg)"></i>`;
  }
  box.innerHTML = html;
})();

function project(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return null;
  return {
    x: ((v.x + 1) / 2) * canvas.clientWidth,
    y: ((1 - v.y) / 2) * canvas.clientHeight,
  };
}

// Mouse aim: raycast the mouse onto the sand plane.
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function updateAim() {
  const m = game.input.mouse;
  const ndc = new THREE.Vector2(
    (m.sx / canvas.clientWidth) * 2 - 1,
    -((m.sy / canvas.clientHeight) * 2 - 1),
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(groundPlane, hit)) {
    game.aim.x = hit.x;
    game.aim.z = hit.z;
  }
}

// --- Match flow ----------------------------------------------------------
function goalScored(team, scorerName) {
  game.score[team]++;
  const minute = Math.floor(game.clock.seconds / 60) + 1;
  game.scorers.push({ scorer: scorerName, team, minute });
  game.crowd.onGoal(performance.now());
  game.audio.crowdSwell();
  game.audio.whistle(false);
  game.goalTimer = 2.6;
  game.clock.phase = 'goal';
  // Ball frozen in the net.
  game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0;
  game.ball.x = team === 'home' ? PITCH.length / 2 + 0.8 : -PITCH.length / 2 - 0.8;
  game.ball.y = 0.45;
  game.ball.syncMesh();
  // Scorers celebrate, the beaten keeper stays down.
  for (const p of game.players) {
    if (p.team === team && p.onCourt) p.celebrateT = 3;
    if (p.role === 'GK' && p.team !== team) p.diveT = 3;
  }
}

function kickoff(team) {
  for (const p of game.players) {
    if (!p.onCourt) continue;
    p.x = p.homeX; p.z = p.homeZ;
    p.diveT = 0; p.celebrateT = 0; p.upsideDown = false;
    p.syncFigure();
  }
  const taker = game.players.find((p) => p.team === team && p.role === 'MF' && p.onCourt)
    || game.players.find((p) => p.team === team && p.onCourt);
  taker.x = 0; taker.z = 0;
  taker.syncFigure();
  game.ball.place(0.6, 0);
  game.ball.free = false;
  game.carrier = taker;
  game.lastTouch = team;
  game.clock.phase = 'play';
}

function restartDeadBall() {
  // Ball out over a touchline: kick-in to the team that did not touch it last.
  const team = game.lastTouch === 'home' ? 'away' : 'home';
  const bx = Math.max(-PITCH.length / 2 + 1, Math.min(PITCH.length / 2 - 1, game.ball.x));
  const bz = game.ball.z > 0 ? PITCH.width / 2 - 0.5 : -PITCH.width / 2 + 0.5;
  const taker = game.players
    .filter((p) => p.team === team && p.onCourt && p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - bx, a.z - bz) - Math.hypot(b.x - bx, b.z - bz))[0];
  taker.x = bx; taker.z = bz;
  taker.syncFigure();
  game.ball.place(bx, bz);
  game.ball.free = false;
  game.carrier = taker;
  game.lastTouch = team;
  hud.setTicker(`${team === 'home' ? 'SANDHAVEN' : 'DUNEFORD'} KICK-IN — NO OFFSIDE ON THE BEACH`);
}

function goalClearance(defendingTeam) {
  const gk = game.players.find((p) => p.team === defendingTeam && p.role === 'GK');
  game.ball.place(gk.x + (defendingTeam === 'home' ? 1 : -1), gk.z);
  game.ball.free = false;
  game.carrier = gk;
  game.lastTouch = defendingTeam;
  hud.setTicker(`${defendingTeam === 'home' ? 'SANDHAVEN' : 'DUNEFORD'} GOAL CLEARANCE`);
}

// The pinch line: what the trailing team needs, with the clock and the heat.
game.pinchLine = function () {
  const trailing = game.score.home <= game.score.away ? 'SANDHAVEN' : 'DUNEFORD';
  const need = game.score.home === game.score.away ? 'NEED 1 GOAL TO LEAD' : 'NEED 1 GOAL TO LEVEL';
  const stam = game.stats.staminaLeft(game.players, trailing === 'SANDHAVEN' ? 'home' : 'away');
  return `${trailing} ${need} — ${game.clock.timeLeftText} LEFT IN P${game.clock.period} · STAMINA ${stam} · HEAT ×1.5`;
};

// --- Shooting / passing resolution ----------------------------------------
function resolveShotLine() {
  const b = game.ball;
  // Ball crossed a goal line.
  if (Math.abs(b.x) > PITCH.length / 2) {
    const attacking = b.x > 0 ? 'home' : 'away';
    const inMouth = Math.abs(b.z) <= PITCH.goalWidth / 2 && b.y < PITCH.goalHeight;
    if (inMouth && game.pendingShot && !game.pendingShot.saved) {
      goalScored(attacking, game.pendingShot.shooter);
      game.pendingShot = null;
      return;
    }
    if (inMouth && game.pendingShot && game.pendingShot.saved) {
      // Keeper got there: parry it back out.
      const gk = game.players.find((p) => p.role === 'GK' && p.team !== attacking);
      gk.diveT = 1.2;
      b.vx = -Math.sign(b.x) * 6;
      b.vy = 3;
      b.x = Math.sign(b.x) * (PITCH.length / 2 - 0.5);
      game.crowd.onSave();
      game.crowd.banner = { text: 'SAVED!', until: performance.now() + 1800 };
      game.pendingShot = null;
      game.lastTouch = attacking;
      return;
    }
    game.pendingShot = null;
    goalClearance(attacking === 'home' ? 'away' : 'home');
    return;
  }
  if (Math.abs(b.z) > PITCH.width / 2) {
    game.pendingShot = null;
    restartDeadBall();
  }
}

function tryPickup(now) {
  const b = game.ball;
  if (!b.free) return;
  if (game.pendingShot) return; // a shot in flight is resolved at the goal
  // line (save or goal) — nobody traps a shot mid-flight, not even the keeper
  if (b.y > 1.2) return; // a high ball cannot be trapped at the feet — it
  // must be volleyed (bicycle kick) or drop first
  let best = null, bestD = Infinity;
  for (const p of game.players) {
    if (!p.onCourt) continue;
    if (now < b.graceUntil && p === b.lastKicker) continue; // the 0.6 s grace
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < MATCH.pickupRange) {
    if (game.pendingPass && game.pendingPass.team === best.team) {
      game.stats.passes[best.team].comp++;
      game.pendingPass = null;
    }
    game.carrier = best;
    game.ball.free = false;
    game.lastTouch = best.team;
    if (best.team === 'home') switchControl(best);
  }
}

function switchControl(p) {
  if (game.controlled) game.controlled.isControlled = false;
  game.controlled = p;
  p.isControlled = true;
}

// --- AI --------------------------------------------------------------------
function stepAI(dt, now) {
  const ballTeam = game.carrier ? game.carrier.team : game.lastTouch;
  const attackingHome = ballTeam === 'home';
  for (const p of game.players) {
    if (!p.onCourt) continue;
    p.moving = false;
    if (p === game.controlled) continue;
    if (p.role === 'GK') {
      const spot = keeperSpot(p, game.ball);
      p.moveToward(spot.x, spot.z, dt);
      p.moving = true;
      continue;
    }
    if (game.carrier === p) {
      // Away carrier dribbles at goal; home carrier is the human's.
      if (p.team === 'away') {
        const gx = -PITCH.length / 2;
        p.moveToward(gx + 2, p.z * 0.6, dt);
        p.moving = true;
        p.sprinting = Math.hypot(gx - p.x, p.z) > 8;
        // Shoot from range, or pass when pressed.
        const distGoal = Math.hypot(gx - p.x, p.z);
        const presserNear = game.presser && Math.hypot(game.presser.x - p.x, game.presser.z - p.z) < 2;
        if (distGoal < 11 && Math.random() < dt * 0.9) {
          awayShoot(p);
        } else if (presserNear && Math.random() < dt * 1.5) {
          awayPass(p);
        }
      }
      continue;
    }
    // Off the ball: presser chases, everyone else holds shape / runs to space.
    if (p === game.presser) {
      const c = game.carrier;
      if (c) {
        p.moveToward(c.x, c.z, dt);
        p.moving = true;
        p.sprinting = true;
        p.pressing = true;
      }
      continue;
    }
    p.pressing = false;
    p.sprinting = false;
    const spot = formationSpot(p, game.ball.x, game.ball.z, p.team === 'home' ? attackingHome : !attackingHome);
    // The nearest free teammate runs to a loose ball.
    if (game.ball.free && p.team === game.lastTouch) {
      const mates = game.players.filter((q) => q.team === p.team && q.onCourt && q.role !== 'GK' && q !== game.controlled);
      const nearest = mates.sort((a, b) => Math.hypot(a.x - game.ball.x, a.z - game.ball.z) - Math.hypot(b.x - game.ball.x, b.z - game.ball.z))[0];
      if (nearest === p) {
        p.moveToward(game.ball.x, game.ball.z, dt);
        p.moving = true;
        continue;
      }
    }
    p.moveToward(spot.x, spot.z, dt);
    p.moving = true;
  }
  // Pick the presser: nearest away defender to the home carrier (and vice versa).
  if (game.carrier) {
    const defTeam = game.carrier.team === 'home' ? 'away' : 'home';
    const defs = game.players.filter((p) => p.team === defTeam);
    const np = pickPresser(defs, game.carrier);
    if (game.presser && game.presser !== np) game.presser.pressing = false;
    game.presser = np;
    // A press that connects strips the ball: the presser within 0.9 m wins it.
    if (np && game.input.press && Math.hypot(np.x - game.carrier.x, np.z - game.carrier.z) < 0.9) {
      if (Math.random() < 0.5) {
        game.stats.presses[defTeam]++;
        const old = game.carrier;
        game.carrier = np;
        game.lastTouch = defTeam;
        game.ball.place(np.x + 0.6, np.z);
        game.ball.free = false; // place() frees the ball; the strip keeps it
        if (defTeam === 'home') switchControl(np);
        hud.setTicker(`${np.name} WINS IT WITH THE PRESS — ${old.name} PAYS FOR THE DWELL`);
      }
    }
  }
  if (game.presser && !game.input.press) game.presser.pressing = false;
}

function awayShoot(p) {
  const target = aimPoint(0, (Math.random() - 0.5) * 4, -1);
  const res = executeShot(p, target, 0.55 + Math.random() * 0.35);
  game.stats.recordShot('away', p.x, p.z, res.onTarget);
  game.crowd.onShot();
  game.audio.kick();
  const gk = game.players.find((q) => q.role === 'GK' && q.team === 'home');
  const saved = res.onTarget && keeperSaveChance(gk, game.ball.z, target.z, Math.hypot(res.vx, res.vz), 0.7);
  game.pendingShot = { saved, shooter: p.name };
  game.ball.launch(res.vx, res.vy, res.vz, p, performance.now() / 1000);
  game.carrier = null;
}

function awayPass(p) {
  const mates = game.players.filter((q) => q.team === 'away' && q.onCourt && q !== p);
  const recv = mates[Math.floor(Math.random() * mates.length)];
  if (!recv) return;
  const res = executePass(p, recv, 0.4 + Math.random() * 0.3);
  game.stats.passes.away.att++;
  game.pendingPass = { team: 'away', until: performance.now() + 2500 };
  game.ball.launch(res.vx, 0, res.vz, p, performance.now() / 1000);
  game.carrier = null;
}

// --- One frame (live) -------------------------------------------------------
let lastNow = performance.now();
function frame(now) {
  // The first rAF timestamp can predate module evaluation (the frame
  // started before the module finished loading): a negative or non-finite
  // dt would drive the clock backwards and trip the period logic, so
  // only a sane forward step counts, and a stale timestamp is skipped.
  let dt = 0;
  if (Number.isFinite(now) && now >= lastNow) {
    dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
  }
  const input = game.input;

  // Clock.
  if (game.clock.phase === 'play') {
    const ev = game.clock.tick(dt);
    if (ev === 'break') {
      document.getElementById('break-panel').classList.remove('hidden');
      document.getElementById('break-title').textContent =
        `END OF PERIOD ${game.clock.breakNumber} — TACTIC FORK`;
      game.audio.whistle(true);
      hud.setTicker(`PERIOD ${game.clock.breakNumber} OVER — PICK A SHAPE, THEN ENTER TO RESUME`);
    } else if (ev === 'fulltime') {
      game.crowd.onFullTime(now);
      game.audio.whistle(true);
      showFullTime();
    }
  } else if (game.clock.phase === 'goal') {
    game.goalTimer -= dt;
    if (game.goalTimer <= 0) kickoff(game.lastTouch === 'home' ? 'away' : 'home');
  } else if (game.clock.phase === 'break') {
    if (fastMode) {
      game.breakTimer += dt;
      if (game.breakTimer > 1) { game.breakTimer = 0; resumeBreak(); }
    } else if (input.hit('Enter')) {
      resumeBreak();
    }
  }

  const playing = game.clock.phase === 'play';
  updateAim();

  // Controlled player movement.
  const c = game.controlled;
  if (playing && c) {
    const mv = input.moveVector();
    c.sprinting = input.sprint && mv.active;
    if (mv.active) {
      c.x += mv.x * c.effectiveSpeed * dt;
      c.z += mv.z * c.effectiveSpeed * dt;
      clampToPitch(c);
      c.face(mv.x, mv.z);
      c.moving = true;
    } else {
      c.moving = false;
    }
    // Switch player.
    if (input.hit('KeyQ')) {
      const mates = game.players.filter((p) => p.team === 'home' && p.onCourt && p !== c);
      const near = mates.sort((a, b) => Math.hypot(a.x - game.ball.x, a.z - game.ball.z) - Math.hypot(b.x - game.ball.x, b.z - game.ball.z))[0];
      if (near) switchControl(near);
    }
    // Rolling sub.
    if (input.hit('KeyU')) {
      const sub = rollingSub(game.players, game.players, 'home');
      if (sub) {
        game.stats.subsUsed.home++;
        game.tactics.subsUsed.home++;
        hud.setTicker(`ROLLING SUB — ${sub.in.name} ON FOR ${sub.out.name} (ST ${Math.round(sub.out.stamina)}), NO STOPPAGE`);
      }
    }
    // Proof panel.
    if (input.hit('KeyP')) {
      game.showProof = !game.showProof;
      document.getElementById('proof').classList.toggle('hidden', !game.showProof);
      if (game.showProof) renderProof(document, game);
    }
    // Pass charge.
    if (game.carrier === c) {
      if (input.down('Space') && !game.passCharge.charging && !game.shotCharge.charging && !game.bikeCharge.charging) {
        game.passCharge.start();
      }
      if (game.passCharge.charging) {
        game.passCharge.tick(dt);
        const aimX = game.aim.x - c.x, aimZ = game.aim.z - c.z;
        const recv = pickReceiver(c, game.players.filter((p) => p.team === 'home'), aimX, aimZ);
        game.passCharge.target = recv;
        if (recv) drawLane(c, recv);
        if (!input.down('Space')) {
          const res = executePass(c, recv || c, game.passCharge.power);
          game.stats.passes.home.att++;
          game.pendingPass = { team: 'home', until: now + 2500 };
          game.ball.launch(res.vx, 0, res.vz, c, now / 1000);
          game.carrier = null;
          game.audio.kick();
          hideLane();
          game.passCharge.cancel();
        }
      }
      // Shot charge.
      if (input.down('KeyX') && !game.shotCharge.charging && !game.passCharge.charging && !game.bikeCharge.charging) {
        game.shotCharge.start();
      }
      if (game.shotCharge.charging) {
        game.shotCharge.tick(dt);
        if (!input.down('KeyX')) {
          const target = aimPoint(game.aim.x, game.aim.z, 1);
          const res = executeShot(c, target, game.shotCharge.power);
          game.stats.recordShot('home', c.x, c.z, res.onTarget);
          game.crowd.onShot();
          game.audio.kick();
          const gk = game.players.find((q) => q.role === 'GK' && q.team === 'away');
          const saved = res.onTarget && keeperSaveChance(gk, game.ball.z, target.z, Math.hypot(res.vx, res.vz), game.shotCharge.power);
          game.pendingShot = { saved, shooter: c.name };
          game.ball.launch(res.vx, res.vy, res.vz, c, now / 1000);
          game.carrier = null;
          game.shotCharge.cancel();
        }
      }
    } else {
      game.passCharge.cancel(); game.shotCharge.cancel(); hideLane();
    }
    // Bicycle kick: the acrobatic shot works on a loose ball too — it is a
    // moment near the goal, not only a move for the carrier.
    if (input.down('KeyC') && !game.bikeCharge.charging && !game.passCharge.charging && !game.shotCharge.charging) {
      if (bicycleAvailable(c, game.ball, PITCH.length / 2)) game.bikeCharge.start();
    }
    if (game.bikeCharge.charging) {
      game.bikeCharge.tick(dt);
      if (!input.down('KeyC')) {
        const target = aimPoint(game.aim.x, game.aim.z, 1);
        const res = executeBicycleKick(c, target, game.bikeCharge.charge);
        game.stats.recordShot('home', c.x, c.z, res.onTarget);
        game.stats.bicycleKicks.home++;
        game.crowd.onBicycleKick(now);
        game.audio.kick();
        const gk = game.players.find((q) => q.role === 'GK' && q.team === 'away');
        const saved = res.onTarget && keeperSaveChance(gk, game.ball.z, target.z, Math.hypot(res.vx, res.vz), 0.8);
        game.pendingShot = { saved, shooter: c.name };
        game.ball.launch(res.vx, res.vy, res.vz, c, now / 1000);
        game.carrier = null;
        game.bikeCharge.cancel();
      }
    }
  }

  // Ball: carried or free.
  if (game.carrier) {
    const k = game.carrier;
    game.ball.x = k.x + Math.sin(k.figure ? k.figure.rotation.y : 0) * 0.55;
    game.ball.z = k.z + Math.cos(k.figure ? k.figure.rotation.y : 0) * 0.55;
    game.ball.y = 0.45;
    game.ball.syncMesh();
    game.stats.possession[k.team] += dt;
  } else {
    game.ball.step(dt);
    // A shot that dies in the sand before the goal line is a loose ball
    // again — clear the in-flight flag so it can be picked up.
    if (game.pendingShot && Math.hypot(game.ball.vx, game.ball.vz) < 0.5 && game.ball.y <= 0.45) {
      game.pendingShot = null;
    }
    tryPickup(now / 1000);
    if (game.ball.free) resolveShotLine();
  }

  // AI + stamina + crowd.
  if (playing) stepAI(dt, now);
  for (const p of game.players) {
    if (p.onCourt) {
      tickStamina(p, dt);
      if (p.diveT > 0) p.diveT = Math.max(0, p.diveT - dt);
      if (p.celebrateT > 0) p.celebrateT = Math.max(0, p.celebrateT - dt);
      p.syncFigure();
    }
  }
  game.crowd.tick(dt, now);
  animateCrowd(world, THREE, now / 1000, game.crowd.excitement);

  // HUD.
  hud.renderMatch(game);
  hud.renderStamina(game.players);
  hud.renderCrowd(game.crowd.level);
  const chargeKind = game.passCharge.charging ? 'pass' : game.shotCharge.charging ? 'shot' : game.bikeCharge.charging ? 'bicycle' : null;
  const chargePower = game.passCharge.charging ? game.passCharge.power : game.shotCharge.charging ? game.shotCharge.power : game.bikeCharge.charging ? game.bikeCharge.charge : 0;
  hud.renderCharge(chargeKind, chargePower);
  hud.renderBanner(game.crowd.banner);
  hud.renderConfetti(game.crowd.confetti);
  const callouts = [];
  if (game.presser && game.presser.pressing) {
    callouts.push({ x: game.presser.x, y: 2.2, z: game.presser.z, text: 'PRESSING', kind: 'hot' });
  }
  if (game.ball.free && game.ball.y > 1.2) {
    callouts.push({ x: game.ball.x, y: game.ball.y + 0.9, z: game.ball.z, text: `H ${game.ball.y.toFixed(1)}m`, kind: 'info' });
  }
  hud.renderCallouts(callouts, project);
  if (game.showProof) renderProof(document, game);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resumeBreak() {
  document.getElementById('break-panel').classList.add('hidden');
  game.clock.resumeAfterBreak();
  game.breakTimer = 0;
  hud.setTicker(`PERIOD ${game.clock.period} — SHAPE ${game.tactics.shape} · HEAT ×1.5 · SAND −30% PACE`);
}

function showFullTime() {
  document.getElementById('fulltime').classList.remove('hidden');
  const sc = document.getElementById('ft-score');
  sc.textContent = `${game.score.home}–${game.score.away}`;
  const list = document.getElementById('ft-scorers');
  list.innerHTML = game.scorers.map((g) => `<div>${g.scorer} ${g.minute}′ · ${g.team === 'home' ? 'SANDHAVEN' : 'DUNEFORD'}</div>`).join('');
  document.getElementById('ft-winner').textContent =
    game.score.home > game.score.away ? 'SANDHAVEN WIN THE TIDE CUP' :
    game.score.away > game.score.home ? 'DUNEFORD WIN THE TIDE CUP' : 'LEVEL AT FULL TIME';
}

// Break-panel shape buttons.
document.querySelectorAll('.shape-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.shape;
    game.tactics.chooseShape(id);
    applyShape(game.players, id, 'home');
    document.querySelectorAll('.shape-btn').forEach((b) => b.classList.toggle('chosen', b === btn));
    hud.setTicker(`SHAPE ${id} — THE FIVE RE-SHAPE FOR PERIOD ${game.clock.period + 1}`);
  });
});

// --- Staged mode: one frozen frame per screenshot -------------------------
if (shotNum >= 1 && shotNum <= 4) {
  const s = applyStaged(game, shotNum);
  hud.renderMatch(game);
  hud.renderStamina(game.players);
  hud.renderCrowd(game.crowd.level);
  hud.setTicker(s.ticker);
  if (s.charge) hud.renderCharge(s.charge.kind, s.charge.power);
  if (s.passLane) drawLane({ x: s.passLane.from[0], z: s.passLane.from[1] }, { x: s.passLane.to[0], z: s.passLane.to[1] });
  hud.renderCallouts(s.callouts, project);
  if (s.proof) {
    document.getElementById('proof').classList.remove('hidden');
    renderProof(document, game);
  }
  if (s.fulltime) {
    showFullTime();
    hud.renderConfetti(true);
  }
  renderer.render(scene, camera);
  window.__shot = `shot-${shotNum} ok`;
} else {
  hud.setTicker('TIDE CUP FINAL · SUNSPILL BEACH · HEAT ×1.5 · SAND −30% PACE');
  requestAnimationFrame(frame);
}
