'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';
import type { Drift } from '@/lib/drift';
import { fit } from '@/lib/video';

/**
 * The forty patches Undertow measures, each drawing the path it has drifted along. In a loose crowd they
 * scribble. As it packs in, they all start to draw the same loop. Point at one to compare it with the rest.
 */
export function Patches({ drift, live, tone, cm }: { drift: React.RefObject<Drift | null>; live: boolean; tone: string; cm?: number }) {
  const cv = useRef<HTMLCanvasElement>(null), hot = useRef(-1), ink = useRef(tone), n = useSpring(0, { stiffness: 60, damping: 18 }), shown = useTransform(n, (v) => `${Math.round(v * 100)}%`), [tip, setTip] = useState(''); ink.current = tone;
  useEffect(() => {
    if (!live) return; let raf = 0, last = 0, size = 6, bend = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw); if (t - last < 32 || !cv.current?.clientWidth) return; last = t; const d = drift.current, [g, w, h] = fit(cv.current), cw = w / 8, ch = h / 5, paths = d?.paths ?? [], len = paths.length; if (++bend % 8 === 0) n.set(len > 15 ? d!.together : 0);
      size += (Math.max(5, (d?.reach ?? 0) * 1.55) - size) * 0.06; const k = (Math.min(cw, ch) * 0.62) / size, H = hot.current, now = paths[len - 1]; g.lineCap = g.lineJoin = 'round';
      for (let b = 0; b < 40; b++) {
        const cx = ((b % 8) + 0.5) * cw, cy = ((b >> 3) + 0.5) * ch, on = b === H, dim = H >= 0 && !on ? 0.4 : 1; g.strokeStyle = `rgba(255,246,238,${on ? 0.6 : 0.07})`; g.lineWidth = 1; g.beginPath(); g.roundRect(cx - cw / 2 + 2, cy - ch / 2 + 2, cw - 4, ch - 4, 8); g.stroke();
        if (len < 3) continue; const lim = (v: number, m: number) => m * Math.tanh(v / m), X = (i: number) => cx + lim(paths[i][2 * b] * k, cw * 0.44), Y = (i: number) => cy + lim(paths[i][2 * b + 1] * k, ch * 0.44);
        for (let s = 0; s < 5; s++) { const a = Math.floor((s / 5) * (len - 1)), z = Math.floor(((s + 1) / 5) * (len - 1)); g.strokeStyle = ink.current; g.globalAlpha = (0.1 + 0.9 * ((s + 1) / 5) ** 1.6) * dim; g.lineWidth = 1.2 + 2 * ((s + 1) / 5); g.beginPath(); g.moveTo(X(a), Y(a)); for (let i = a + 1; i <= z; i++) g.lineTo(X(i), Y(i)); g.stroke(); } // older parts fade out
        const p = Math.max(0, len - 5); g.globalAlpha = dim; g.strokeStyle = '#fff6ee'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(p), Y(p)); for (let i = p + 1; i < len; i++) g.lineTo(X(i), Y(i)); g.stroke(); g.globalAlpha = 1;
      }
      if (H >= 0 && now && bend % 6 === 0) { const x = now[2 * H], y = now[2 * H + 1], far = Math.hypot(x, y) * (cm ?? 1), way = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'; setTip(`Patch ${H + 1}: ${far.toFixed(0)} ${cm ? 'cm' : 'px'} ${way}`); }
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [live, cm]);
  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-4"><div><p className="t-title m-0">Forty patches, one crowd</p><p className="t-label m-0">{tip || 'Each line is where that patch has drifted'}</p></div><div className="text-right"><motion.p className="t-num m-0">{shown}</motion.p><p className="t-label m-0">moving together</p></div></div>
      <canvas ref={cv} className="min-h-0 w-full flex-1 max-lg:aspect-[8/5] max-lg:flex-none" data-cursor="Compare" role="img" aria-label="Forty patches of the picture, each drawing the path it has drifted along" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); hot.current = Math.min(39, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * 5) * 8 + Math.floor(((e.clientX - r.left) / r.width) * 8))); }} onPointerLeave={() => { hot.current = -1; setTip(''); }} />
    </div>
  );
}
