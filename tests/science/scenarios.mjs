// End-to-end check: simulated crowd -> rendered pixels -> optical flow -> alarm.
// Run: node tests/science/scenarios.mjs            (all cases in parallel worker threads)
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CrowdSim, AREA, rng } from '../../lib/engine/sim.js';
import { FlowMeter } from '../../lib/engine/flow.js';
import { Detector } from '../../lib/engine/detector.js';

const FPS = 5, SEC = 150, W = 240, H = 150;
const CASES = [
  // name, density, mode, expected final level(s)
  ['loose crowd, 2 per m2', 2, 'none', ['calm']],
  ['busy crowd, 3 per m2', 3, 'none', ['calm']],
  ['packed, 5 per m2', 5, 'none', ['alarm']],
  ['very packed, 6.5 per m2', 6.5, 'none', ['alarm']],
  ['jumping to music, 3', 3, 'jump', ['calm']],
  ['swaying to a song, 3', 3, 'sway', ['calm']],
  ['walking through, 3', 3, 'walk', ['calm']],
  ['camera wobbling, 3', 3, 'camera', ['camera']],
  ['jumping AND packed, 6', 6, 'jump', ['alarm']],
  ['swaying AND packed, 6', 6, 'sway', ['alarm']],
];

export function render(sim, noise) {
  const g = new Float32Array(W * H).fill(38), s = W / AREA.w, R = 0.17 * s;
  sim.each((mx, my, p) => {
    const x = mx * s, y = my * s, v = 70 + 180 * p.shade;
    for (let j = Math.max(0, Math.floor(y - R - 1)); j <= Math.min(H - 1, y + R + 1); j++)
      for (let i = Math.max(0, Math.floor(x - R - 1)); i <= Math.min(W - 1, x + R + 1); i++) {
        const a = Math.min(1, Math.max(0, R + 0.5 - Math.hypot(i - x, j - y)));
        if (a) g[j * W + i] += a * (v - g[j * W + i]);
      }
  });
  for (let i = 0; i < g.length; i++) g[i] += 3 * noise();
  return g;
}

if (!isMainThread) {
  const { c, seed } = workerData, [, density, mode] = CASES[c];
  const sim = new CrowdSim(seed, density), flow = new FlowMeter(W, H, { fps: FPS }), det = new Detector({ fps: FPS }), n = rng(seed + 9999).g;
  sim.mode = mode;
  let first = null, ever = new Set(), last;
  for (let i = 0; i < 60 * FPS; i++) sim.step(1 / FPS); // let the crowd settle
  for (let i = 0; i < SEC * FPS; i++) {
    sim.step(1 / FPS);
    const v = flow.push(render(sim, n)); if (!v) continue;
    last = det.push(v); ever.add(last.level);
    if (last.level === 'alarm') first ??= i / FPS;
  }
  parentPort.postMessage({ c, level: last.level, ratio: last.ratio, hump: last.hump, period: last.period, uniform: last.uniform, alarmed: ever.has('alarm'), first });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const SEEDS = Number(process.argv[2] ?? 6), base = Number(process.argv[3] ?? 500), jobs = [], res = CASES.map(() => []);
  CASES.forEach((_, c) => { for (let s = 0; s < SEEDS; s++) jobs.push({ c, seed: base + s }); });
  const t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(10, Math.max(1, availableParallelism() - 4)) }, async () => {
    while (jobs.length) {
      const job = jobs.shift();
      await new Promise((ok, bad) => { const w = new Worker(new URL(import.meta.url), { workerData: job }); w.once('message', (m) => res[m.c].push(m)); w.once('error', bad); w.once('exit', ok); });
    }
  }));
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(2);
  let bad = 0;
  CASES.forEach(([name, , , want], c) => {
    const r = res[c], ok = r.filter((m) => want.includes(m.level) && (want.includes('alarm') || !m.alarmed)).length;
    bad += r.length - ok;
    console.log(`${ok === r.length ? 'ok  ' : 'FAIL'} ${name.padEnd(26)} ${ok}/${r.length}  want ${want}  got ${r.map((m) => m.level[0]).join('')}  ever-alarmed ${r.filter((m) => m.alarmed).length}  ratio ${med(r.map((m) => m.ratio))} hump ${med(r.map((m) => m.hump))} period ${med(r.map((m) => m.period))} uniform ${med(r.map((m) => m.uniform))}`);
  });
  console.log(`${bad} failures, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(bad ? 1 : 0);
}
