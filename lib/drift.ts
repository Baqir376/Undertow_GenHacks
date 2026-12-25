/**
 * Where each patch of the picture has drifted to over the last few seconds, so people can see it.
 * It is drawn from the same measurements the alarm gets, but the alarm never reads this.
 */
export class Drift {
  paths: Float32Array[] = []; // newest last; each holds [x0, y0, x1, y1, ...]
  blocks: number; fps: number; keep: number; keepUp: number;
  constructor(blocks = 40, fps = 5, keep = 110, tau = 14) { this.blocks = blocks; this.fps = fps; this.keep = keep; this.keepUp = Math.exp(-1 / (fps * tau)); }
  push(v: ArrayLike<number>) { const q = this.paths[this.paths.length - 1], p = new Float32Array(2 * this.blocks); for (let i = 0; i < p.length; i++) p[i] = (q ? q[i] : 0) * this.keepUp + v[i] / this.fps; this.paths.push(p); if (this.paths.length > this.keep) this.paths.shift(); }
  reset() { this.paths = []; }
  /** How far the patches have swung, as a typical distance. */
  get reach() { let s = 0, n = 0; for (const p of this.paths) for (let i = 0; i < p.length; i += 2) { s += p[i] ** 2 + p[i + 1] ** 2; n++; } return n ? Math.sqrt(s / n) : 0; }
  /** 0 = every patch goes its own way, 1 = they all move the same way. Averaged over the last few seconds. */
  get together() { let a = 0, b = 0; for (const p of this.paths.slice(-30)) { let x = 0, y = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; y += p[i + 1]; b += Math.hypot(p[i], p[i + 1]); } a += Math.hypot(x, y); } return b ? a / b : 0; }
}
