// The hold game on the landing page. This is illustration, not measurement: the detector never sees it.
export const W = {
  p: 0,         // how full the word is: 0 = room to move, 1 = packed and swaying
  still: false, // the visitor asked for less motion
};
const at = (p: number, a: number[], b: number[]) => { let i = 0; while (i < a.length - 2 && p > a[i + 1]) i++; const u = Math.min(1, Math.max(0, (p - a[i]) / (a[i + 1] - a[i]))); return b[i] + (b[i + 1] - b[i]) * u; };
export const density = (p: number) => at(p, [0, 0.14, 0.42, 0.62, 0.86, 1], [1.6, 1.8, 3.6, 4.8, 6.4, 6.5]);
export const sway = (p: number) => Math.min(1, Math.max(0, (density(p) - 4) / 2));
export const alarm = (p: number) => at(p, [0, 0.5, 0.58, 0.86, 0.93, 1], [0, 0, 1, 1, 2, 2]);
/** How many extra letters have pushed in. */
export const extra = (p: number, most: number) => Math.round(((density(p) - 1.6) / 4.9) * most);

/** Shares out a row of fixed width. Each letter wants to be `want[i]` open (0 to 1); everyone gives way equally until they fit. */
export function squeeze(want: number[], width: (i: number, open: number) => number, room: number): number[] {
  const clamp = (v: number) => Math.min(1, Math.max(0, v)); let lo = -2, hi = 2;
  for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; let sum = 0; for (let i = 0; i < want.length; i++) sum += width(i, clamp(want[i] + m)); sum > room ? (hi = m) : (lo = m); }
  return want.map((v) => clamp(v + lo));
}
