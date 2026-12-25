// A toy crowd for judges to play with. It is NOT evidence that the alarm works on real
// crowds: the onset near 4 people per square metre is copied from the published finding.
// What it does test is the detector, which sees only the rendered pixels and is never told
// the density or the mode.

const TAU = 2 * Math.PI;
export const AREA = { w: 20, h: 12.5 }; // metres

export function rng(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(TAU * u());
  return { u, g };
}

export const MODES = {
  none: 'Just standing',
  jump: 'Jumping to music',
  sway: 'Swaying to a song',
  walk: 'Walking through',
  camera: 'Camera wobbling',
};

export class CrowdSim {
  constructor(seed = 1, density = 2) {
    this.r = rng(seed); this.t = 0; this.mode = 'none'; this.density = density;
    const max = Math.ceil(8 * AREA.w * AREA.h * 1.25);
    this.people = Array.from({ length: max }, (_, i) => ({
      // low-discrepancy sequence: any first N people are evenly spread
      hx: ((0.5 + (i + 1) * 0.7548776662466927) % 1) * (AREA.w + 2) - 1 + this.r.g() * 0.06,
      hy: ((0.5 + (i + 1) * 0.5698402909980532) % 1) * (AREA.h + 2) - 1 + this.r.g() * 0.06,
      x: 0, y: 0, vx: 0, vy: 0, shade: this.r.u(), beat: this.r.u() * 0.5,
    }));
    // a few sloshing patterns that differ from place to place, each its own stretched orbit
    this.waves = [0, 1, 2, 3].map((k) => ({
      re: 0, im: 0, spin: this.r.u() < 0.5 ? -1 : 1, tilt: this.r.u() * TAU, flat: 0.25 + 0.5 * this.r.u(),
      kx: k ? (this.r.u() - 0.5) * 0.7 : 0.08, ky: k ? (this.r.u() - 0.5) * 0.7 : 0.08, ph: this.r.u() * TAU,
      w: TAU / (16 + 4 * this.r.u()),
    }));
    this.cam = [0, 0]; this.walk = 0;
  }
  get count() { return Math.round(this.density * (AREA.w + 2) * (AREA.h + 2)); }
  step(dt) {
    const { g } = this.r; this.t += dt;
    const mu = 0.12 * (this.density - 4), A = 0.32; // grows above 4 per m2, fades below it
    for (const z of this.waves) {
      const size = (z.re * z.re + z.im * z.im) / (A * A);
      const grow = Math.max(-0.4, mu) - Math.max(mu, 0.05) * size;
      const c = Math.cos(z.w * dt * z.spin), s = Math.sin(z.w * dt * z.spin), f = Math.exp(grow * dt), n = 0.008 * Math.sqrt(dt);
      const re = f * (z.re * c - z.im * s) + n * g(), im = f * (z.re * s + z.im * c) + n * g();
      z.re = re; z.im = im;
    }
    // tau 0.25 s keeps the loose crowd's motion spectrum flat, as measured at the real festival
    const jit = 0.2, tau = 0.25, k = Math.sqrt((2 * dt) / tau) * jit;
    for (let i = 0; i < this.count; i++) {
      const p = this.people[i];
      p.vx += (-p.vx * dt) / tau - 0.004 * p.x * dt + k * g(); p.vy += (-p.vy * dt) / tau - 0.004 * p.y * dt + k * g();
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (this.mode === 'walk') this.walk += 0.5 * dt;
    const w = TAU / 17;
    this.cam = this.mode === 'camera' ? [0.3 * Math.cos(w * this.t), 0.22 * Math.sin(w * this.t)] : [0, 0];
  }
  /** calls draw(x, y, person) in metres */
  each(draw) {
    const span = AREA.w + 2;
    const W = this.waves.map((z) => { const c = Math.cos(z.tilt), s = Math.sin(z.tilt), b = z.im * z.flat; return { ...z, dx: z.re * c - b * s, dy: z.re * s + b * c }; });
    const sway = this.mode === 'sway' ? 0.16 * Math.sin((TAU * this.t) / 3) : 0;
    for (let i = 0; i < this.count; i++) {
      const p = this.people[i];
      let x = p.hx + p.x + sway + this.cam[0], y = p.hy + p.y + this.cam[1];
      for (const z of W) { const a = 0.5 + 0.5 * Math.cos(z.kx * p.hx + z.ky * p.hy + z.ph); x += z.dx * a; y += z.dy * a; }
      if (this.mode === 'jump') y -= 0.12 * Math.abs(Math.sin(Math.PI * 2 * (this.t + 0.12 * p.beat)));
      if (this.mode === 'walk') x = ((((x + this.walk + 1) % span) + span) % span) - 1;
      draw(x, y, p);
    }
  }
}
