'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, useVelocity } from 'motion/react';

const STOPS = [['top', 'The crowd'], ['proof', 'Real footage'], ['how', 'How it works'], ['who', 'Who it’s for'], ['why', 'Setup'], ['result', 'The result'], ['limits', 'Limits'], ['end', 'Your turn']] as const;
const LAST = STOPS.length - 1, clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The side line. It draws itself as the page scrolls, stops at every section, and sways harder the further down you are. */
export function ScrollLine() {
  const { scrollY } = useScroll(), tops = useRef<number[]>([]), [box, setBox] = useState({ h: 0, slim: false }), [at, setAt] = useState(0), [shown, setShown] = useState(false);
  useEffect(() => {
    const measure = () => { const y = scrollY.get(), end = document.documentElement.scrollHeight - innerHeight, t = STOPS.map(([id], i) => (i === 0 ? 0 : i === LAST ? end : Math.min(end - 1, document.getElementById(id)!.getBoundingClientRect().top + y - innerHeight * 0.3))); tops.current = t.map((v, i) => Math.max(v, i)); setBox({ h: Math.round(innerHeight * 0.66), slim: innerWidth < 1280 }); };
    measure(); const ro = new ResizeObserver(measure); ro.observe(document.body); addEventListener('resize', measure); return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, []);
  // equal steps on the line, whatever the length of each section
  const raw = useTransform(scrollY, (y) => { const t = tops.current; if (!t.length) return 0; let i = 0; while (i < LAST - 1 && y >= t[i + 1]) i++; return (i + clamp((y - t[i]) / (t[i + 1] - t[i]))) / LAST; });
  const p = useSpring(raw, { stiffness: 140, damping: 26, mass: 0.6 }), { h, slim } = box, w = slim ? 14 : 44, X = (f: number) => w / 2 + (slim ? 3.5 : 10) * (0.2 + 0.8 * f) * Math.sin(f * Math.PI * 7);
  const drawn = useTransform(p, (v) => v * h), x = useTransform(p, X), tilt = useSpring(useTransform(useVelocity(scrollY), [-2400, 0, 2400], [-50, 0, 50], { clamp: true }), { stiffness: 220, damping: 14 });
  useMotionValueEvent(raw, 'change', (v) => { setAt(Math.round(v * LAST)); setShown(v > 0.02); });
  let d = ''; for (let i = 0; i <= 120; i++) d += `${i ? 'L' : 'M'}${X(i / 120).toFixed(1)} ${((i / 120) * h).toFixed(1)}`;
  return (
    <motion.div data-line aria-hidden className={`fixed top-1/2 z-20 ${slim ? 'left-0.5' : 'glass group left-[.7vw] rounded-full py-7'}`} initial={{ x: -90, y: '-50%', opacity: 0 }} animate={shown ? { x: 0, opacity: 1 } : { x: -90, opacity: 0 }} transition={{ type: 'spring', stiffness: 170, damping: 20 }}>
      <svg width={w} height={h} className="block overflow-visible">
        <clipPath id="drawn"><motion.rect x="-30" y="-20" width="110" height={useTransform(drawn, (v) => v + 20)} /></clipPath>
        <path d={d} fill="none" stroke="#fff6ee" strokeOpacity=".2" strokeWidth={slim ? 2 : 4} strokeLinecap="round" />
        <path d={d} fill="none" stroke="#ffd84d" strokeWidth={slim ? 3 : 5} strokeLinecap="round" clipPath="url(#drawn)" />
        {!slim && STOPS.map(([id], i) => <motion.circle key={id} cx={X(i / LAST)} cy={(i / LAST) * h} animate={{ r: i === at ? 0 : 5.5, fill: i < at ? '#ffd84d' : '#0b2b22' }} stroke="#fff6ee" strokeWidth="2.5" />)}
        <motion.g style={{ x, y: drawn, rotate: tilt }}><circle r={slim ? 7 : 14} fill="#ff2e74" stroke="#fff6ee" strokeWidth={slim ? 2 : 3} /><path d={slim ? 'M-4 1q2-4 4 0t4 0' : 'M-8 1.500q4-8 8 0t8 0'} fill="none" stroke="#ffd84d" strokeWidth={slim ? 1.8 : 3} strokeLinecap="round" /></motion.g>
      </svg>
      {!slim && STOPS.map(([id, name], i) => (
        <a key={id} href={`#${id}`} tabIndex={-1} className="absolute left-0 flex h-9 w-full items-center" style={{ top: 28 + (i / LAST) * h - 18 }}>
          <span className="pointer-events-none absolute left-[calc(100%+10px)] rounded-full bg-ink px-4 py-1.5 font-bold whitespace-nowrap text-deep opacity-0 transition-opacity [a:hover>&]:opacity-100">{name}</span>
        </a>))}
    </motion.div>
  );
}
