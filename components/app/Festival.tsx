'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { assess } from '@/lib/engine/detector.js';
import { asset, fit } from '@/lib/video';
import { hasWebGL } from '@/lib/webgl';
import { Cell, Floor, shove } from './Bento';
import { Answer, FACE } from './ui';

const Landscape = dynamic(() => import('./Landscape'), { ssr: false });

type R = { ratio: number; level: string };
const TONES: Record<string, string> = { calm: '#4fdda0', rising: '#ff9226', alarm: '#ff2e74', camera: '#a9bdb5' };
const TAU = Math.PI * 2, P0 = 2.1, P1 = 40, mm = (t: number) => { const s = Math.round(-t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** The published measurements of a real festival, played through the same alarm. */
export function Festival({ active, dir, onLevel }: { active: boolean; dir: number; onLevel: (l: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), store = useRef<any>(null), raf = useRef(0);
  const [pos, setPos] = useState(0), [data, setData] = useState<any>(null), [playing, setPlaying] = useState(false), [failed, setFailed] = useState(false);
  const started = useRef(false), heatBox = useRef<HTMLDivElement>(null), [gl, setGl] = useState<boolean | null>(null), [tip, setTip] = useState('');
  useEffect(() => setGl(hasWebGL()), []);

  useEffect(() => {
    fetch(asset('festival2023.json')).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((d) => {
      const res: R[] = d.log10P.map((c: number[]) => assess(d.w, c.map((x) => 10 ** x) as any));
      const first = res.findIndex((_, i) => i + 6 <= res.length && res.slice(i, i + 6).every((r) => r.level === 'alarm'));
      const n = res.length, rows = 70, im = new ImageData(n, rows), stops = [[4, 40, 31], [16, 132, 92], [255, 146, 38], [255, 244, 214]];
      for (let i = 0; i < n; i++) for (let y = 0; y < rows; y++) {
        const p = Math.exp(Math.log(P0) + ((y + 0.5) / rows) * Math.log(P1 / P0)), k = (TAU / p - d.w[0]) / (d.w[1] - d.w[0]), a = Math.max(0, Math.min(d.w.length - 2, k | 0)), u = Math.min(1, Math.max(0, k - a));
        const v = 2.999 * Math.min(1, Math.max(0, (d.log10P[i][a] * (1 - u) + d.log10P[i][a + 1] * u + 5.4) / 2.2)), q = v | 0, o = 4 * (y * n + i);
        for (let c = 0; c < 3; c++) im.data[o + c] = stops[q][c] + (stops[q + 1][c] - stops[q][c]) * (v - q); im.data[o + 3] = 255;
      }
      const heat = document.createElement('canvas'); heat.width = n; heat.height = rows; heat.getContext('2d')!.putImageData(im, 0, 0);
      const loose = res.filter((_, i) => d.density[i] < 3.5);
      store.current = { d, res }; heat.className = 'h-full w-full rounded-xl'; heatBox.current?.replaceChildren(heat); setData({ first, n, loose: loose.length, wrong: loose.filter((r) => r.level === 'alarm').length }); setPos(0);
    }).catch(() => setFailed(true));
    return () => cancelAnimationFrame(raf.current);
  }, []);

  useEffect(() => { // the strip under the landscape: how full the plaza was, and what the alarm said
    if (!data || !active) return;
    const draw = () => { if (!cv.current?.clientWidth) return;
      const { d, res } = store.current, [g, w, h] = fit(cv.current!), n = res.length, L = 48, Wd = w - L - 8, X = (i: number) => L + (i / (n - 1)) * Wd, B = h - 24, y = (v: number) => B - (B - 20) * ((v - 2) / 4.6);
      g.font = `600 13px ${getComputedStyle(document.body).fontFamily}`; g.textBaseline = 'middle';
      for (let i = 0; i < n; i += 3) { g.fillStyle = i <= pos ? TONES[res[i].level] : 'rgba(255,246,238,.16)'; g.beginPath(); g.roundRect(X(i), y(d.density[i]), Math.max(2, (Wd / n) * 3 - 1.5), B - y(d.density[i]), 2); g.fill(); }
      g.fillStyle = '#bfd3ca'; g.textAlign = 'right'; for (const v of [2, 4, 6]) g.fillText(String(v), L - 10, y(v)); g.textAlign = 'center'; for (const m of w < 560 ? [40, 20] : [50, 40, 30, 20, 10]) g.fillText(`${m} min before`, X(d.t.findIndex((t: number) => t >= -m * 60)), h - 8); g.textAlign = 'right'; g.fillText('opening', w - 8, h - 8); g.textAlign = 'left';
      g.fillStyle = '#fff6ee'; g.beginPath(); g.roundRect(X(pos) - 2, 0, 4, B + 4, 2); g.fill();
    };
    draw(); const ro = new ResizeObserver(draw); ro.observe(cv.current!); return () => ro.disconnect();
  }, [pos, data, active]);

  const stop = () => { cancelAnimationFrame(raf.current); setPlaying(false); };
  const play = (from = pos) => {
    cancelAnimationFrame(raf.current); const p0 = from >= data.n - 1 ? 0 : from, t0 = performance.now(); setPlaying(true);
    // a frame's time can be slightly earlier than t0, so never count backwards
    const tick = (now: number) => { const i = Math.min(data.n - 1, Math.round(p0 + (Math.max(0, now - t0) / 1000) * 26)); setPos(i); if (i >= data.n - 1) setPlaying(false); else raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => { if (!active) return stop(); if (data && !started.current) { started.current = true; matchMedia('(prefers-reduced-motion: reduce)').matches ? setPos(data.n - 1) : play(0); } }, [active, !!data]);

  const r: any = store.current?.res[pos] ?? { ratio: 1, level: 'calm' }, d = store.current?.d;
  useEffect(() => { if (active) onLevel(r.level); }, [r.level, active]);
  const Big = ({ k, v }: { k: string; v: string }) => <div><p className="t-num m-0">{v}</p><p className="t-label m-0 mt-1">{k}</p></div>;
  const drag = (e: React.PointerEvent) => { const b = cv.current!.getBoundingClientRect(); stop(); setPos(Math.round(Math.min(1, Math.max(0, (e.clientX - b.left - 48) / (b.width - 56))) * (data.n - 1))); };

  const scrub = (i: number) => { stop(); setPos(i); };

  return (
    <Floor active={active} dir={dir} sync={false} className="lg:grid-rows-[auto_auto_auto_1fr]">
      <Cell className="lg:col-span-8 lg:row-span-4" tilt={0} pad={false}>
        <div className="flex h-full flex-col p-6 lg:min-h-[calc(100svh-7rem)]">
          <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2"><div><p className="t-title m-0">55 minutes of a real crowd</p><p className="m-0 max-w-[60ch] text-soft">Pamplona, 2023, as the plaza filled. Researchers measured it. When a hill breaks through the surface, our alarm sounds.</p></div></div>
          <div className="relative min-h-[18rem] flex-1 max-lg:h-[22rem] max-lg:flex-none" data-cursor="Drag">
            {data && gl && <div className="absolute inset-x-[-1rem] inset-y-0"><Landscape d={store.current.d} res={store.current.res} pos={pos} live={active} onScrub={scrub} onTip={setTip} /></div>}
            <div ref={heatBox} className={gl === false ? 'absolute inset-0 py-4' : 'hidden'} role="img" aria-label="How strongly the crowd moves at each rhythm over time" />
            <p className="t-label pointer-events-none absolute right-0 bottom-0 m-0 min-h-5" aria-hidden>{tip}</p>
          </div>
          <p className="t-label m-0 mt-2">People per m², coloured by the alarm</p>
          <canvas ref={cv} data-cursor="Drag" className="mt-1 block h-32 w-full cursor-ew-resize touch-pan-y" role="slider" tabIndex={0} aria-label="Festival timeline" aria-valuemin={0} aria-valuemax={(data?.n ?? 1) - 1} aria-valuenow={pos} aria-valuetext={d ? `${mm(d.t[pos])} before opening, ${FACE[r.level].word}` : ''}
            onPointerDown={(e) => { if (data) { e.currentTarget.setPointerCapture(e.pointerId); drag(e); } }} onPointerMove={(e) => { if (data && e.buttons) drag(e); }}
            onKeyDown={(e) => { const s = ({ ArrowRight: 1, ArrowLeft: -1, PageUp: 20, PageDown: -20, Home: -1e4, End: 1e4 } as any)[e.key]; if (s && data) { e.preventDefault(); stop(); setPos((q) => Math.max(0, Math.min(data.n - 1, q + s))); } }} />
        </div>
      </Cell>
      <Cell className="lg:col-span-4" glass={false} pad={false} tilt={7}><Answer v={r} text={r.level === 'alarm' ? `The crowd is moving as one, ${r.ratio.toFixed(1)}× above the background.` : undefined} /></Cell>
      <div className="grid grid-cols-2 gap-4 lg:col-span-4"><Cell tilt={9}><Big k="until the opening" v={d ? mm(d.t[pos]) : '–'} /></Cell><Cell tilt={9}><Big k="people per m²" v={d ? d.density[pos].toFixed(1) : '–'} /></Cell></div>
      <div className="grid grid-cols-2 gap-4 lg:col-span-4"><motion.button className="btn go min-h-14" disabled={!data} whileTap={{ scale: 0.94 }} onClick={() => (playing ? stop() : play())}>{playing ? 'Pause' : 'Play'}</motion.button><motion.button className="btn min-h-14" disabled={!data} whileTap={{ scale: 0.94 }} onClick={(e) => { stop(); setPos(data.first); shove(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2); }}>First alarm</motion.button></div>
      <Cell className="lg:col-span-4" tilt={5}><div className="flex h-full flex-col justify-between gap-4"><p className="t-title m-0">What it found</p><p className="m-0 text-[1.25rem] leading-[1.75rem] font-semibold">{failed ? 'The festival data didn’t load. Reload the page to try again.' : data ? `The first lasting alarm comes ${mm(d.t[data.first])} before the opening, at ${d.density[data.first].toFixed(1)} people per m². Below 3.5, it went off in ${data.wrong} of ${data.loose} readings.` : 'Loading the festival.'}</p></div></Cell>
    </Floor>
  );
}
