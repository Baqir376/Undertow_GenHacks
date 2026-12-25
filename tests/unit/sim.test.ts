import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { AREA, CrowdSim, MODES, rng } from '@/lib/engine/sim.js';

const where = (s: any) => { const out: number[] = []; s.each((x: number, y: number) => out.push(x, y)); return out; };
const run = (seed: number, density: number, sec: number, mode = 'none') => { const s: any = new CrowdSim(seed, density); s.mode = mode; for (let i = 0; i < sec * 5; i++) s.step(0.2); return s; };
const slosh = (s: any) => Math.max(...s.waves.map((z: any) => Math.hypot(z.re, z.im)));

describe('simulated crowd', () => {
  it('is repeatable: the same seed gives the same crowd', () => expect(where(run(3, 4, 20))).toEqual(where(run(3, 4, 20))));
  it('differs between seeds', () => expect(where(run(3, 4, 20))).not.toEqual(where(run(4, 4, 20))));
  it('property: draws the number of people the density asks for', () => fc.assert(fc.property(fc.double({ min: 1, max: 7, noNaN: true }), (d) => { const s: any = new CrowdSim(1, d); expect(where(s).length / 2).toBe(Math.round(d * (AREA.w + 2) * (AREA.h + 2))); })));
  it('sways when packed and not when loose', () => { for (const seed of [1, 2, 3, 4]) { expect(slosh(run(seed, 6, 150))).toBeGreaterThan(0.2); expect(slosh(run(seed, 2, 150))).toBeLessThan(0.05); } });
  it.each(Object.keys(MODES))('stays finite in mode "%s"', (mode) => expect(where(run(5, 5, 30, mode)).every(Number.isFinite)).toBe(true));
  it('moves the whole picture only when the camera wobbles', () => { expect(run(1, 3, 10).cam).toEqual([0, 0]); expect(Math.hypot(...(run(1, 3, 10, 'camera').cam as [number, number]))).toBeGreaterThan(0.1); });
  it('random numbers stay in range and average out', () => { const { u, g } = rng(9), a = Array.from({ length: 2e4 }, u), b = Array.from({ length: 2e4 }, g), m = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length; expect(Math.min(...a)).toBeGreaterThanOrEqual(0); expect(Math.max(...a)).toBeLessThan(1); expect(m(a)).toBeCloseTo(0.5, 1); expect(m(b)).toBeCloseTo(0, 1); });
});
