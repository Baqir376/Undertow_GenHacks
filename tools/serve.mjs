// Serves the built site: npm run build, then npm run preview [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../out/', import.meta.url)), port = Number(process.argv[2] ?? 8000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
createServer(async (q, s) => {
  try {
    const path = normalize(join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
    if (!path.startsWith(root)) throw 0;
    const file = path.endsWith(sep) || !extname(path) ? join(path, 'index.html') : path;
    const body = await readFile(file), type = TYPES[extname(file)] ?? 'application/octet-stream', r = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
    if (r && +r[1] < body.length) { // Safari only plays video from servers that can send part of a file
      const from = +r[1], to = Math.min(body.length - 1, r[2] ? +r[2] : Infinity);
      return s.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1));
    }
    s.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes' }).end(body);
  } catch { s.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Undertow: http://localhost:${port}`));
