// Motion from pixels. For each block of the picture, find the single shift that best maps
// the previous frame onto the current one (Lucas-Kanade, coarse to fine). No people are
// detected, counted or recognised at any point.

export function toGray(rgba, out) {
  for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  return out;
}

function blur(src, W, H) { // 3x3 binomial, keeps sub-pixel shifts honest on noisy video
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    tmp[i] = (src[x ? i - 1 : i] + 2 * src[i] + src[x < W - 1 ? i + 1 : i]) / 4;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    out[i] = (tmp[y ? i - W : i] + 2 * tmp[i] + tmp[y < H - 1 ? i + W : i]) / 4;
  }
  return out;
}

function half(src, W, H) {
  const w = W >> 1, h = H >> 1, out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 2 * y * W + 2 * x;
    out[y * w + x] = (src[i] + src[i + 1] + src[i + W] + src[i + W + 1]) / 4;
  }
  return out;
}

export function pyramid(gray, W, H) {
  const a = blur(gray, W, H);
  return [{ I: a, W, H }, { I: half(a, W, H), W: W >> 1, H: H >> 1 }];
}

function solve(A, B, x0, y0, x1, y1, dx, dy, iters) {
  const { W, H, I } = A, J = B.I;
  x0 = Math.max(1, x0); y0 = Math.max(1, y0); x1 = Math.min(W - 1, x1); y1 = Math.min(H - 1, y1);
  let a = 0, b = 0, c = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x, gx = (I[i + 1] - I[i - 1]) / 2, gy = (I[i + W] - I[i - W]) / 2;
    a += gx * gx; b += gx * gy; c += gy * gy;
  }
  const n = (x1 - x0) * (y1 - y0), det = a * c - b * b;
  if (n <= 0 || det < 1e-3 * n * n) return [0, 0]; // flat wall or sky: nothing to track
  for (let k = 0; k < iters; k++) {
    let ex = 0, ey = 0;
    for (let y = y0; y < y1; y++) {
      const fy = y + dy; if (fy < 0 || fy >= H - 1) continue;
      const iy = fy | 0, ty = fy - iy;
      for (let x = x0; x < x1; x++) {
        const fx = x + dx; if (fx < 0 || fx >= W - 1) continue;
        const ix = fx | 0, tx = fx - ix, j = iy * W + ix, i = y * W + x;
        const v = (1 - ty) * ((1 - tx) * J[j] + tx * J[j + 1]) + ty * ((1 - tx) * J[j + W] + tx * J[j + W + 1]);
        const e = I[i] - v;
        ex += e * (I[i + 1] - I[i - 1]) / 2; ey += e * (I[i + W] - I[i - W]) / 2;
      }
    }
    const ux = (c * ex - b * ey) / det, uy = (a * ey - b * ex) / det;
    dx += ux; dy += uy;
    if (Math.abs(ux) + Math.abs(uy) < 0.005) break;
  }
  return [dx, dy];
}

/** Velocity of each block in px/s, as [vx, vy, vx, vy, ...]. */
export function blockFlow(prev, cur, gx, gy, fps) {
  const { W, H } = prev[0], out = new Float32Array(2 * gx * gy);
  for (let r = 0; r < gy; r++) for (let q = 0; q < gx; q++) {
    const box = [(q * W) / gx, (r * H) / gy, ((q + 1) * W) / gx, ((r + 1) * H) / gy];
    const [cx, cy] = solve(prev[1], cur[1], ...box.map((v) => Math.round(v / 2)), 0, 0, 4);
    const [dx, dy] = solve(prev[0], cur[0], ...box.map(Math.round), 2 * cx, 2 * cy, 4);
    const lim = W / gx / 2; // a jump of half a block between frames is a tracking failure
    if (Math.abs(dx) < lim && Math.abs(dy) < lim) { out[2 * (r * gx + q)] = dx * fps; out[2 * (r * gx + q) + 1] = dy * fps; }
  }
  return out;
}

/** Feed gray frames, get block velocities. */
export class FlowMeter {
  constructor(W, H, { gx = 8, gy = 5, fps = 5 } = {}) { Object.assign(this, { W, H, gx, gy, fps, prev: null }); }
  reset() { this.prev = null; }
  push(gray) {
    const cur = pyramid(gray, this.W, this.H);
    const v = this.prev && blockFlow(this.prev, cur, this.gx, this.gy, this.fps);
    this.prev = cur;
    return v;
  }
}
