// Measures the real clip with the site's own flow code, for the "How it decides" animation.
// node tools/clip_flow.mjs <raw gray frames 480x270 at 5 fps> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { FlowMeter } from '../lib/engine/flow.js';
const W = 480, H = 270, b = readFileSync(process.argv[2]), n = b.length / (W * H), m = new FlowMeter(W, H, { gx: 8, gy: 5, fps: 5 }), V = [];
for (let i = 0; i < n; i++) { const v = m.push(Float32Array.from(b.subarray(i * W * H, (i + 1) * W * H))); if (v) V.push(v); }
const S = V.map((_, i) => { const s = V.slice(Math.max(0, i - 2), i + 3); return Array.from(V[0], (_, j) => +(s.reduce((a, v) => a + v[j], 0) / s.length).toFixed(2)); });
writeFileSync(process.argv[3], JSON.stringify({ note: 'Drift of 8x5 blocks, px/s at 480 px wide, 1 s average, 5 samples/s. Footage: Gu et al., CC BY 4.0', gx: 8, gy: 5, fps: 5, v: S }));
const x = S.map((v) => v.reduce((a, c, j) => a + (j % 2 ? 0 : c), 0) / 40); console.log('samples', S.length, 'mean x drift start/mid/end', x[4].toFixed(2), x[25].toFixed(2), x.at(-4).toFixed(2));
