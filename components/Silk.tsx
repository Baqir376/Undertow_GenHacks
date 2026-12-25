'use client';
import { useEffect, useRef } from 'react';

type RGB = [number, number, number];
/** base: the cloth in shadow. key and fill: the two lights on it. lift: how bright. sync: 0 = loose folds, 1 = every fold in step. */
export type Mood = { base: RGB; key: RGB; fill: RGB; lift: number; sync: number };
const lin = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as RGB;
export const mood = (base: string, key: string, fill: string, lift = 1, sync = 0): Mood => ({ base: lin(base), key: lin(key), fill: lin(fill), lift, sync });
export const blend = (a: Mood, b: Mood, u: number): Mood => { const m = (x: RGB, y: RGB) => x.map((v, i) => v + (y[i] - v) * u) as RGB; return { base: m(a.base, b.base), key: m(a.key, b.key), fill: m(a.fill, b.fill), lift: a.lift + (b.lift - a.lift) * u, sync: a.sync + (b.sync - a.sync) * u }; };

const FRAG = `#version 300 es
precision highp float; uniform vec2 R, M; uniform vec4 P; uniform float T, S, L, W; uniform vec3 A, K, F; out vec4 o;
// how high the cloth stands at p: a few long folds, bent by each other so none of them repeats
float cloth(vec2 p) {
  p.x += S * .10 * sin(W);
  vec2 q = mat2(.83, .56, -.56, .83) * p; float loose = 1. - .75 * S;
  q.x += loose * (.46 * sin(q.y * 1.15 + T * .11) + .16 * sin(q.y * 2.9 + 2.1 - T * .07) + .05 * sin(q.y * 6.1 + q.x * 2.)); q.y += loose * .26 * sin(q.x * 1.6 - T * .09 + 1.3);
  float f = q.x * 4.4 + loose * .9 * sin(q.y * .8 + .4);
  float s = .5 + .5 * sin(f), h = .5 * s * s * (3. - 2. * s) + .10 * sin(f * 2. + q.y * 1.4 + .6) + loose * (.045 * sin(f * 3.9 - q.y * 2.6 + T * .05) + .014 * sin(f * 8.3 + q.y * 5.2)) - .25; // steep sides, broad crests, fine creases
  vec2 d = p - M; h -= P.x * .2 * exp(-dot(d, d) * 9.);            // the pointer presses the cloth down
  float r = length(p - P.yz), a = P.w; h += .1 * exp(-a * 1.9) * sin((r - a * 1.05) * 13.) * exp(-pow((r - a * 1.05) * 3.4, 2.)); // a click sends one ripple out
  return h;
}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.y; float e = .004, h = cloth(p);
  vec3 n = normalize(vec3((h - cloth(p + vec2(e, 0.))) / e, (h - cloth(p + vec2(0., e))) / e, 1.55));
  vec3 k = normalize(vec3(.66, .5, .56)), f = normalize(vec3(-.8, -.1, .59)), v = vec3(0., 0., 1.);
  float d = dot(n, k), g = dot(n, f), gloss = pow(max(0., dot(n, normalize(k + v))), 90.);
  vec3 c = A * mix(.05, .9, smoothstep(-.1, .72, d));            // shadow to cloth
  c = mix(c, F * L, .7 * smoothstep(.62, .97, g));                  // the cool side of each fold
  c = mix(c, K * L, .8 * smoothstep(.76, .985, d));
  c += mix(K, vec3(1.), .55) * L * .42 * gloss;                      // the line of light along the crest
  c *= .42 + .58 * smoothstep(-.42, .22, h);
  c *= 1. - .38 * smoothstep(.4, 1.3, length(p * vec2(.75, 1.)));
  o = vec4(pow(max(c, 0.), vec3(1. / 2.2)) + (grain(gl_FragCoord.xy) - .5) * .014, 1.);
}`;

/**
 * One sheet of satin behind the whole page, painted on the graphics card. It is nearly still by default:
 * it moves when you touch it or scroll, and rests again. Without a graphics card, a still gradient takes its place.
 */
export function Silk({ pick, className = '' }: { pick: () => Mood; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), read = useRef(pick); read.current = pick;
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }); if (!g) return;
    const make = (t: number, src: string) => { const s = g.createShader(t)!; g.shaderSource(s, src); g.compileShader(s); return s; }, pr = g.createProgram()!;
    g.attachShader(pr, make(g.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }')); g.attachShader(pr, make(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(pr)); return; } g.useProgram(pr);
    const U = Object.fromEntries(['R', 'M', 'P', 'T', 'S', 'L', 'W', 'A', 'K', 'F'].map((n) => [n, g.getUniformLocation(pr, n)])), still = matchMedia('(prefers-reduced-motion: reduce)').matches, lite = document.documentElement.classList;
    let now = read.current(), raf = 0, last = 0, T = 8, wave = 0, stir = 0, press = 0, slow = 0, scale = 0.7, y0 = scrollY, x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0, over = 0, hx = 0, hy = 0, ht = -99;
    const place = (e: PointerEvent): [number, number] => [(e.clientX - innerWidth / 2) / innerHeight, (innerHeight / 2 - e.clientY) / innerHeight];
    const move = (e: PointerEvent) => { if (still || e.pointerType === 'touch') return; [tx, ty] = place(e); over = 1; stir = Math.min(1, stir + 0.04); }, down = (e: PointerEvent) => { if (still) return; [hx, hy] = place(e); ht = performance.now() / 1000; stir = 1; }, leave = () => { over = 0; };
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw); if (document.hidden || t - last < (still ? 250 : lite.contains('lite') ? 120 : 14)) return; const gap = last ? t - last : 16, dt = Math.min(0.05, gap / 1000); last = t; if (gap > 45 && ++slow > 14) { slow = 0; scale = Math.max(0.25, scale - 0.1); } // give way on slow computers
      const w = Math.round(cv.clientWidth * scale), h = Math.round(cv.clientHeight * scale); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; g.viewport(0, 0, w, h); }
      now = blend(now, read.current(), still ? 1 : 1 - Math.exp(-3.6 * dt)); stir = Math.min(1, stir + Math.min(0.3, Math.abs(scrollY - y0) / 1600)); y0 = scrollY; stir *= Math.exp(-1.1 * dt);
      if (!still) { T += dt * (0.5 + 5.5 * stir); wave += dt * 1.4; vx += ((tx - x) * 46 - vx * 8.5) * dt; vy += ((ty - y) * 46 - vy * 8.5) * dt; x += vx * dt; y += vy * dt; press += (over * (0.55 + Math.min(0.9, Math.hypot(vx, vy) * 0.6)) - press) * (1 - Math.exp(-5 * dt)); }
      g.uniform2f(U.R, w, h); g.uniform2f(U.M, x, y); g.uniform4f(U.P, press, hx, hy, Math.min(20, t / 1000 - ht)); g.uniform1f(U.T, T); g.uniform1f(U.W, wave); g.uniform1f(U.S, still ? 0 : now.sync); g.uniform1f(U.L, now.lift); g.uniform3f(U.A, ...now.base); g.uniform3f(U.K, ...now.key); g.uniform3f(U.F, ...now.fill); g.drawArrays(g.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(draw); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down, { passive: true }); document.documentElement.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return <div className={`fixed inset-0 bg-[radial-gradient(80%_70%_at_75%_10%,#5a1836,transparent),radial-gradient(70%_70%_at_10%_90%,#0f4a3b,transparent),#03120e] ${className}`} aria-hidden><canvas ref={ref} className="h-lvh w-full" /></div>;
}
