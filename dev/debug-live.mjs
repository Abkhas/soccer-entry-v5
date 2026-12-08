// dev/debug-live.mjs — probe the live game directly: clock, phase, rate,
// camera, canvas size, and whether input events land. Run once, print, exit.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const CDP_PORT = 9335;
const GAME_PORT = 8082;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['serve.ts', '--port', String(GAME_PORT)], { cwd: root, stdio: 'ignore' });
const chrome = spawn(SHELL, [
  `--remote-debugging-port=${CDP_PORT}`, '--no-sandbox', '--disable-gpu',
  `--user-data-dir=/tmp/beach-debug-${process.pid}`,
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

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
      console.log('EXCEPTION:', JSON.stringify(m.params.exceptionDetails).slice(0, 400));
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const waitLoad = () => new Promise((r) => waiters.push(r));
  const evl = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'EVAL-ERR: ' + JSON.stringify(r.exceptionDetails).slice(0, 200);
    return r.result.value;
  };
  const l = waitLoad();
  await send('Page.navigate', { url: `http://localhost:${GAME_PORT}/` });
  await Promise.race([l, sleep(8000)]);
  await sleep(1200);
  for (let i = 0; i < 6; i++) {
    console.log(await evl(`(() => { const g = window.__game; return JSON.stringify({ url: location.search, phase: g.clock.phase, seconds: +g.clock.seconds.toFixed(2), rate: g.clock.rate, period: g.clock.period, cam: g.camera.position.toArray().map(v => +v.toFixed(1)), canvas: [g.renderer.domElement.clientWidth, g.renderer.domElement.clientHeight], win: [innerWidth, innerHeight], ball: [+g.ball.x.toFixed(1), +g.ball.y.toFixed(1), +g.ball.z.toFixed(1)], aim: g.aim, keys: [...g.input.keys], mouse: g.input.mouse }); })()`));
    await sleep(1000);
  }
  // Dispatch a key and a mouse move; see if they land.
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 0 });
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 330 });
  await sleep(1000);
  console.log('after input:', await evl(`(() => { const g = window.__game; return JSON.stringify({ keys: [...g.input.keys], mouse: g.input.mouse, aim: g.aim, ball: [+g.ball.x.toFixed(1), +g.ball.z.toFixed(1)] }); })()`));
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 0 });
} finally {
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}
