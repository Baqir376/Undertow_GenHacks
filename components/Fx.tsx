'use client';
import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useStill } from '@/lib/still';

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Every glass surface catches the light from wherever the pointer is. One listener for the whole page. */
export function GlassLight() {
  useEffect(() => { // three slow seconds in a row, once everything has loaded: this computer is struggling, so trade live blur for tinted glass
    let raf = 0, n = 0, bad = 0, t0 = performance.now(); const root = document.documentElement.classList; if (root.contains('lite')) return;
    const f = () => { const t = performance.now(), d = t - t0; n++; if (d >= 1000) { bad = d > 1600 || document.hidden ? 0 : n / (d / 1000) < 27 ? bad + 1 : 0; n = 0; t0 = t; if (bad >= 3) return root.add('lite'); } raf = requestAnimationFrame(f); }; const go = setTimeout(() => { t0 = performance.now(); raf = requestAnimationFrame(f); }, 5000); return () => { clearTimeout(go); cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => {
    if (!fine()) return; let raf = 0, x = 0, y = 0;
    const paint = () => { raf = 0; document.querySelectorAll<HTMLElement>('.glass').forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom < -80 || r.top > innerHeight + 80) return; e.style.setProperty('--mx', `${x - r.left}px`); e.style.setProperty('--my', `${y - r.top}px`); }); };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; raf ||= requestAnimationFrame(paint); }; addEventListener('pointermove', move, { passive: true }); return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return null;
}

/** Leans towards the pointer when it comes close. */
export function Magnetic({ children, pull = 0.32, className = '' }: { children: React.ReactNode; pull?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null), x = useMotionValue(0), y = useMotionValue(0), sx = useSpring(x, { stiffness: 260, damping: 16 }), sy = useSpring(y, { stiffness: 260, damping: 16 });
  useEffect(() => {
    if (!fine()) return;
    const move = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(), dx = e.clientX - (r.left - sx.get() + r.width / 2), dy = e.clientY - (r.top - sy.get() + r.height / 2), near = Math.abs(dx) < r.width / 2 + 46 && Math.abs(dy) < r.height / 2 + 46; x.set(near ? dx * pull : 0); y.set(near ? dy * pull : 0); };
    addEventListener('pointermove', move, { passive: true }); return () => removeEventListener('pointermove', move);
  }, []);
  return <motion.span ref={ref} className={`inline-flex ${className}`} style={{ x: sx, y: sy }}>{children}</motion.span>;
}

/** A card with real depth: it tips towards the pointer, and children marked .lift float above it. */
export function Tilt({ children, className = '', max = 9 }: { children: React.ReactNode; className?: string; max?: number }) {
  const px = useMotionValue(0), py = useMotionValue(0), o = { stiffness: 170, damping: 17 }, rx = useSpring(useTransform(py, (v) => -v * max), o), ry = useSpring(useTransform(px, (v) => v * max), o);
  return (
    <div style={{ perspective: 1100 }} className="h-full">
      <motion.div className={`h-full ${className}`} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} onPointerMove={(e) => { if (!fine()) return; const r = e.currentTarget.getBoundingClientRect(); px.set(((e.clientX - r.left) / r.width - 0.5) * 2); py.set(((e.clientY - r.top) / r.height - 0.5) * 2); }} onPointerLeave={() => { px.set(0); py.set(0); }}>{children}</motion.div>
    </div>
  );
}

/** A paragraph that lights up word by word as you read down the page. */
export function Lit({ children, className = '' }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null), { scrollYProgress } = useScroll({ target: ref, offset: ['start 88%', 'end 48%'] }), words = children.split(' ');
  return <p ref={ref} className={className}>{words.map((w, i) => <Word key={i} p={scrollYProgress} from={i / words.length} to={(i + 2) / words.length}>{w}</Word>)}</p>;
}
function Word({ children, p, from, to }: { children: string; p: MotionValue<number>; from: number; to: number }) { const less = useStill(), o = useTransform(p, [from, Math.min(1, to)], [0.45, 1]); return <><motion.span style={{ opacity: less ? 1 : o }}>{children}</motion.span>{' '}</>; }

/** A heading whose words rise into place on their own as it comes into view. */
export function Rise({ text, className = '' }: { text: string; className?: string }) {
  return <motion.h2 className={className} initial="down" whileInView="up" viewport={{ once: true, amount: 0.5 }} transition={{ staggerChildren: 0.055 }}>{text.split(' ').map((w, i) => (w === '|' ? <br key={i} /> : <span key={i} className="-my-[.14em] inline-block overflow-clip py-[.14em] [overflow-clip-margin:.1em]"><motion.span className="inline-block" variants={{ down: { y: '115%', rotate: 7 }, up: { y: 0, rotate: 0, transition: { type: 'spring', stiffness: 190, damping: 19 } } }}>{w}</motion.span>&nbsp;</span>))}</motion.h2>;
}

export const Logo = () => (
  <svg viewBox="0 0 32 32" className="size-7" aria-hidden><rect width="32" height="32" rx="9" fill="#ff2e74" /><path d="M4 19q6-11 12 0t12 0" fill="none" stroke="#ffd84d" strokeWidth="4.6" strokeLinecap="round" /></svg>
);
