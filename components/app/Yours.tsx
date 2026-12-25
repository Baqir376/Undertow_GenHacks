'use client';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Detector, RULE } from '@/lib/engine/detector.js';
import { asset, motionOf } from '@/lib/video';
import { Drift } from '@/lib/drift';
import { Cell, Floor, shove } from './Bento';
import { Patches } from './Patches';
import { Answer, ROOM, drawSpec, explain, type Verdict } from './ui';

type State = { v: Verdict; title?: string; text: string };

/** Runs the alarm over a video file. Everything happens in this browser tab. */
export function Yours({ active, dir, onLevel }: { active: boolean; dir: number; onLevel: (l: string) => void }) {
  const spec = useRef<HTMLCanvasElement>(null), bar = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), job = useRef<AbortController | null>(null), last = useRef<Verdict | null>(null), drift = useRef<Drift | null>(null), url = useRef('');
  const [st, setSt] = useState<State | null>(null), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [name, setName] = useState('');
  useEffect(() => { if (active) { onLevel(st?.v.level ?? 'listening'); requestAnimationFrame(() => drawSpec(spec.current, last.current)); } }, [active, st?.v.level]);
  useEffect(() => () => { job.current?.abort(); URL.revokeObjectURL(url.current); }, []);

  async function check(get?: File | (() => Promise<File>)) {
    if (!get) return; job.current?.abort(); const me = (job.current = new AbortController()), live = () => job.current === me, idle: Verdict = { level: 'listening', progress: 0 };
    last.current = null; drift.current = new Drift(); setBusy(true); setName(''); setSt({ v: idle, title: 'Reading', text: 'Opening the video.' });
    try {
      const f = typeof get === 'function' ? await get() : get; if (!live()) return;
      const el = video.current!; URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(f); setName(f.name); el.src = url.current;
      await new Promise<void>((ok, bad) => { el.onloadeddata = () => ok(); el.onerror = () => bad(new Error('This browser can’t play that file. Try an MP4.')); });
      const FPS = 5, det: any = new Detector({ fps: FPS });
      if (!isFinite(el.duration)) throw new Error('This file doesn’t say how long it is. Try saving it as an MP4.');
      if (el.duration < det.minSec + 1) throw new Error(`This clip is ${Math.round(el.duration)} seconds long. Undertow needs at least 60, because one slow sway can take 20 or more.`);
      let alarmAt = 0, worst: any = null, cam = 0, judged = 0; const rank: any = { calm: 0, camera: 1, rising: 2, alarm: 3 };
      for await (const m of motionOf(el, FPS, 320, me.signal)) {
        drift.current!.push(m.v); const before = det.last, r = det.push(m.v); if (bar.current) bar.current.style.transform = `scaleX(${(m.i + 1) / m.n})`;
        if (r === before) continue; if (r.level === 'listening') { setSt({ v: r, text: explain(r) }); continue; } judged++; if (r.level === 'camera') cam++; if (r.level === 'alarm') alarmAt ||= r.t;
        if (!worst || rank[r.level] > rank[worst.level] || (r.level === worst.level && r.ratio > worst.ratio)) worst = r;
        last.current = r; setSt({ v: r, text: explain(r) }); drawSpec(spec.current, r);
      }
      if (!live()) return; if (me.signal.aborted) return setSt({ v: idle, title: 'Stopped', text: 'Choose a video to start again.' });
      if (!worst) throw new Error('There wasn’t enough usable video to judge.');
      last.current = worst; drawSpec(spec.current, worst);
      setSt({ v: worst, text: worst.level === 'alarm' ? `The crowd moved as one. A rhythm of ${worst.period.toFixed(0)} seconds reached ${worst.ratio.toFixed(1)}× the background. The alarm first went off ${Math.round(alarmAt)} seconds in.` : worst.level === 'rising' ? `A slow rhythm reached ${worst.ratio.toFixed(1)}× the background, below the alarm level of ${RULE.alarm}×.` : cam > judged / 2 ? 'Everything in the picture moved together, so this could be the camera. Use a fixed one.' : 'No slow rhythm stood out in this video.' });
    } catch (e: any) { if (live()) setSt({ v: idle, title: 'Not checked', text: e.message }); }
    finally { if (live()) setBusy(false); }
  }
  const sample = (k: string) => check(async () => { const r = await fetch(asset(`sample-${k}.mp4`)); if (!r.ok) throw new Error('The sample didn’t load. Check your connection and try again.'); return new File([await r.blob()], `Simulated ${k} crowd`, { type: 'video/mp4' }); });

  const tone = ROOM[st?.v.level ?? 'listening'];
  return (
    <Floor active={active} dir={dir} sync={false} className="lg:grid-rows-[auto_auto_1fr]">
      <Cell className="lg:col-span-8 lg:row-span-3" pad={false} tilt={name ? 0 : 3}>
        <div className={`flex h-full flex-col gap-4 p-4 ${name ? '' : 'lg:min-h-[calc(100svh-7rem)]'}`}>
          <motion.label animate={{ scale: over ? 0.97 : 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }} className={`group relative grid flex-1 cursor-pointer place-items-center overflow-hidden rounded-2xl p-8 text-center transition-colors focus-within:outline-3 focus-within:outline-offset-4 focus-within:outline-butter ${over ? 'bg-butter/25' : 'hover:bg-ink/6'} ${name ? 'min-h-24' : 'min-h-[24rem]'}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); shove(e.clientX, e.clientY); check(e.dataTransfer.files[0]); }}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden><rect x="0.3" y="0.3" width="99.4" height="99.4" rx="2" fill="none" stroke="#fff6ee" strokeOpacity=".4" strokeWidth="2" strokeDasharray="10 9" vectorEffect="non-scaling-stroke" /></svg>
            <span className="relative">{!name && <span className="mx-auto mb-10 flex h-40 w-fit items-end gap-2" aria-hidden>{[62, 88, 70, 100, 78, 94, 66].map((h, k) => <motion.span key={k} className={`w-6 rounded-full ${k === 3 ? 'bg-pink' : 'bg-ink'}`} style={{ height: `${h}%`, transformOrigin: '50% 100%' }} animate={over ? { skewX: [0, -14, 0, 14, 0] } : { skewX: 0 }} transition={over ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', stiffness: 200, damping: 12 }} />)}</span>}
              <span className={name ? 't-title block' : 't-huge block'}>{name ? 'Check another video' : 'Drop a crowd video here'}</span>{!name && <span className="mt-4 block text-xl text-soft">or click to choose one. It stays on your computer.</span>}</span>
            <input id="file" type="file" accept="video/*" className="vh" onChange={(e) => { check(e.target.files?.[0]); e.target.value = ''; }} />
          </motion.label>
          <div className={`relative overflow-hidden rounded-2xl bg-night ${name ? '' : 'hidden'}`}><video ref={video} muted playsInline preload="auto" className="mx-auto block max-h-[calc(100svh-18rem)] min-h-64 w-full object-contain" /><p className="glass absolute top-4 left-4 m-0 max-w-[80%] truncate rounded-full px-4 py-2 font-semibold">{name}</p>{busy && <div className="absolute inset-x-0 bottom-0 h-2 bg-white/20"><div ref={bar} className="h-full origin-left bg-butter" style={{ transform: 'scaleX(0)' }} /></div>}</div>
        </div>
      </Cell>
      <div id="result" data-busy={busy} className={st ? 'grid content-start gap-4 lg:col-span-4' : 'hidden'}>{st && <Answer v={st.v} title={st.title} text={st.text} />}<Cell className={name ? 'lg:h-[22rem]' : 'hidden'}><Patches drift={drift} live={active && !!name} tone={tone} /></Cell><Cell className={last.current ? '' : 'hidden'}><p className="t-title m-0 mb-1">Rhythms it hears</p><canvas ref={spec} className="h-32 w-full" role="img" aria-label="Movement at each rhythm in this video" /></Cell>{busy && <button className="btn" onClick={() => job.current?.abort()}>Stop</button>}</div>
      <Cell className="lg:col-span-4" tilt={6}><p className="t-title m-0 mb-1">No video handy?</p><p className="m-0 mb-4 text-soft">Try one of these. Both are recordings of our simulated crowd.</p><div className="grid grid-cols-2 gap-2"><button className="btn min-h-14 px-3" disabled={busy} onClick={() => sample('packed')}>Packed</button><button className="btn min-h-14 px-3" disabled={busy} onClick={() => sample('calm')}>Calm</button></div></Cell>
      <Cell className="lg:col-span-4" tilt={6}><p className="t-title m-0 mb-4">What works best</p><ul className="m-0 grid list-none gap-0 p-0 [&>li]:border-t [&>li]:border-white/15 [&>li]:py-4"><li>A camera that doesn’t move</li><li>Looking down on the crowd</li><li>At least 60 seconds</li></ul></Cell>
    </Floor>
  );
}
