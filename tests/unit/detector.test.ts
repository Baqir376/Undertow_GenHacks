import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Detector, RULE, assess, spectrum } from '@/lib/engine/detector.js';
import { rng } from '@/lib/engine/sim.js';

const TAU = 2 * Math.PI, FPS = 5, BLOCKS = 40;
const w = Array.from({ length: 60 }, (_, i) => 0.05 * (i + 1));
/** A flat spectrum with a bump of the given height at the given period. */
const bump = (height: number, period = 18) => w.map((x) => 1 + (height - 1) * Math.exp(-(((x - TAU / period) / 0.04) ** 2)));
/** Block velocities for a crowd whose neighbours sway a little out of step, plus noise. */
function motion(sec: number, { period = 18, size = 2, spread = 1.5, noise = 1, seed = 1 } = {}) {
  const { g } = rng(seed);
  return Array.from({ length: sec * FPS }, (_, n) => { const v = new Float32Array(2 * BLOCKS); for (let b = 0; b < BLOCKS; b++) { const a = (TAU * n) / FPS / period + (spread * b) / 8; v[2 * b] = size * Math.sin(a) + noise * g(); v[2 * b + 1] = 0.5 * size * Math.cos(a) + noise * g(); } return v; });
}
const run = (V: Float32Array[]) => { const d: any = new Detector({ fps: FPS }), seen: string[] = []; for (const v of V) seen.push(d.push(v).level); return { d, seen, last: seen.at(-1) }; };

describe('assess: judging one spectrum', () => {
  it('calls a flat spectrum calm', () => expect(assess(w, w.map(() => 1) as any).level).toBe('calm'));
  it('finds the period of the hump', () => { const r = assess(w, bump(10) as any); expect(r.level).toBe('alarm'); expect(r.period).toBeGreaterThan(16); expect(r.period).toBeLessThan(20); });
  // boundary values: exactly on, and just below, each documented limit
  it.each([[RULE.alarm, 'alarm'], [RULE.alarm - 0.01, 'rising'], [RULE.rising, 'rising'], [RULE.rising - 0.01, 'calm']])('a peak %f times the background is %s', (h, level) => {
    const P = w.map(() => 1); P[w.findIndex((x) => x > 0.33)] = h; expect(assess(w, P as any).level).toBe(level);
  });
  it('ignores slow drift that has no cycle', () => expect(assess(w, w.map((x) => 1 / (x * x)) as any).level).toBe('calm'));
  it('ignores a fast rhythm, such as a song', () => expect(assess(w, bump(50, 3) as any).level).toBe('calm'));
  it('survives an empty background without NaN', () => expect(Number.isFinite(assess(w, w.map(() => 0) as any).ratio)).toBe(true));
  it('property: the verdict does not depend on camera height or zoom', () => fc.assert(fc.property(fc.double({ min: 1, max: 30, noNaN: true }), fc.double({ min: 1e-4, max: 1e4, noNaN: true }), fc.double({ min: 8, max: 28, noNaN: true }), (h, k, period) => {
    const P = bump(h, period), a = assess(w, P as any), b = assess(w, P.map((x) => x * k) as any); expect(b.ratio).toBeCloseTo(a.ratio, 6); expect(b.peak).toBe(a.peak);
  })));
  it('property: a taller hump never lowers the verdict', () => fc.assert(fc.property(fc.double({ min: 1, max: 20, noNaN: true }), fc.double({ min: 0, max: 20, noNaN: true }), (h, more) => {
    const rank = ['calm', 'rising', 'alarm']; expect(rank.indexOf(assess(w, bump(h + more) as any).level)).toBeGreaterThanOrEqual(rank.indexOf(assess(w, bump(h) as any).level));
  })));
});

describe('spectrum: motion to rhythms', () => {
  it('puts a clean sway at its real period', () => { const s = spectrum(motion(90, { noise: 0 }), FPS), i = s.P.indexOf(Math.max(...s.P)); expect(TAU / s.w[i]).toBeCloseTo(18, 0); });
  it('ignores a steady walk in one direction', () => expect(Math.max(...spectrum(Array.from({ length: 450 }, () => new Float32Array(80).fill(3)), FPS).P)).toBeLessThan(1e-6));
  it('gives uniformity 1 when every block does the same thing', () => { const s = spectrum(motion(90, { noise: 0, spread: 0 }), FPS), i = s.P.indexOf(Math.max(...s.P)); expect(s.uniform[i]).toBeCloseTo(1, 5); });
  it('gives low uniformity when blocks are unrelated', () => { const s = spectrum(motion(90, { size: 0 }), FPS); expect([...s.uniform].reduce((a, b) => a + b, 0) / s.uniform.length).toBeLessThan(0.1); });
});

describe('Detector: the rolling alarm', () => {
  it('listens for a full minute before it judges', () => { const { seen } = run(motion(75)); expect(seen.slice(0, 60 * FPS - 1).every((l) => l === 'listening')).toBe(true); expect(seen[60 * FPS + 5]).not.toBe('listening'); });
  it('reports progress from 0 to 1 while listening', () => { const d: any = new Detector({ fps: FPS }); motion(30).forEach((v) => d.push(v)); expect(d.last.progress).toBeCloseTo(0.5, 2); });
  it('holds an alarm back until it has lasted five seconds', () => { const { seen } = run(motion(90, { size: 3 })), first = seen.findIndex((l) => l !== 'listening'); expect(seen[first]).toBe('rising'); expect(seen.indexOf('alarm') - first).toBeGreaterThanOrEqual(5 * FPS - 1); expect(seen.at(-1)).toBe('alarm'); });
  it('stays calm on noise alone, for 20 different crowds', () => { for (let seed = 1; seed <= 20; seed++) expect(run(motion(100, { size: 0, seed })).seen).not.toContain('alarm'); });
  it('blames the camera when everything moves together', () => { const { seen, last } = run(motion(90, { spread: 0, noise: 0.05 })); expect(last).toBe('camera'); expect(seen).not.toContain('alarm'); });
  it('goes back to calm once the sway stops', () => expect(run([...motion(90, { size: 3 }), ...motion(120, { size: 0, seed: 5 })]).last).toBe('calm'));
  it('keeps only its window in memory, however long it runs', () => { const { d } = run(motion(200)); expect(d.V.length).toBe(90 * FPS); });
  it('starts clean after a reset', () => { const { d } = run(motion(90, { size: 3 })); d.reset(); expect(d.last).toEqual({ level: 'listening', progress: 0 }); expect(d.V).toHaveLength(0); });
});
