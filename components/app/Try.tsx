'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Detector } from '@/lib/engine/detector.js';
import { FlowMeter, toGray } from '@/lib/engine/flow.js';
import { AREA, CrowdSim, MODES, rng } from '@/lib/engine/sim.js';
import { hasWebGL } from '@/lib/webgl';
import { Drift } from '@/lib/drift';
import { Cell, Floor, shove } from './Bento';
import { Patches } from './Patches';
import { Answer, FACE, ROOM, Tip, drawSpec, type Verdict } from './ui';

const Diorama = dynamic(() => import('./Diorama'), { ssr: false });
const TAU = Math.PI * 2;
const SCENES = [['Packed tight', 6, 'none'], ['Room to move', 2, 'none'], ['Jumping fans', 3, 'jump'], ['Shaky camera', 3, 'camera']] as const;

/** A little picture of each crowd, as people standing in a row, so the choice is obvious before reading it. */
function Icon({ d, m, live }: { d: number; m: string; live: boolean }) {
  const n = d > 4 ? 8 : d > 2 ? 5 : 3, w = d > 4 ? 4.6 : 5.4, gap = 44 / n;
  return <motion.svg viewBox="0 0 44 30" className="h-8 w-12 shrink-0 overflow-visible" fill="currentColor" aria-hidden animate={{ rotate: m === 'camera' && live ? [-7, 7, -7] : m === 'camera' ? -7 : 0 }} transition={m === 'camera' && live ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}>{Array.from({ length: n }, (_, i) => { const h = 19 + 9 * ((i * 0.618 + 0.3) % 1); return <motion.rect key={i} x={i * gap + (gap - w) / 2} y={30 - h} width={w} height={h} rx={w / 2} style={{ transformOrigin: `${i * gap + gap / 2}px 30px` }} animate={!live ? { y: m === 'jump' && i % 2 ? -5 : 0, skewX: 0 } : m === 'jump' ? { y: [0, -6, 0] } : d > 4 ? { skewX: [0, -10, 0, 10, 0] } : { y: 0 }} transition={live && (m === 'jump' || d > 4) ? { duration: m === 'jump' ? 0.5 : 3, repeat: Infinity, ease: 'easeInOut', delay: m === 'jump' ? i * 0.05 : 0 } : { duration: 0.3 }} />; })}</motion.svg>;
}

export function Try({ onLevel, step, next, end, active, dir }: { dir: number; onLevel: (l: string) => void; step: number; next: () => void; end: () => void; active: boolean }) {
  const cam = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), spec = useRef<HTMLCanvasElement>(null), api = useRef<any>(null), drift = useRef<Drift | null>(null), sim = useRef<any>(null), want = useRef({ d: 6, m: 'none', sp: 10 }), level = useRef('listening'), live = useRef(active);
  const [dens, setDens] = useState(6), [mode, setMode] = useState('none'), [speed, setSpeed] = useState(10), [view, setView] = useState<'3d' | 'cam'>('3d'), [gl, setGl] = useState<boolean | null>(null), [v, setV] = useState<Verdict>({ level: 'listening', progress: 0 }), [tries, setTries] = useState<{ id: number; what: string; level: string; fooled: boolean }[]>([]), [up, setUp] = useState(false);
  useEffect(() => { const ok = hasWebGL(); setGl(ok); if (!ok) setView('cam'); }, []);
  useEffect(() => { level.current = v.level; if (active) onLevel(v.level); }, [v.level, active]);
  useEffect(() => { live.current = active; api.current?.wake(); if (active) requestAnimationFrame(() => drawSpec(spec.current, api.current?.last())); }, [active]);

  useEffect(() => {
    const cv = cam.current!, g = cv.getContext('2d', { willReadFrequently: true })!, FPS = 5, W = 240, H = 150, small = document.createElement('canvas'); small.width = W; small.height = H;
    const sg = small.getContext('2d', { willReadFrequently: true })!, s: any = new CrowdSim(7, want.current.d), noise = rng(4).g, S = cv.width / AREA.w; sim.current = s; s.mode = want.current.m; // a choice made before the simulation was ready still counts
    const heads = ['#ffffff', '#ffe3e6', '#ffd9b0', '#f4f1ff', '#e0105a', '#c58a5c', '#fff6df', '#ffd84d'].map((c) => { const o = document.createElement('canvas'); o.width = o.height = 18; const q = o.getContext('2d', { willReadFrequently: true })!; q.fillStyle = 'rgba(2,26,20,.45)'; q.beginPath(); q.arc(9.5, 11, 7, 0, TAU); q.fill(); q.fillStyle = c; q.beginPath(); q.arc(9, 8.5, 7, 0, TAU); q.fill(); return o; });
    let meter: any, det: any, prev = 0, acc = 0, k = 0, raf = 0, logged = false, sp = want.current.sp, id = 0;
    // the alarm's own small picture; the big one is only drawn while someone is looking at it
    const tiny = heads.map((h) => { const o = document.createElement('canvas'); o.width = o.height = 9; const q = o.getContext('2d', { willReadFrequently: true })!; q.imageSmoothingQuality = 'high'; q.drawImage(h, 0, 0, 9, 9); return o; }), Z = W / AREA.w;
    const shoot = () => { sg.fillStyle = '#0a4434'; sg.fillRect(0, 0, W, H); s.each((x: number, y: number, p: any) => sg.drawImage(tiny[(p.shade * tiny.length) | 0], x * Z - 2.25, y * Z - 2.25, 4.5, 4.5)); };
    const paint = () => { if (cv.hidden) return; g.fillStyle = '#0a4434'; g.fillRect(0, 0, cv.width, cv.height); s.each((x: number, y: number, p: any) => g.drawImage(heads[(p.shade * heads.length) | 0], x * S - 9, y * S - 9)); };
    const reset = () => { meter = new FlowMeter(W, H, { fps: FPS }); det = new Detector({ fps: FPS }); drift.current = new Drift(40, FPS); logged = false; setV(det.last); drawSpec(spec.current, null); };
    const sample = () => {
      shoot(); const gray = toGray(sg.getImageData(0, 0, W, H).data, new Float32Array(W * H)); for (let i = 0; i < gray.length; i++) gray[i] += 3 * noise();
      const m = meter.push(gray); if (!m) return; drift.current!.push(m); const before = det.last, r = det.push(m); if (r === before) return; setV(r); drawSpec(spec.current, r);
      if (!logged && det.n >= 72 * FPS) { // let it settle past the first possible verdict, then score the attempt
        logged = true; const d = s.density, fooled = (d < 4 && r.level === 'alarm') || (d >= 5 && s.mode !== 'camera' && r.level !== 'alarm');
        setTries((t) => [{ id: ++id, what: `${(MODES as any)[s.mode]}, ${d.toFixed(1)}`, level: r.level, fooled }, ...t].slice(0, 4));
      }
    };
    const loop = (now: number) => {
      raf = 0; if (!live.current || document.hidden) return; acc = Math.min(acc + (Math.max(0, now - prev) / 1000) * sp, 2); const t0 = performance.now(), most = Math.min(120, Math.max(14, (now - prev) * 0.5)); // never more than half of each frame, so a slow computer keeps up as well as it can and never freezes
      prev = now; const dt = sp === 1 ? 1 / 30 : 1 / FPS; let drew = false;
      while (acc >= dt) { if (performance.now() - t0 > most) { acc = 0; break; } acc -= dt; s.step(dt); k += dt; drew = true; if (k >= 1 / FPS - 1e-6) { k = 0; sample(); } } if (drew) paint(); /* once per frame: only the last picture is ever seen */ raf = requestAnimationFrame(loop);
    };
    const wake = () => { if (live.current && !document.hidden && !raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
    document.addEventListener('visibilitychange', wake); const ro = new ResizeObserver(() => drawSpec(spec.current, det.last)); ro.observe(spec.current!);
    reset(); paint(); wake();
    api.current = { wake, last: () => det.last, set: (d: number, m: string) => { s.density = d; s.mode = m; reset(); }, speed: (n: number) => { sp = n; acc = 0; } };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', wake); };
  }, []);
  const set = (d: number, m: string) => { if (step === 1) next(); else if (step === 3) end(); setDens(d); setMode(m); want.current.d = d; want.current.m = m; api.current?.set(d, m); }, fooled = tries.filter((t) => t.fooled).length;

  return (
    <Floor active={active} dir={dir} sync={active && v.level === 'alarm'} className="lg:grid-rows-[auto_minmax(21rem,calc(100svh-22rem))_auto]">
      <Cell className="relative z-20 lg:col-span-5 lg:col-start-8 lg:row-start-1" glass={false} pad={false} clip={false} tilt={7}><Answer v={v} /><Tip n={3} step={step} next={next} end={end} className="top-[calc(100%+12px)] right-0" title="3. Read the answer" text="Green is calm, orange is rising, pink is the alarm. It needs a few seconds to decide." /></Cell>
      <Cell className="relative z-10 lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1" pad={false} tilt={0}>
        <div ref={box} className="relative h-[34rem] lg:h-full" data-cursor={view === '3d' && gl ? 'Turn' : undefined}>
          <canvas ref={cam} hidden={view === '3d' && up} width={960} height={600} className="absolute inset-0 h-full w-full bg-[#0a4434] object-contain [&[hidden]]:hidden" role="img" aria-label="The simulated crowd from above, exactly as the alarm sees it" />
          {gl && <div className={view === '3d' ? `absolute inset-0 transition-opacity duration-500 ${up ? '' : 'opacity-0'}` : 'hidden'}><Diorama sim={sim} level={level} live={active && view === '3d'} onUp={() => setUp(true)} /></div>}
          {gl && <div className="glass absolute top-4 left-4 flex w-fit rounded-full p-1" role="group" aria-label="View">{([['3d', '3D view'], ['cam', 'What the camera sees']] as const).map(([k, t]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} className={`snap relative isolate min-h-10 cursor-pointer rounded-full px-4 font-bold transition-colors ${view === k ? 'text-deep' : 'text-ink'}`}>{view === k && <motion.span layoutId="view" className="absolute inset-0 -z-10 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 380, damping: 26 }} />}{t}</button>)}</div>}
          <p className="t-label pointer-events-none absolute top-7 right-6 m-0 max-xl:hidden">Simulated crowd{view === '3d' && gl ? '. Drag to turn it.' : ''}</p>
        </div>
        <div className="absolute inset-x-4 bottom-4 z-10"><div className="glass grid grid-cols-2 gap-1 rounded-[1.75rem] p-1.5 xl:grid-cols-4" role="group" aria-label="Choose a crowd">
          {SCENES.map(([name, d, m]) => { const on = dens === d && mode === m; return (
            <motion.button key={name} aria-pressed={on} data-scene={name} onClick={(e) => { set(d, m); const r = e.currentTarget.getBoundingClientRect(); shove(r.left + r.width / 2, r.top + r.height / 2); }} className={`snap relative flex min-h-14 cursor-pointer items-center gap-2.5 rounded-[1.4rem] px-3 text-left font-bold transition-colors ${on ? 'text-deep' : 'text-ink hover:bg-ink/10'}`} whileTap={{ scale: 0.94 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
              {on && <motion.span layoutId="scene" className="absolute inset-0 rounded-[1.4rem] bg-ink shadow-[0_0_44px_-8px_var(--tone)]" transition={{ type: 'spring', stiffness: 300, damping: 24 }} />}<span className="relative"><Icon d={d} m={m} live={on} /></span><span className="relative leading-tight">{name}</span>
            </motion.button>); })}</div>
          <Tip n={1} step={step} next={next} end={end} className="bottom-[calc(100%+12px)] left-0" title="1. Pick a crowd" text="Start with any of these four. You can change the details later." />
        </div>
        <Tip n={2} step={step} next={next} end={end} className="top-20 left-4" title="2. Watch it move" text="Undertow only gets the camera’s picture. It isn’t told how many people there are." />
      </Cell>
      <Cell className="lg:col-span-5 lg:col-start-8 lg:row-start-2" tilt={4}><Patches drift={drift} live={active} tone={ROOM[v.level]} cm={(AREA.w / 240) * 100} /></Cell>
      <Cell className="lg:col-span-3" tilt={5}>
        <label htmlFor="density" className="flex h-full flex-col justify-between"><span className="t-title">People per m²</span><motion.output key={dens} className="t-huge num block py-2" initial={{ y: -10, scaleX: 1.12 }} animate={{ y: 0, scaleX: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} style={{ transformOrigin: '0 50%' }}>{dens.toFixed(1)}</motion.output>
          <input id="density" type="range" className="dens" min={1} max={7} step={0.5} value={dens} onChange={(e) => set(+e.target.value, mode)} /></label>
      </Cell>
      <Cell className="relative lg:col-span-4" tilt={5}><div className="flex h-full flex-col"><p className="t-title m-0">Rhythms it hears</p><p className="t-label m-0 mb-2">A hump above the dashed line is the warning</p><canvas ref={spec} className="min-h-28 w-full flex-1" role="img" aria-label="Movement at each rhythm. A hump above the red line is the warning sign." /></div></Cell>
      <Cell className="lg:col-span-5" tilt={2}>
        <div id="score" aria-live="polite"><p className="t-title m-0">{tries.length ? `You fooled it ${fooled} of ${tries.length} ${tries.length === 1 ? 'time' : 'times'}` : 'Can you make it get one wrong?'}</p>
          <div className="mt-2 flex flex-wrap gap-2">{!tries.length && <p className="m-0 text-soft">Every crowd you finish is scored here.</p>}<AnimatePresence initial={false}>{tries.map((t) => <motion.span layout key={t.id} className="rounded-full px-4 py-1.5 font-semibold" style={{ background: FACE[t.level].bg, color: FACE[t.level].fg }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}>{t.what}: {t.fooled ? 'fooled!' : FACE[t.level].word.toLowerCase()}</motion.span>)}</AnimatePresence></div></div>
        <p className="m-0 mt-6 mb-2 font-bold">More ways to fool it</p>
        <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0"><legend className="vh">What are they doing?</legend>{Object.entries(MODES).map(([k, name]) => <label key={k} className="chip"><input type="radio" name="mode" value={k} checked={mode === k} onChange={() => set(dens, k)} />{name}</label>)}</fieldset>
        <fieldset className="m-0 mt-2 flex flex-wrap gap-2 border-0 p-0"><legend className="vh">Speed</legend>{([[10, '10× faster'], [1, 'Real speed']] as const).map(([s, n]) => <label key={s} className="chip"><input type="radio" name="speed" checked={speed === s} onChange={() => { setSpeed(s); want.current.sp = s; api.current?.speed(s); }} />{n}</label>)}</fieldset>
      </Cell>
    </Floor>
  );
}
