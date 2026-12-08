// serve.ts — a tiny static server for game/ (Node 22, stdlib only).
// Serves the beach game locally for playtesting and screenshots:
//   node serve.ts [--port 8080]
// then open http://localhost:8080 (or ?shot=1..4 for the staged frames).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('game', import.meta.url));
const port = Number(process.argv.find((a) => a === '--port') ? process.argv[process.argv.indexOf('--port') + 1] : 8080);

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = normalize(join(root, decodeURIComponent(url.pathname)));
  if (!path.startsWith(root)) { res.writeHead(403); res.end('forbidden'); return; }
  if (path.endsWith('/') || !existsSync(path)) path = join(path, 'index.html');
  if (!existsSync(path) || !statSync(path).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' });
  createReadStream(path).pipe(res);
});

server.listen(port, () => console.log(`serve.ts: http://localhost:${port}/`));
