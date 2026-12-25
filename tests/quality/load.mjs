// Load check: many visitors ask for every file of the first page at once. Run after a build: node tests/quality/load.mjs
import { spawn } from 'node:child_process';
const PORT = 4311, VISITORS = 100, server = spawn(process.execPath, ['tools/serve.mjs', PORT]), base = `http://localhost:${PORT}`;
try {
  for (let i = 0; i < 40; i++) { try { await fetch(base); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const html = await (await fetch(base)).text(), urls = ['/', '/app/', '/data/festival2023.json', '/data/clip-flow.json', ...new Set([...html.matchAll(/(?:src|href)="(\/_next\/[^"]+)"/g)].map((m) => m[1]))], times = []; let failed = 0;
  await Promise.all(Array.from({ length: VISITORS }, async () => { for (const u of urls) { const t = performance.now(); try { const r = await fetch(base + u); await r.arrayBuffer(); if (!r.ok) failed++; } catch { failed++; } times.push(performance.now() - t); } }));
  times.sort((a, b) => a - b); const p95 = times[Math.floor(times.length * 0.95)]; console.log(`${VISITORS} visitors, ${times.length} requests, ${failed} failed, 95% answered within ${p95.toFixed(0)} ms`); process.exitCode = failed || p95 > 3000 ? 1 : 0;
} finally { server.kill(); }
