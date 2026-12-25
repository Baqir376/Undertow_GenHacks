'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useStill } from '@/lib/still';
import { Rise, Tilt } from './Fx';
import { asset, fit } from '@/lib/video';

type Flow = { fps: number; v: number[][] }; type Fest = { t: number[]; w: number[]; log10P: number[][] };

/** The picture cut into 40 tiles. Each tile slides the way that patch of the real crowd moved, made larger. */
function Blocks({ flow, on }: { flow: Flow | null; on: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!flow) return; const img = new Image(); img.src = asset('crowd-poster.jpg'); let raf = 0; const t0 = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches, N = flow.v.length;
    const path = [new Float32Array(80)]; for (const v of flow.v) { const q = path[path.length - 1]; path.push(q.map((x, j) => x + v[j] / flow.fps)); } // where each patch has drifted to
    const mean = new Float32Array(80); for (const p of path) p.forEach((x, j) => { mean[j] += x / path.length; }); let top = 0; for (const p of path) p.forEach((x, j) => { p[j] = x - mean[j]; top = Math.max(top, Math.abs(p[j])); });
    const draw = (now: number) => {
      const [g, w, h] = fit(cv.current!), t = Math.max(0, now - t0) / 1000, gap = w * 0.02, bw = w / 8, bh = h / 5, turn = (((still ? 0.3 : t / 7) % 2) + 2) % 2, f = (0.5 - 0.5 * Math.cos(Math.PI * (turn > 1 ? 2 - turn : turn))) * N, a = Math.min(N - 1, Math.floor(f)), u = f - a;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
        const o = still ? 1 : Math.min(1, Math.max(0, (t - 0.25 - (r + c) * 0.05) / 0.6)), e = 1 - (1 - o) ** 3, m = (gap / 2) * e, i = 2 * (r * 8 + c), at = (j: number) => ((path[a][j] * (1 - u) + path[a + 1][j] * u) / top) * bw * 0.3 * e, x = c * bw + m + at(i), y = r * bh + m + at(i + 1), W = bw - 2 * m, H = bh - 2 * m, lit = Math.abs(path[a][i]) / top;
        g.save(); g.beginPath(); g.roundRect(x, y, W, H, 11 * e); g.shadowColor = `rgba(2,40,30,${0.4 * e})`; g.shadowBlur = 9; g.shadowOffsetY = 4; g.fillStyle = '#06382b'; g.fill(); g.shadowColor = 'transparent'; g.clip(); if (img.complete && img.naturalWidth) g.drawImage(img, (c / 8) * img.naturalWidth, (r / 5) * img.naturalHeight, img.naturalWidth / 8, img.naturalHeight / 5, x, y, W, H); g.fillStyle = `rgba(4,40,31,${0.34 * e * (1 - lit)})`; g.fillRect(x, y, W, H); g.restore();
        g.strokeStyle = `rgba(255,255,255,${(0.35 + 0.6 * lit) * e})`; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, W, H, 11 * e); g.stroke();
      }
      if (on && !still) raf = requestAnimationFrame(draw);
    };
    if (on) raf = requestAnimationFrame(draw); img.onload = () => { if (still || !on) draw(performance.now()); }; return () => cancelAnimationFrame(raf);
  }, [flow, on]);
  return <canvas ref={cv} className="aspect-[8/5] w-full" role="img" aria-label="The real clip cut into 40 tiles, each sliding the way that patch of the crowd drifts" />;
}

export function How() {
  const ref = useRef<HTMLDivElement>(null), on = useInView(ref, { amount: 0.25 }), [flow, setFlow] = useState<Flow | null>(null), [fest, setFest] = useState<Fest | null>(null);
  useEffect(() => { fetch(asset('clip-flow.json')).then((r) => r.json()).then(setFlow).catch(() => {}); fetch(asset('festival2023.json')).then((r) => r.json()).then(setFest).catch(() => {}); }, []);
  const pile = useRef<HTMLDivElement>(null), { scrollYProgress } = useScroll({ target: pile, offset: ['start 13%', 'end 81%'] });
  const trace = useMemo(() => {
    if (!flow) return ''; let x = 0; const xs = flow.v.map((v) => (x += v.reduce((a, c, j) => a + (j % 2 ? 0 : c), 0) / 40 / flow.fps)), lo = Math.min(...xs), hi = Math.max(...xs);
    return xs.map((q, i) => `${i ? 'L' : 'M'}${(14 + (i / (xs.length - 1)) * 292).toFixed(1)} ${(34 + (1 - (q - lo) / (hi - lo)) * 132).toFixed(1)}`).join('');
  }, [flow]);
  const curve = useMemo(() => {
    if (!fest) return null; const pick = (a: number, b: number) => { const k = fest.t.map((t, i) => (t >= a && t < b ? i : -1)).filter((i) => i >= 0); return fest.w.map((_, j) => k.reduce((s, i) => s + 10 ** fest.log10P[i][j], 0) / k.length); };
    const X = (w: number) => 12 + (1 - (Math.log(w) - Math.log(0.14)) / (Math.log(3) - Math.log(0.14))) * 296, Y = (r: number) => 168 - Math.sqrt(r) * 33;
    const path = (P: number[]) => { const bg = P.filter((_, j) => fest.w[j] > 1.3).sort((a, b) => a - b), f = bg[bg.length >> 1]; return fest.w.map((w, j) => (w >= 0.13 ? `L${X(w).toFixed(1)} ${Y(P[j] / f).toFixed(1)}` : '')).join('').replace('L', 'M'); };
    return { loose: path(pick(-3300, -2700)), packed: path(pick(-300, 0)), line: Y(3.5) };
  }, [fest]);
  const loop = { duration: 2.2, repeat: on ? Infinity : 0, repeatDelay: 2.4, ease: 'easeInOut' as const };
  const cards = [
    ['Cut the picture into blocks', 'Forty patches of moving picture. No faces, no bodies.', 'bg-[#0f4a3a] text-ink', <Blocks key="b" flow={flow} on={on} />],
    ['Follow the drift', 'Each tile slides the way that patch really moved. Together they trace the crowd going left, then right.', 'bg-butter text-deep',
      <svg key="t" viewBox="0 0 320 200" className="w-full" role="img" aria-label="The crowd's average position over 9 seconds: it slides left, then back right"><path d={trace} fill="none" stroke="#06382b" strokeOpacity=".16" strokeWidth="6" strokeLinejoin="round" />{on && trace && <motion.path d={trace} fill="none" stroke="#06382b" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={loop} />}<g fontSize="11" fontWeight="700" fill="#06382b"><text x="14" y="18">right</text><text x="14" y="192">left</text><text x="306" y="192" textAnchor="end">9 seconds</text></g></svg>],
    ['Listen for one slow rhythm', 'A loose crowd stays flat. When a hump climbs past the dashed line, that’s the alarm.', 'bg-alarm text-white',
      <svg key="c" viewBox="0 0 320 200" className="w-full overflow-visible" role="img" aria-label="Festival crowd rhythm: flat while loose, a tall hump at slow rhythms in the last five minutes">{curve && <><path d={curve.loose} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" /><path d={`M8 ${curve.line}H312`} stroke="#ffd84d" strokeWidth="2.5" strokeDasharray="7 7" />{on && <motion.path d={curve.packed} fill="none" stroke="#fff" strokeWidth="6" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={loop} />}</>}<g fontSize="11" fontWeight="700" fill="#fff"><text x="12" y="192">quick</text><text x="308" y="192" textAnchor="end">slow</text></g></svg>],
  ] as const;
  return (
    <section id="how" data-mood="how" className="band relative">
      <div ref={ref} className="pad relative">
        <Rise className="m-0 mb-16 max-w-[13ch]" text="It listens to how a crowd moves." />
        <div ref={pile}>{cards.map(([t, d, look, art], i) => <Sheet key={t} i={i} p={scrollYProgress} look={look} title={t} text={d}>{art}</Sheet>)}</div>
      </div>
    </section>
  );
}

/** Three big sheets. Each slides over the last one, which leans back to make room. */
function Sheet({ i, p, look, title, text, children }: { i: number; p: MotionValue<number>; look: string; title: string; text: string; children: React.ReactNode }) {
  const less = useStill(), when = [i / 2, Math.min(1, (i + 1) / 2 + 0.001)], scale = useTransform(p, when, [1, i < 2 ? 0.9 : 1]), rotateX = useTransform(p, when, [0, i < 2 ? -8 : 0]);
  return (
    <div className={`lg:sticky lg:top-[13svh] ${i < 2 ? 'mb-6 lg:mb-[24svh]' : ''}`}>
      <motion.div className={`${look} grid items-center gap-8 rounded-[2.5rem] p-7 shadow-[0_-30px_80px_-30px_rgb(0_0_0/.7)] sm:p-12 lg:min-h-[68svh] lg:grid-cols-[1fr_1.25fr] lg:gap-16 lg:p-16`} style={less ? {} : { scale, rotateX, transformPerspective: 1600, transformOrigin: '50% 0%' }}>
        <div className="max-lg:order-2"><h3 className="m-0 text-[clamp(1.9rem,4vw,4rem)]">{title}</h3><p className="mt-5 mb-0 max-w-[34ch] text-[clamp(1.1rem,1.5vw,1.4rem)]">{text}</p></div>
        <Tilt max={6}>{children}</Tilt>
      </motion.div>
    </div>
  );
}
