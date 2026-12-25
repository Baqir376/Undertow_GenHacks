import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FACE } from '@/components/app/ui';
import { HEAD, STAND } from '@/lib/camera-model';
import { APP } from '@/lib/links';
import { C } from '@/lib/theme';
import { Drift } from '@/lib/drift';
import { SEA, land, lift, periodAt } from '@/lib/terrain';
import { RULE, assess } from '@/lib/engine/detector.js';
import { alarm, density, extra, squeeze, sway } from '@/lib/world';

const p01 = fc.double({ min: 0, max: 1, noNaN: true });
const lum = (h: string) => { const f = (i: number) => { const v = parseInt(h.length === 4 ? h[i + 1] + h[i + 1] : h.slice(1 + 2 * i, 3 + 2 * i), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(0) + 0.7152 * f(1) + 0.0722 * f(2); };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('the hold game', () => {
  it('starts with room to move and ends packed', () => { expect(density(0)).toBe(1.6); expect(density(1)).toBe(6.5); expect(alarm(0)).toBe(0); expect(alarm(1)).toBe(2); });
  it.each([['density', density], ['sway', sway], ['alarm', alarm]] as const)('property: %s never goes backwards as people come in', (_, f) => fc.assert(fc.property(p01, p01, (a, b) => { const [x, y] = a < b ? [a, b] : [b, a]; expect(f(y)).toBeGreaterThanOrEqual(f(x) - 1e-9); })));
  it('property: nobody sways, and no alarm colour shows, below four per square metre', () => fc.assert(fc.property(p01, (p) => { if (density(p) < 4) { expect(sway(p)).toBe(0); expect(alarm(p)).toBe(0); } })));
});

describe('colours', () => { // WCAG 2.2 AA: 4.5 to 1 for text
  it.each([['ink on night', C.ink, C.night], ['ink on pine', C.ink, C.pine], ['ink on the first sheet', C.ink, '#0f4a3a'], ['soft on night', C.soft, C.night], ['soft on pine', C.soft, C.pine], ['deep on butter', C.deep, C.butter], ['deep on green', C.deep, C.green], ['deep on tangerine', C.deep, C.tangerine], ['deep on a lit tab', C.deep, C.ink], ['white on alarm', '#ffffff', C.alarm], ['alarm on white', C.alarm, '#ffffff'], ['white on calm', '#ffffff', C.calm]])('%s is readable', (_, a, b) => expect(contrast(a, b)).toBeGreaterThanOrEqual(4.5));
  it.each(Object.entries(FACE))('the "%s" answer is readable', (_, f) => expect(contrast(f.fg, f.bg)).toBeGreaterThanOrEqual(4.5));
  it('the stylesheet and the code share one palette', () => { const css = readFileSync('app/globals.css', 'utf8'); for (const k of ['ink', 'soft', 'night', 'pine', 'deep', 'butter', 'green', 'tangerine', 'pink', 'calm', 'alarm'] as const) expect(css).toContain(`--color-${k}: ${C[k]};`); });
});

describe('the word that gets crowded', () => {
  const width = (_: number, u: number) => 40 + 110 * u; // slim to wide, like the typeface
  const row = fc.array(p01, { minLength: 1, maxLength: 14 });
  it('starts with the plain word and ends with every extra letter in', () => { expect(extra(0, 9)).toBe(0); expect(extra(1, 9)).toBe(9); });
  it('property: letters never leave the row while there is any way to fit', () => fc.assert(fc.property(row, fc.double({ min: 600, max: 2200, noNaN: true }), (want, room) => { const u = squeeze(want, width, room), sum = u.reduce((a, v, i) => a + width(i, v), 0); expect(sum).toBeLessThanOrEqual(room + 0.5); for (const v of u) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } })));
  it('property: opening one letter never makes a neighbour wider', () => fc.assert(fc.property(fc.integer({ min: 3, max: 12 }), fc.double({ min: 0.1, max: 1, noNaN: true }), (n, push) => { const flat = Array(n).fill(0.3), more = [...flat]; more[1] += push; const room = n * 90, a = squeeze(flat, width, room), b = squeeze(more, width, room); expect(b[1]).toBeGreaterThanOrEqual(a[1] - 1e-3); expect(b[0]).toBeLessThanOrEqual(a[0] + 1e-3); })));
});

describe('forty patches', () => {
  const run = (f: (t: number, b: number) => [number, number]) => { const d = new Drift(); for (let k = 0; k < 200; k++) d.push(Array.from({ length: 80 }, (_, j) => f(k / 5, j >> 1)[j & 1])); return d; };
  it('reads close to 100% when every patch moves alike, and low when each goes its own way', () => { expect(run((t) => [Math.sin(t / 3), 0.4 * Math.cos(t / 3)]).together).toBeGreaterThan(0.99); expect(run((t, b) => [Math.sin(t / 3 + b * 2.4), Math.cos(t / 3 + b * 2.4)]).together).toBeLessThan(0.2); });
  it('is empty and safe before anything has moved', () => { const d = new Drift(); expect(d.together).toBe(0); expect(d.reach).toBe(0); });
  it('forgets old paths instead of growing for ever', () => { const d = run(() => [1, 1]); expect(d.paths.length).toBe(d.keep); d.reset(); expect(d.paths).toHaveLength(0); });
});

describe('the festival landscape', () => {
  const d = JSON.parse(readFileSync('public/data/festival2023.json', 'utf8')), res = d.log10P.map((r: number[]) => assess(d.w, r.map((x) => 10 ** x) as any)), { raw, h, n } = land(d, res), nz = raw.length / n;
  const top = (i: number) => { let m = 0; for (let z = 0; z < nz; z++) { const p = periodAt(z / (nz - 1)); if (p >= (2 * Math.PI) / RULE.slow[1] && p <= (2 * Math.PI) / RULE.slow[0]) m = Math.max(m, raw[i * nz + z]); } return m; };
  it('has a real, finite height everywhere', () => expect([...h].every((v) => Number.isFinite(v) && v >= 0)).toBe(true));
  it('puts the surface exactly at the alarm level', () => expect(SEA).toBe(lift(RULE.alarm)));
  it('tells the truth: the ground is at or near the surface at every alarm, and never above it in a loose crowd', () => { res.forEach((r: any, i: number) => { if (r.level === 'alarm') expect(top(i)).toBeGreaterThan(RULE.alarm * 0.93); if (d.density[i] < 3.5) expect(top(i)).toBeLessThan(RULE.alarm); }); });
});

describe('small parts', () => {
  it('links to the app', () => expect(APP).toBe('/app/'));
  it('the camera model has real sizes', () => { for (const p of [...STAND, ...HEAD]) { expect(p.size.every((s) => s > 0)).toBe(true); expect(p.color).toMatch(/^#[0-9a-f]{6}$/); } });
});
