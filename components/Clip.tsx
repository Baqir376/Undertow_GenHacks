'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useInView, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react';
import { useStill } from '@/lib/still';
import { Rise } from './Fx';
import { asset, fit, motionOf } from '@/lib/video';

const FPS = 5, W = 480, GAIN = 6;

/** Real footage. Your pointer is a lens that shows the hidden drift underneath. */
export function Clip() {
  const box = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), over = useRef<HTMLCanvasElement>(null), bar = useRef<HTMLDivElement>(null);
  const near = useInView(box, { once: true, amount: 0.45 });
  const [state, setState] = useState<'wait' | 'measuring' | 'ready' | 'error'>('wait'), [say, setSay] = useState('');
  const x = useMotionValue(0), y = useMotionValue(0), r = useMotionValue(0), o = { stiffness: 210, damping: 24 }, sx = useSpring(x, o), sy = useSpring(y, o), sr = useSpring(r, { stiffness: 120, damping: 18 });
  const clip = useMotionTemplate`circle(${sr}px at ${sx}px ${sy}px)`, size = useMotionTemplate`calc(${sr}px * 2)`, held = useRef(false), [all, setAll] = useState(false), [used, setUsed] = useState(false);
  const less = useStill(), { scrollYProgress } = useScroll({ target: box, offset: ['start end', 'start 20%'] }), opened = useTransform(scrollYProgress, [0, 1], [0.74, 1]), grow = less ? 1 : opened; // the picture opens up as you reach it
  const lens = () => { const w = box.current!.clientWidth; return Math.max(84, w * 0.155); };
  const aim = (e: React.PointerEvent) => { if (state !== 'ready' || all) return; const b = box.current!.getBoundingClientRect(); held.current = true; setUsed(true); const k = box.current!.clientWidth / b.width; x.set((e.clientX - b.left) * k); y.set((e.clientY - b.top) * k); r.set(lens()); };
  // until someone takes over, the lens wanders by itself
  useEffect(() => {
    if (state !== 'ready') return; const b = box.current!, w = b.clientWidth, h = b.clientHeight; x.set(w * 0.3); y.set(h * 0.5); r.set(lens());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = animate(0, 1, { duration: 14, repeat: Infinity, ease: 'linear', onUpdate: (t) => { if (held.current) return; x.set(b.clientWidth * (0.5 + 0.27 * Math.sin(t * Math.PI * 2 - 0.8))); y.set(b.clientHeight * (0.5 + 0.17 * Math.sin(t * Math.PI * 4))); } }); return () => c.stop();
  }, [state]);
  useEffect(() => { if (state === 'ready') r.set(all ? box.current!.clientWidth * 1.2 : lens()); }, [all]);

  useEffect(() => {
    const v = video.current!; let dead = false, url = '';
    const load = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return; // a busy browser can report "not yet" and "now" in one go load.disconnect();
      // the whole clip is loaded first, so exact seeking works on any host
      fetch(asset('crowd.mp4')).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => { if (dead) return; url = URL.createObjectURL(b); v.src = url; }).catch(() => { setState('error'); setSay('The clip did not load. Check your connection and reload.'); });
    }, { rootMargin: '1200px' });
    load.observe(v);
    return () => { dead = true; load.disconnect(); URL.revokeObjectURL(url); };
  }, []);

  useEffect(() => {
    if (!near) return;
    const v = video.current!; let dead = false, raf = 0; const stop = new AbortController();
    (async () => {
      if (v.readyState < 1) await new Promise<void>((ok) => v.addEventListener('loadedmetadata', () => ok(), { once: true }));
      if (dead) return;
      setState('measuring'); setSay('Measuring the drift in your browser');
      const V: Float32Array[] = [];
      for await (const m of motionOf(v, FPS, W, stop.signal)) { V.push(m.v); if (bar.current) bar.current.style.transform = `scaleX(${(m.i + 1) / m.n})`; }
      if (dead) return;
      const B = V[0].length;
      const S = V.map((_, i) => { const a = new Float32Array(B), s = V.slice(Math.max(0, i - 2), i + 3); for (const x of s) for (let j = 0; j < B; j++) a[j] += x[j] / s.length; return a; });
      const D = [new Float32Array(B)]; for (const x of S) { const q = D[D.length - 1], a = new Float32Array(B); for (let j = 0; j < B; j++) a[j] = q[j] + x[j] / FPS / W; D.push(a); }
      const mean = new Float32Array(B); for (const d of D) for (let j = 0; j < B; j++) mean[j] += d[j] / D.length; for (const d of D) for (let j = 0; j < B; j++) d[j] -= mean[j];
      const at = (A: Float32Array[], f: number, j: number) => { const i = Math.min(A.length - 1, Math.floor(f)), n = Math.min(A.length - 1, i + 1), u = f - Math.floor(f); return A[i][j] * (1 - u) + A[n][j] * u; };
      const fld = (A: Float32Array[], f: number, x: number, y: number, c: number) => {
        const gx = Math.min(7, Math.max(0, x * 8 - 0.5)), gy = Math.min(4, Math.max(0, y * 5 - 0.5)), q = Math.min(6, gx | 0), r = Math.min(3, gy | 0), a = gx - q, b = gy - r, z = (rr: number, qq: number) => at(A, f, 2 * (rr * 8 + qq) + c);
        return (1 - b) * ((1 - a) * z(r, q) + a * z(r, q + 1)) + b * ((1 - a) * z(r + 1, q) + a * z(r + 1, q + 1));
      };
      let words = '';
      const draw = () => {
        if (dead) return; raf = requestAnimationFrame(draw);
        const [g, w, h] = fit(over.current!), f = Math.min(D.length - 1, v.currentTime * FPS), nx = w < 600 ? 22 : 34, ny = Math.round((nx * 9) / 16);
        g.fillStyle = 'rgba(4,40,31,.74)'; g.fillRect(0, 0, w, h);
        for (let r = 0; r < ny; r++) for (let q = 0; q < nx; q++) {
          const x = (q + 0.5) / nx, y = (r + 0.5) / ny, vx = fld(S, f, x, y, 0), sp = Math.hypot(vx, fld(S, f, x, y, 1));
          const px = (x + GAIN * fld(D, f, x, y, 0)) * w, py = y * h + GAIN * fld(D, f, x, y, 1) * w;
          const k = Math.min(1, sp / 5), x0 = x * w, y0 = y * h, dx = px - x0, dy = py - y0; g.lineCap = 'round'; g.lineWidth = w / 300 + (k * w) / 380; // a soft streak from where a patch rests to where it has drifted
          const ink = vx < 0 ? '255,255,255' : '110,240,180', s = g.createLinearGradient(x0 - dx * 0.4, y0 - dy * 0.4, px, py); s.addColorStop(0, `rgba(${ink},0)`); s.addColorStop(1, `rgba(${ink},${0.45 + 0.55 * k})`); g.strokeStyle = s; g.beginPath(); g.moveTo(x0 - dx * 0.4, y0 - dy * 0.4); g.lineTo(px + 0.1, py); g.stroke();
        }
        let m = 0; for (let j = 0; j < 40; j++) m += at(S, f, 2 * j) / 40;
        const s = Math.abs(m) < 0.35 ? 'The crowd is turning around' : m < 0 ? 'The crowd is drifting left' : 'The crowd is drifting right';
        if (s !== words) setSay((words = s));
      };
      setState('ready'); v.loop = true; v.currentTime = 0; v.play().catch(() => {}); draw();
    })().catch((e) => { if (!dead) { setState('error'); setSay(e.message); } });
    return () => { dead = true; stop.abort(); cancelAnimationFrame(raf); };
  }, [near]);

  return (
    <section id="proof" data-mood="proof" className="band pad relative">
      <div className="relative mb-14 grid items-end gap-x-12 gap-y-5 lg:grid-cols-[1fr_auto]">
        <Rise className="m-0" text="This crowd is real. | So is the sway." />
        <p className="lead m-0 lg:max-w-[24rem] lg:pb-2">San Fermín, Pamplona, 2023. Move the lens to see what Undertow sees. The drift is exaggerated six times.</p>
      </div>
      <motion.div ref={box} className="relative mx-auto aspect-video max-h-[86svh] w-full touch-pan-y overflow-hidden rounded-[2rem] bg-pine shadow-[0_60px_120px_-40px_#000]" style={{ scale: grow }} onPointerMove={aim} onPointerDown={aim} onPointerLeave={() => { held.current = false; }}>
        <video ref={video} muted playsInline poster={asset('crowd-poster.jpg')} className="absolute inset-0 h-full w-full object-cover" />
        <motion.canvas ref={over} className="absolute inset-0 h-full w-full" style={{ clipPath: clip }} aria-hidden />
        {state === 'ready' && <motion.div className="pointer-events-none absolute rounded-full" style={{ left: sx, top: sy, width: size, height: size, x: '-50%', y: '-50%', boxShadow: 'inset 0 0 0 3px rgb(255 255 255 / .95), inset 0 0 0 9px rgb(255 255 255 / .22), inset 14px 18px 40px rgb(255 255 255 / .22), 0 24px 50px rgb(5 8 40 / .55)' }} aria-hidden />}
        <AnimatePresence>{state === 'ready' && !used && <motion.p className="glass pointer-events-none absolute bottom-5 left-1/2 m-0 rounded-full px-5 py-2.5 font-semibold whitespace-nowrap max-sm:hidden" style={{ x: '-50%' }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>Move your pointer over the crowd</motion.p>}</AnimatePresence>
        <p className="glass pointer-events-none absolute top-3 left-3 m-0 rounded-full px-4 py-2 font-semibold sm:top-5 sm:left-5" role="status">{say || 'Real footage, real speed'}</p>
        {state === 'measuring' && <div ref={bar} className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-butter" style={{ transform: 'scaleX(0)' }} />}
      </motion.div>
      <div className="relative mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 font-semibold"><button className="btn" aria-pressed={all} disabled={state !== 'ready'} onClick={() => setAll(!all)}>{all ? 'Back to the lens' : 'Show the whole picture'}</button><span className="flex items-center gap-2"><i className="h-1.5 w-7 rounded-full bg-[#2fbf82]" />drifting right</span><span className="flex items-center gap-2"><i className="h-1.5 w-7 rounded-full bg-white " />drifting left</span></div>
    </section>
  );
}
