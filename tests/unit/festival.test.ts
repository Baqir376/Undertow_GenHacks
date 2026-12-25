// Every number the site and the project page claim about the real festival, checked against the data.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assess } from '@/lib/engine/detector.js';

const d = JSON.parse(readFileSync('public/data/festival2023.json', 'utf8'));
const res = d.log10P.map((c: number[]) => assess(d.w, c.map((x) => 10 ** x) as any).level as string);
const first = res.findIndex((_: string, i: number) => i + 6 <= res.length && res.slice(i, i + 6).every((l: string) => l === 'alarm'));

describe('San Fermín 2023', () => {
  it('has one spectrum and one density per moment', () => { expect(d.density).toHaveLength(d.t.length); expect(d.log10P).toHaveLength(d.t.length); expect(d.log10P.every((r: number[]) => r.length === d.w.length)).toBe(true); });
  it('first lasting alarm: 23 minutes before the opening, at 4.2 people per m²', () => { expect(Math.round(-d.t[first] / 60)).toBe(23); expect(d.density[first]).toBeCloseTo(4.2, 1); });
  it('no false alarm in the 108 readings below 3.5 people per m²', () => { const loose = res.filter((_: string, i: number) => d.density[i] < 3.5); expect(loose).toHaveLength(108); expect(loose.filter((l: string) => l === 'alarm')).toHaveLength(0); });
  it('the page quotes the same numbers', () => { const page = readFileSync('app/page.tsx', 'utf8'); expect(page).toContain('n.set(23)'); expect(page).toContain('4.2 people per square metre'); expect(page).toContain('Below 3.5, it stayed quiet in all 108 readings'); });
});
