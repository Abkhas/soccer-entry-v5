// dev/playtest.mjs — live playtest via Chrome DevTools Protocol (headless shell).
// Drives the real game with keyboard events and Runtime.evaluate probes.
// Checks: load with 0 page errors, movement carries the ball, charged pass,
// charged shot, a goal path, rolling sub, proof panel, bicycle kick (sweet
// and mistimed), sprint stamina drain under heat, the press winning the ball,
// period break + full time on ?fast=300.
// Usage: node dev/playtest.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const CDP_PORT = 9334;
const GAME_PORT = 8081;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS ${name} ${detail}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

async function getPageTarget() {
  for (let i = 0; i < 30; i++) {
    try {
      const list = await (await fetch(`http://localhost:${CDP_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no CDP page target after 15s');
}

const server = spawn('node', ['serve.ts', '--port', String(GAME_PORT)], { cwd: root, stdio: 'ignore' });
// Fresh profile per run: a reused headless-shell profile restores the last
// session's tab (?fast=300), which poisons the live load with a 300x clock.
const profileDir = `/tmp/beach-playtest-${process.pid}`;
const chrome = spawn(SHELL, [
  `--remote-debugging-port=${CDP_PORT}`, '--no-sandbox', '--disable-gpu',
  `--user-data-dir=${profileDir}`,
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

let errors = [];
try {
  await sleep(1500);
  const target = await getPageTarget();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const waiters = [];
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
    } else if (m.method === 'Page.loadEventFired') {
      waiters.splice(0).forEach((f) => f());
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' + JSON.stringify(m.params.args).slice(0, 300));
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const waitLoad = () => new Promise((r) => waiters.push(r));
  const evl = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };
  const key = async (type, code, keyName) => send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: 0 });
  const keyDown = (code, k) => key('keyDown', code, k);
  const keyUp = (code, k) => key('keyUp', code, k);
  const tap = async (code, k, holdMs = 80) => { await keyDown(code, k); await sleep(holdMs); await keyUp(code, k); };
  const nav = async (url) => {
    const l = waitLoad();
    await send('Page.navigate', { url });
    await Promise.race([l, sleep(8000)]);
    await sleep(1200);
  };
  const waitPhase = async (phase, timeoutMs = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if ((await evl('window.__state().phase')) === phase) return true;
      await sleep(400);
    }
    return false;
  };

  // 1. Load the live game.
  await nav(`http://localhost:${GAME_PORT}/`);
  check('load: live URL (no stale fast param)', (await evl('location.search')) === '', await evl('location.search'));
  check('load: game boots', await evl('!!window.__game'), '');
  check('load: phase is play', (await evl('window.__state().phase')) === 'play');
  check('load: controlled player has the ball', (await evl('window.__state().carrier')) === (await evl('window.__state().controlled')));
  check('load: 0 page errors so far', errors.length === 0, errors.join(' | '));

  // 2. Movement carries the ball: hold D (right) for 1.2 s.
  const x0 = await evl('window.__state().ball.x');
  await keyDown('KeyD', 'd');
  await sleep(1200);
  await keyUp('KeyD', 'd');
  const x1 = await evl('window.__state().ball.x');
  check('move: WASD carries the ball', x1 > x0 + 1, `ball x ${x0.toFixed(1)} -> ${x1.toFixed(1)}`);

  // 3. Charged pass: hold Space 0.6 s, release; a pass must be attempted.
  const att0 = await evl('window.__game.stats.passes.home.att');
  await keyDown('Space', ' ');
  await sleep(600);
  await keyUp('Space', ' ');
  await sleep(800);
  const att1 = await evl('window.__game.stats.passes.home.att');
  check('pass: charged pass attempted', att1 > att0, `passes ${att0} -> ${att1}`);

  // 4. Charged shot: put the ball at the controlled player's feet, then
  // charge on the run (hold D + X) so a pressing defender cannot strip it.
  await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 12; c.z = 2; g.ball.x = 12.6; g.ball.z = 2; g.ball.vx = 0; g.ball.vz = 0; g.ball.free = false; g.carrier = c; return true; })()`);
  const sh0 = await evl('window.__game.stats.shots.home');
  await keyDown('KeyD', 'd');
  await keyDown('KeyX', 'x');
  await sleep(800);
  await keyUp('KeyX', 'x');
  await keyUp('KeyD', 'd');
  await sleep(1200);
  const sh1 = await evl('window.__game.stats.shots.home');
  check('shoot: charged shot registers', sh1 > sh0, `shots ${sh0} -> ${sh1}`);

  // 5. Goal path: close chance, defenders cleared, aim far corner (mouse
  // high-left of centre = far corner), full-power shot. Up to 5 attempts.
  let scored = false, saved = false;
  for (let a = 0; a < 5 && !scored; a++) {
    await waitPhase('play', 20000);
    const s0 = await evl('window.__state().score');
    await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 14; c.z = 2; g.ball.x = 14.6; g.ball.z = 2; g.ball.vx = 0; g.ball.vz = 0; g.ball.free = false; g.carrier = c; for (const p of g.players) { if (p.team === 'away' && p.role !== 'GK' && p.onCourt) { p.x = -8 + Math.random() * 4; p.z = -6 + Math.random() * 12; } } return true; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 330 });
    await sleep(200);
    const aim = await evl('window.__game.aim');
    await keyDown('KeyX', 'x');
    await sleep(700);
    await keyUp('KeyX', 'x');
    await sleep(3000); // slow headless rendering: the ball needs ~2 s to arrive
    const s1 = await evl('window.__state().score');
    if (s1.h > s0.h) scored = true;
    const b = await evl('window.__game.crowd.banner ? window.__game.crowd.banner.text : ""');
    if (b === 'SAVED!') saved = true;
    console.log(`  goal attempt ${a + 1}: aim z=${aim.z.toFixed(1)}, banner=${b || 'none'}, score ${s0.h}-${s0.a} -> ${s1.h}-${s1.a}, phase=${await evl('window.__state().phase')}`);
    await sleep(600);
  }
  check('goal: a full-power shot from close scores', scored, scored ? 'scored' : (saved ? 'saved (keeper works, no goal in 5)' : 'no goal in 5 attempts'));

  // 6. Rolling sub: drain a player, press U.
  await waitPhase('play', 20000);
  const sub0 = await evl('window.__game.stats.subsUsed.home');
  await evl(`(() => { const g = window.__game; const p = g.players.find(q => q.team === 'home' && q.onCourt && q.role !== 'GK'); p.stamina = 20; return true; })()`);
  await tap('KeyU', 'u');
  await sleep(400);
  const sub1 = await evl('window.__game.stats.subsUsed.home');
  check('subs: rolling sub swaps a drained player', sub1 > sub0, `subs used ${sub0} -> ${sub1}`);

  // 7. Proof panel toggles.
  await waitPhase('play', 20000);
  let proofOpen = false;
  for (let i = 0; i < 2 && !proofOpen; i++) {
    await tap('KeyP', 'p');
    await sleep(500);
    proofOpen = await evl('window.__game.showProof') === true;
  }
  check('proof: P opens the proof panel', proofOpen, `phase=${await evl('window.__state().phase')}`);
  await tap('KeyP', 'p');
  await sleep(500);
  check('proof: P closes the proof panel', await evl('window.__game.showProof') === false);

  // 8. Bicycle kick, sweet: loose high ball near goal, hold C 0.5 s.
  await waitPhase('play', 20000);
  const bk0 = await evl('window.__game.stats.bicycleKicks.home');
  const shB0 = await evl('window.__game.stats.shots.home');
  await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 13; c.z = 2; g.carrier = null; g.ball.place(14, 2, 2.0); return true; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 330 });
  await keyDown('KeyC', 'c');
  await sleep(500);
  await keyUp('KeyC', 'c');
  await sleep(400);
  const bk1 = await evl('window.__game.stats.bicycleKicks.home');
  const shB1 = await evl('window.__game.stats.shots.home');
  const ballY = await evl('window.__state().ball.y');
  check('bicycle: sweet kick registers a shot + elevation', bk1 > bk0 && shB1 > shB0 && ballY > 1.2, `kicks ${bk0}->${bk1}, shots ${shB0}->${shB1}, ball y=${ballY}`);

  // 9. Bicycle kick, mistimed: hold C 0.15 s — the kick must miss, no goal.
  await waitPhase('play', 20000);
  const sM0 = await evl('window.__state().score');
  await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 13; c.z = 2; g.carrier = null; g.ball.place(14, 2, 2.0); return true; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 330 });
  await keyDown('KeyC', 'c');
  await sleep(150);
  await keyUp('KeyC', 'c');
  await sleep(2000);
  const sM1 = await evl('window.__state().score');
  check('bicycle: mistimed kick misses (no goal)', sM1.h === sM0.h, `score ${sM0.h}-${sM0.a} -> ${sM1.h}-${sM1.a}`);

  // 10. Sprint stamina drain under heat: hold Shift+D for 12 s (the
  // headless shell renders ~2-4 fps, so 12 real seconds is ~1.2-2.4 game
  // seconds of drain).
  await waitPhase('play', 20000);
  const st0 = await evl('window.__game.controlled.stamina');
  await keyDown('ShiftLeft', 'Shift');
  await keyDown('KeyD', 'd');
  await sleep(12000);
  await keyUp('KeyD', 'd');
  await keyUp('ShiftLeft', 'Shift');
  const st1 = await evl('window.__game.controlled.stamina');
  check('stamina: sprinting drains stamina (heat x1.5)', st1 < st0 - 8, `stamina ${st0.toFixed(0)} -> ${st1.toFixed(0)}`);

  // 11. The press wins the ball: give an AWAY player the ball, glue the
  // whole home outfield around him (the presser is the nearest defender),
  // hold T until the strip lands (or 15 s).
  await waitPhase('play', 20000);
  await keyDown('KeyT', 't');
  let won = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    await evl(`(() => { const g = window.__game; if (g.clock.phase !== 'play') return true; let away = g.players.find(p => p.team === 'away' && p.onCourt && p.role !== 'GK'); if (!away) return true; away.x = 0; away.z = 0; g.ball.x = 0.6; g.ball.z = 0; g.ball.vx = 0; g.ball.vz = 0; g.ball.free = false; g.carrier = away; g.lastTouch = 'away'; const spots = [[-0.5, 0], [-0.5, 0.8], [-0.5, -0.8], [0.5, 0.5], [0.5, -0.5]]; g.players.filter(p => p.team === 'home' && p.onCourt && p.role !== 'GK').forEach((p, i) => { const s = spots[i % spots.length]; p.x = s[0]; p.z = s[1]; }); return true; })()`);
    await sleep(200);
    if ((await evl('window.__game.carrier ? window.__game.carrier.team : null')) === 'home') { won = true; break; }
  }
  await keyUp('KeyT', 't');
  check('press: holding T near the carrier wins the ball', won, won ? 'won it' : 'no strip in 15 s');

  // 12. Period break + full time on ?fast=300 (the shell renders ~4 fps, so
  // a 300x clock still needs ~12 s per period).
  await nav(`http://localhost:${GAME_PORT}/?fast=300`);
  let ph = '';
  for (let i = 0; i < 60 && ph !== 'break'; i++) { await sleep(500); ph = await evl('window.__state().phase'); }
  check('break: period 1 ends at 12:00', ph === 'break', `phase=${ph}, clock=${await evl('window.__state().clock')}`);
  if (ph === 'break') {
    const panelVisible = await evl(`!document.getElementById('break-panel').classList.contains('hidden')`);
    check('break: tactic fork panel shows', panelVisible === true);
    await tap('Enter', 'Enter');
    // In fast mode the fork auto-resumes (Enter is ignored there), so poll
    // for the resume instead of a fixed sleep.
    let ph2 = '';
    for (let i = 0; i < 30 && ph2 !== 'play'; i++) { await sleep(500); ph2 = await evl('window.__state().phase'); }
    check('break: fork choice resumes period 2', ph2 === 'play', `phase=${ph2}`);
  }
  ph = '';
  for (let i = 0; i < 120 && ph !== 'fulltime'; i++) { await sleep(500); ph = await evl('window.__state().phase'); }
  check('fulltime: reached at 36:00', ph === 'fulltime', `phase=${ph}, clock=${await evl('window.__state().clock')}`);
  const ftVisible = await evl(`!document.getElementById('fulltime').classList.contains('hidden')`);
  check('fulltime: overlay shows', ftVisible === true);
  const finalScore = await evl('window.__state().score');
  console.log(`final score on fast run: SAN ${finalScore.h} - DUN ${finalScore.a}`);

  check('errors: 0 page errors across the whole run', errors.length === 0, errors.join(' | '));
  console.log(`\nPLAYTEST ${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
} finally {
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}
