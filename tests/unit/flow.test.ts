import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FlowMeter, blockFlow, pyramid, toGray } from '@/lib/engine/flow.js';

const W = 160, H = 100;
/** A smooth, speckled picture that can be moved by any fraction of a pixel. */
const scene = (dx = 0, dy = 0, gain = 1, lift = 0) => Float32Array.from({ length: W * H }, (_, i) => { const x = (i % W) - dx, y = Math.floor(i / W) - dy; return lift + gain * (128 + 40 * Math.sin(x * 0.45 + 1.3 * Math.sin(y * 0.21)) + 40 * Math.cos(y * 0.5 + 1.1 * Math.sin(x * 0.17))); });
const move = (dx: number, dy: number, b = scene(dx, dy)) => blockFlow(pyramid(scene(), W, H), pyramid(b, W, H), 8, 5, 1);
const mid = (v: Float32Array, c: number) => [...v].filter((_, i) => i % 2 === c).sort((a, b) => a - b)[20];

describe('optical flow', () => {
  it('reports nothing for a still picture', () => expect(Math.max(...move(0, 0).map(Math.abs))).toBeLessThan(1e-6));
  it('returns one velocity per block', () => expect(move(1, 1)).toHaveLength(80));
  it('property: measures any small shift to within a tenth of a pixel', () => fc.assert(fc.property(fc.double({ min: -2, max: 2, noNaN: true }), fc.double({ min: -2, max: 2, noNaN: true }), (dx, dy) => { const v = move(dx, dy); expect(Math.abs(mid(v, 0) - dx)).toBeLessThan(0.1); expect(Math.abs(mid(v, 1) - dy)).toBeLessThan(0.1); }), { numRuns: 60 }));
  it('scales with the frame rate, so units are pixels per second', () => { const a = pyramid(scene(), W, H), b = pyramid(scene(1, 0), W, H); expect(mid(blockFlow(a, b, 8, 5, 5), 0)).toBeCloseTo(5 * mid(blockFlow(a, b, 8, 5, 1), 0), 3); });
  it('gives zero, not garbage, on a blank wall', () => { const f = new Float32Array(W * H).fill(90); expect([...blockFlow(pyramid(f, W, H), pyramid(f, W, H), 8, 5, 5)].every((x) => x === 0)).toBe(true); });
  it('never returns NaN when the picture changes completely', () => { const r = Float32Array.from({ length: W * H }, (_, i) => (i * 7919) % 255); expect([...move(0, 0, r)].every(Number.isFinite)).toBe(true); });
  it('turns colour into brightness with standard weights', () => { const g = toGray(new Uint8ClampedArray([255, 255, 255, 255, 255, 0, 0, 255, 0, 0, 0, 255]), new Float32Array(3)); expect(g[0]).toBeCloseTo(255, 3); expect(g[1]).toBeCloseTo(76.245, 3); expect(g[2]).toBe(0); });
  it('needs two frames before it can measure, and again after a reset', () => { const m: any = new FlowMeter(W, H); expect(m.push(scene())).toBeNull(); expect(m.push(scene(1))).toHaveLength(80); m.reset(); expect(m.push(scene())).toBeNull(); });
});
