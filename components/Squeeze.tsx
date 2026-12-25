'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { W, extra, squeeze, sway } from '@/lib/world';

type Man = { el: HTMLSpanElement; ch: string; born: number; open: number; x: number; off: number; v: number; seen: number };
const SLIM = 50, WIDE = 150;

/**
 * A word that behaves like a packed crowd. Letters share one row and give way to each other: open one with the
 * pointer and its neighbours are squeezed. With `fills`, more O's push in as the hold game goes on, until they all sway together.
 */
export function Squeeze({ word, fills = false, most = 9, tall = 0.46, className = '' }: { word: string; fills?: boolean; most?: number; tall?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!; let dead = false, live = false, men: Man[] = [], size = 100, room = 0, px = -1e4, near = 0, t = 0, high = 0, base = 0.85, cap = 0.72, stop = () => {}; const adv: Record<string, [number, number, number]> = {}, home = word.split(''), mid = Math.max(1, word.indexOf('O') + 1), at = (ch: string, u: number) => { const [a, b, c] = adv[ch], v = u * 2; return size * (v < 1 ? a + (b - a) * v : b + (c - b) * (v - 1)); };
    const add = (ch: string, i: number, born: number) => { const s = document.createElement('span'); s.textContent = ch; s.className = 'absolute top-0 left-0 block leading-none will-change-transform'; el.append(s); men.splice(i, 0, { el: s, ch, born, open: born < 0 ? 0 : 0.6, x: men[i - 1]?.x ?? 0, off: 0, v: 0, seen: -1 }); };
    const measure = () => {
      room = el.clientWidth; const s = document.createElement('span'); s.style.cssText = 'position:absolute;visibility:hidden;font-size:100px;line-height:1'; el.append(s);
      for (const ch of new Set(home)) { s.textContent = ch; adv[ch] = [SLIM, 100, WIDE].map((w) => { s.style.fontVariationSettings = `'wdth' ${w}, 'wght' 900`; return s.getBoundingClientRect().width / 100; }) as [number, number, number]; } s.remove();
      const g = document.createElement('canvas').getContext('2d')!; g.font = `900 100px ${getComputedStyle(el).fontFamily}`; const f = g.measureText('D'); if (f.fontBoundingBoxAscent > 0) { const A = f.fontBoundingBoxAscent / 100, D = f.fontBoundingBoxDescent / 100; base = (1 - A - D) / 2 + A; cap = f.actualBoundingBoxAscent / 100; } // where the letters stand, and how tall they are
      const wide = home.reduce((a, c) => a + adv[c][2], 0); high = el.clientHeight; size = Math.min(room / wide, high / cap); el.style.fontSize = `${size}px`;
    };
    const tick = (_: number, ms: number) => {
      if (!live) return; const dt = Math.min(0.04, ms / 1000), ease = (k: number) => (W.still ? 1 : 1 - Math.exp(-k * dt)); t += dt; const p = fills ? W.p : 0, sw = W.still ? 0 : sway(p), want = home.length + (fills ? extra(p, most) : 0);
      while (men.length < want) add('O', mid + Math.floor((men.length - home.length) / 2), -1); while (men.length > want) { const [m] = men.splice(mid + Math.floor((men.length - home.length - 1) / 2), 1); m.el.remove(); }
      near += ((px > -1e3 ? 1 : 0) - near) * ease(7); const fair = squeeze(men.map(() => 0), (i, u) => at(men[i].ch, u) * Math.min(1, 0.25 + 0.75 * men[i].seen), room), reach = Math.max(room / men.length, 90) * 1.15;
      const open = squeeze(men.map((m, i) => { const d = (px - m.x - at(m.ch, m.open) / 2) / reach; return fair[i] + near * 1.05 * Math.exp(-d * d); }), (i, u) => at(men[i].ch, u) * Math.min(1, 0.25 + 0.75 * men[i].seen), room);
      let sum = 0; men.forEach((m, i) => { m.open += (open[i] - m.open) * ease(11); sum += at(m.ch, m.open) * Math.min(1, 0.25 + 0.75 * Math.max(0, m.seen)); }); let x = (room - sum) / 2; const one = Math.max(0, high / (size * cap) - 1), grow = 1 + one * Math.min(1, 0.32 + 0.68 * ((men.length - home.length) / Math.max(1, most * 0.8)));
      men.forEach((m, i) => {
        const w = at(m.ch, m.open) * Math.min(1, 0.25 + 0.75 * Math.max(0, m.seen)); m.seen += (1 - m.seen) * ease(m.born < 0 ? 9 : 7 - Math.min(4, i * 0.45)); m.x += (x - m.x) * ease(m.seen < 0.3 ? 60 : 16); x += w;
        const push = Math.sin(t * 1.4 + i * 0.05) * sw * size * 0.09, a = -m.off * 210 - m.v * 11; m.v += a * dt; m.off += m.v * dt; // a shove dies out like a spring
        const lean = W.still ? 0 : Math.max(-14, Math.min(14, -m.v * 0.018 - Math.cos(t * 1.4 + i * 0.05) * sw * 5)), s = Math.max(0.001, Math.min(1.06, m.seen));
        m.el.style.fontVariationSettings = `'wdth' ${(SLIM + (WIDE - SLIM) * m.open).toFixed(1)}, 'wght' 900`; m.el.style.transformOrigin = `0 ${base}em`; m.el.style.transform = `translate3d(${(m.x + m.off + push).toFixed(2)}px,${(high - base * size).toFixed(1)}px,0) skewX(${lean.toFixed(2)}deg) scale(${Math.min(1, 0.25 + 0.75 * Math.max(0, m.seen)).toFixed(3)},${(s * grow).toFixed(3)})`;
      });
    };
    const move = (e: PointerEvent) => { if (W.still || e.pointerType === 'touch') return; const r = el.getBoundingClientRect(); px = e.clientY > r.top - 60 && e.clientY < r.bottom + 60 ? e.clientX - r.left : -1e4; };
    const shove = (e: PointerEvent) => { if (W.still) return; const r = el.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom) return; const q = e.clientX - r.left; men.forEach((m) => { const c = m.x + at(m.ch, m.open) / 2 - q; m.v += Math.sign(c || 1) * 900 * (size / 260) * Math.exp(-Math.abs(c) / (room * 0.3)); }); };
    const font = getComputedStyle(el).fontFamily.split(',')[0];
    Promise.race([document.fonts?.load?.(`900 100px ${font}`) ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => { if (dead) return; measure(); home.forEach((ch, i) => add(ch, i, i)); men.forEach((m) => { m.seen = W.still ? 1 : 0; }); live = room > 0; });
    const ro = new ResizeObserver(() => { if (live && (el.clientWidth !== room || el.clientHeight !== high)) measure(); }); ro.observe(el); gsap.ticker.add(tick); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', shove); stop = () => { gsap.ticker.remove(tick); removeEventListener('pointermove', move); removeEventListener('pointerdown', shove); ro.disconnect(); men.forEach((m) => m.el.remove()); };
    return () => { dead = true; stop(); };
  }, [word, fills, most, tall]);
  // the room is kept free from the start, so nothing jumps when the letters arrive
  return <div ref={box} aria-hidden className={`squeeze relative aspect-[2] w-full select-none ${className}`} style={{ maxHeight: `${tall * 100}svh` }} />;
}
