'use client';
import { useEffect } from 'react';
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react';
import { RULE } from '@/lib/engine/detector.js';
import { fit } from '@/lib/video';

export type Verdict = { level: string; progress?: number; ratio?: number; period?: number; P?: Float64Array; w?: Float64Array; peak?: number; t?: number };
const TAU = Math.PI * 2, RED = '#ff7aa8';
/** The room's light follows the verdict. */
export const ROOM: Record<string, string> = { listening: '#58c7b4', calm: '#4fdda0', rising: '#ff9226', alarm: '#ff5c93', camera: '#a9bdb5' };
export const FACE: Record<string, { word: string; bg: string; fg: string }> = {
  listening: { word: 'Listening', bg: '#0f4a3a', fg: '#ffffff' }, calm: { word: 'Calm', bg: '#0a7f51', fg: '#fff' }, rising: { word: 'Rising', bg: '#ff9226', fg: '#06382b' }, alarm: { word: 'Alarm', bg: '#e0105a', fg: '#fff' }, camera: { word: 'Can’t judge', bg: '#5b6b66', fg: '#fff' },
};
export const explain = (r: Verdict) => r.level === 'listening' ? 'It needs a minute of crowd time before it can judge.' : r.level === 'camera' ? 'Everything moves together, so this could be the camera.' : r.level === 'calm' ? 'No slow rhythm stands out.' : r.level === 'rising' ? `A slow rhythm is building: ${r.ratio!.toFixed(1)}× the background. The alarm sounds at ${RULE.alarm}×.` : `The crowd is moving as one. A rhythm of ${r.period!.toFixed(0)} seconds stands ${r.ratio!.toFixed(0)}× above the background.`;

export function drawSpec(cv: HTMLCanvasElement | null, r: Verdict | null) {
  if (!cv?.clientWidth) return; const [g, w, h] = fit(cv), B = h - 24, top = 6, X = (v: number) => 4 + (1 - Math.log(v / 0.14) / Math.log(3 / 0.14)) * (w - 8);
  g.font = `600 13px ${getComputedStyle(document.body).fontFamily}`; g.fillStyle = 'rgba(255,216,77,.17)'; g.beginPath(); g.roundRect(X(RULE.slow[1]), top, X(RULE.slow[0]) - X(RULE.slow[1]), B - top, 10); g.fill();
  g.fillStyle = '#bfd3ca'; g.textAlign = 'center'; for (const p of [3, 5, 10, 20, 40]) g.fillText(`${p} s`, Math.min(w - 14, Math.max(14, X(TAU / p))), B + 18);
  if (!r?.P || !r.w) return;
  const bg = r.P[r.peak!] / r.ratio!, max = Math.max(8, r.ratio! * 1.1), y = (p: number) => B - (Math.sqrt(p / bg) / Math.sqrt(max)) * (B - top);
  g.strokeStyle = RED; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(X(RULE.slow[1]), y(RULE.alarm * bg)); g.lineTo(X(RULE.slow[0]), y(RULE.alarm * bg)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath(); let on = false;
  for (let i = 0; i < r.w.length; i++) { if (r.w[i] < 0.13 || r.w[i] > 3) continue; const x = X(r.w[i]), v = Math.max(top, y(r.P[i])); on ? g.lineTo(x, v) : g.moveTo(x, v); on = true; } g.stroke();
}

const scale = (r: number) => Math.min(1, Math.max(0, Math.log(Math.max(1, r)) / Math.log(60))); // 1× to 60×, evenly spread
/** How loud the rhythm is, on one line, with the alarm level marked. */
function Meter({ v }: { v: Verdict }) {
  const wait = v.level === 'listening', x = useSpring(0, { stiffness: 90, damping: 17 }), w = useTransform(x, (q) => `${(q * 100).toFixed(1)}%`), to = wait ? Math.min(1, v.progress ?? 0) : scale(v.ratio ?? 1);
  useEffect(() => { x.set(to); }, [to]);
  return <div className="relative mt-4 h-2 rounded-full bg-current/25" aria-hidden><motion.div className="h-full rounded-full bg-current" style={{ width: w }} />{!wait && <span className="absolute -top-1.5 h-5 w-1 rounded-full bg-current" style={{ left: `${scale(RULE.alarm) * 100}%` }} />}</div>;
}
/** The one thing to look at: a single word, in the colour of the danger. */
export function Answer({ v, title, text }: { v: Verdict; title?: string; text?: string }) {
  const f = FACE[v.level];
  return (
    <motion.div className="relative isolate flex h-full flex-col justify-between overflow-hidden rounded-3xl p-6" initial={false} animate={{ backgroundColor: f.bg, color: f.fg, boxShadow: `inset 0 1px 0 rgb(255 255 255 / .4), 0 24px 70px -18px ${v.level === 'listening' ? 'rgb(0 0 0 / .6)' : f.bg}` }} transition={{ duration: 0.25, color: { duration: 0 } }}>
      {/* one lasting element, so screen readers announce every change of verdict */}
      <p role="status" className="vh">{title ?? f.word}</p>
      <AnimatePresence mode="popLayout" initial={false}><motion.p key={title ?? v.level} aria-hidden className="t-huge m-0" initial={{ y: 40, opacity: 0, rotateX: -60 }} animate={{ y: 0, opacity: 1, rotateX: 0 }} exit={{ y: -32, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }}>{title ?? f.word}</motion.p></AnimatePresence>
      <div><p className="m-0 mt-2 min-h-[2lh] font-semibold">{text ?? explain(v)}</p>{!title && <Meter v={v} />}</div>
    </motion.div>
  );
}

/** First-visit pointers, one at a time. */
export function Tip({ n, step, next, end, title, text, className }: { n: number; step: number; next: () => void; end: () => void; title: string; text: string; className: string }) {
  return (
    <AnimatePresence>{step === n && (
      <motion.div role="dialog" aria-label={title} className={`absolute z-20 w-[min(20rem,84vw)] rounded-[1.4rem] bg-white p-5 text-deep shadow-[0_30px_70px_-10px_rgb(0_0_0/.8)] ${className}`} initial={{ opacity: 0, scale: 0.8, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 330, damping: 22 }}>
        <p className="m-0 text-lg font-bold">{title}</p><p className="mt-1 mb-4">{text}</p>
        <div className="flex items-center justify-between"><button className="cursor-pointer rounded-full bg-transparent px-2 py-2 font-semibold text-deep hover:underline" onClick={end}>Skip</button><button className="btn go min-h-11 px-5" onClick={next}>{n < 3 ? 'Next' : 'Got it'}</button></div>
      </motion.div>)}</AnimatePresence>
  );
}
