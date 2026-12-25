'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';

/** A ring that follows the pointer on a spring, wraps itself around whatever can be pressed, and says what can be dragged. The real pointer stays. */
export function Cursor() {
  const [on, setOn] = useState(false), [word, setWord] = useState(''), [snap, setSnap] = useState(false);
  const x = useMotionValue(-100), y = useMotionValue(-100), w = useMotionValue(30), h = useMotionValue(30), r = useMotionValue(15), o = { stiffness: 420, damping: 30, mass: 0.7 }, sx = useSpring(x, o), sy = useSpring(y, o), sw = useSpring(w, o), sh = useSpring(h, o), sr = useSpring(r, o);
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let hit: Element | null = null, say = '', raf = 0, cx = 0, cy = 0, first = true;
    const paint = () => {
      raf = 0; const under = document.elementFromPoint(cx, cy), next = under?.closest('.btn, .snap') ?? null, text = next ? '' : under?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''; if (next !== hit) setSnap(!!(hit = next)); if (text !== say) setWord((say = text));
      const b = hit?.getBoundingClientRect(), wide = text.length * 9.5 + 34; x.set(b ? b.left + b.width / 2 : cx); y.set(b ? b.top + b.height / 2 : cy); w.set(b ? b.width + 14 : text ? wide : 30); h.set(b ? b.height + 14 : text ? 40 : 30); r.set(b ? Math.min((b.height + 14) / 2, parseFloat(getComputedStyle(hit!).borderTopLeftRadius) + 7) : text ? 20 : 15); // plain numbers, so the ring reshapes smoothly
      if (first) { first = false; sx.jump(cx); sy.jump(cy); setOn(true); }
    };
    const move = (e: PointerEvent) => { cx = e.clientX; cy = e.clientY; raf ||= requestAnimationFrame(paint); }, again = () => { if (!first) raf ||= requestAnimationFrame(paint); }, out = () => setOn(false), back = () => { if (!first) setOn(true); };
    const beat = setInterval(again, 140); // things under a resting pointer move too
    addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', again, { passive: true }); document.documentElement.addEventListener('pointerleave', out); document.documentElement.addEventListener('pointerenter', back);
    return () => { clearInterval(beat); cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('scroll', again); document.documentElement.removeEventListener('pointerleave', out); document.documentElement.removeEventListener('pointerenter', back); };
  }, []);
  return (
    <motion.div aria-hidden className={`pointer-events-none fixed top-0 left-0 z-[60] grid place-items-center border-2 transition-[background-color,border-color] duration-200 ${word ? 'border-butter bg-butter' : snap ? 'border-butter' : 'border-white/70'}`} style={{ x: sx, y: sy, width: sw, height: sh, borderRadius: sr, translateX: '-50%', translateY: '-50%' }} initial={{ opacity: 0 }} animate={{ opacity: on ? 1 : 0 }}>
      <AnimatePresence>{word && <motion.span key={word} className="col-start-1 row-start-1 text-[.95rem] font-bold whitespace-nowrap text-deep" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}>{word}</motion.span>}</AnimatePresence>
    </motion.div>
  );
}
