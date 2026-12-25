import { RULE } from './engine/detector.js';

export type Festival = { t: number[]; w: number[]; density: number[]; log10P: number[][] };
export type Judged = { ratio: number; peak: number; level: string };
export const LAND = { nx: 334, nz: 56, w: 22, d: 9, quick: 2.4, slow: 40 };
const TAU = Math.PI * 2;
/** Height for a strength, in times the background. The square root keeps small hills visible next to the peak. */
export const lift = (ratio: number) => 1.5 * Math.sqrt(Math.max(0, ratio));
export const SEA = lift(RULE.alarm); // the alarm level, as a height
export const periodAt = (v: number) => LAND.quick * (LAND.slow / LAND.quick) ** v; // v: 0 = quick, 1 = slow

/** The festival as ground: time runs across, rhythm runs back to front, and height is how far each rhythm stands above the background. */
export function land(d: Festival, res: Judged[]) {
  const n = d.t.length, { nz } = LAND, raw = new Float32Array(n * nz);
  for (let i = 0; i < n; i++) { const row = d.log10P[i], floor = 10 ** row[res[i].peak] / res[i].ratio; for (let z = 0; z < nz; z++) { const w = TAU / periodAt(z / (nz - 1)), k = (w - d.w[0]) / (d.w[1] - d.w[0]), a = Math.max(0, Math.min(d.w.length - 2, Math.floor(k))), u = Math.min(1, Math.max(0, k - a)); raw[i * nz + z] = 10 ** (row[a] * (1 - u) + row[a + 1] * u) / floor; } }
  const h = new Float32Array(n * nz); for (let i = 0; i < n; i++) for (let z = 0; z < nz; z++) { let s = 0, c = 0; for (let q = -2; q <= 2; q++) { const j = i + q; if (j < 0 || j >= n) continue; const g = [6, 4, 1][Math.abs(q)]; s += g * raw[j * nz + z]; c += g; } h[i * nz + z] = lift(s / c); }
  return { h, raw, n };
}
