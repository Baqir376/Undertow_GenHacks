// The whole alarm lives here. It is used unchanged on the festival measurements,
// on the simulator and on uploaded video.
//
// Idea (Gu et al., Nature 2025): a loose crowd jitters at every speed, so its motion
// spectrum is flat. A dense, confined crowd starts to slosh together, which puts a hump
// at slow periods (roughly 5 to 30 s). We measure the height of that hump.

const TAU = 2 * Math.PI;

export const RULE = {
  slow: [0.2, 1.25],   // rad/s: periods of about 31 s down to 5 s
  background: [1.3, 3.0], // periods of about 4.8 s down to 2.1 s
  drift: 0.17,         // anything slower than this is drift, not a cycle
  rising: 2.2,
  alarm: 3.5,
  hump: 1.5,           // the peak must also stand above the slow-drift side
  uniform: 0.95,       // above this the whole picture moves as one: suspect the camera
};

const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Judge one spectrum. w in rad/s, P is power at each w. */
export function assess(w, P) {
  let peak = -1;
  const bg = [], drift = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i] >= RULE.slow[0] && w[i] <= RULE.slow[1] && (peak < 0 || P[i] > P[peak])) peak = i;
    if (w[i] > RULE.background[0] && w[i] <= RULE.background[1]) bg.push(P[i]);
    if (w[i] < RULE.drift) drift.push(P[i]);
  }
  const floor = median(bg) || 1e-12;
  const driftMean = drift.reduce((a, b) => a + b, 0) / (drift.length || 1);
  const ratio = P[peak] / floor;
  const hump = P[peak] / (driftMean || 1e-12);
  let level = 'calm';
  if (hump >= RULE.hump && ratio >= RULE.alarm) level = 'alarm';
  else if (hump >= RULE.hump && ratio >= RULE.rising) level = 'rising';
  return { ratio, hump, period: TAU / w[peak], peak, level };
}

/**
 * Average motion spectrum over image blocks.
 * V: array of Float32Array [vx0, vy0, vx1, vy1, ...], one per sample.
 */
export function spectrum(V, fps, wMax = 3.05) {
  const N = V.length, B = V[0].length / 2, T = N / fps;
  const K = Math.floor((wMax * T) / TAU);
  const w = new Float64Array(K), P = new Float64Array(K);
  const crossRe = new Float64Array(K), crossIm = new Float64Array(K);
  const mean = new Float64Array(2 * B);
  for (const v of V) for (let j = 0; j < 2 * B; j++) mean[j] += v[j] / N;
  const win = Float64Array.from({ length: N }, (_, n) => 0.5 - 0.5 * Math.cos((TAU * (n + 0.5)) / N));
  // columns first: far fewer cache misses than walking V for each frequency
  const col = Array.from({ length: 2 * B }, (_, j) => Float64Array.from(V, (v, n) => (v[j] - mean[j]) * win[n]));
  for (let k = 1; k <= K; k++) {
    const th = (TAU * k) / N, cs = new Float64Array(N), sn = new Float64Array(N);
    for (let n = 0; n < N; n++) { cs[n] = Math.cos(th * n); sn[n] = Math.sin(th * n); }
    let sxr = 0, sxi = 0, syr = 0, syi = 0, p = 0;
    for (let b = 0; b < B; b++) {
      const x = col[2 * b], y = col[2 * b + 1];
      let xr = 0, xi = 0, yr = 0, yi = 0;
      for (let n = 0; n < N; n++) {
        xr += x[n] * cs[n]; xi -= x[n] * sn[n];
        yr += y[n] * cs[n]; yi -= y[n] * sn[n];
      }
      p += xr * xr + xi * xi + yr * yr + yi * yi;
      sxr += xr; sxi += xi; syr += yr; syi += yi;
    }
    w[k - 1] = (TAU * k) / T;
    P[k - 1] = p / B;
    crossRe[k - 1] = (sxr * sxr + sxi * sxi + syr * syr + syi * syi) / (B * B);
  }
  // uniformity: 1 when every block does exactly the same thing at that frequency
  const uniform = crossRe.map((c, i) => c / (P[i] || 1e-12));
  return { w, P, uniform };
}

/** Rolling detector for video. push() one motion sample at a time. */
export class Detector {
  constructor({ fps = 5, windowSec = 90, minSec = 60, everySec = 1, holdSec = 5 } = {}) {
    Object.assign(this, { fps, windowSec, minSec, everySec, holdSec });
    this.reset();
  }
  reset() { this.V = []; this.n = 0; this.since = null; this.last = { level: 'listening', progress: 0 }; }
  push(v) {
    this.V.push(v); this.n++;
    if (this.V.length > this.windowSec * this.fps) this.V.shift();
    const have = this.V.length / this.fps;
    if (have < this.minSec) return (this.last = { level: 'listening', progress: have / this.minSec });
    if (this.n % Math.round(this.everySec * this.fps)) return this.last;
    const s = spectrum(this.V, this.fps), r = assess(s.w, s.P), t = this.n / this.fps;
    r.uniform = s.uniform[r.peak]; r.w = s.w; r.P = s.P; r.t = t; r.progress = 1;
    if (r.level !== 'calm' && r.uniform > RULE.uniform) r.level = 'camera';
    // an alarm must persist before we raise it
    if (r.level === 'alarm') {
      this.since ??= t;
      if (t - this.since < this.holdSec) r.level = 'rising';
    } else this.since = null;
    return (this.last = r);
  }
}
