'use client';
import { createContext, useContext, useEffect, useRef } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useStill } from '@/lib/still';

type Jolt = { x: number; y: number; force: number };
const Row = createContext({ active: true, dir: 1 });
/** Push the cards outwards from a point, like a shove passing through a crowd. */
export const shove = (x: number, y: number, force = 1) => dispatchEvent(new CustomEvent<Jolt>('undertow:shove', { detail: { x, y, force } }));

/** A tab's worth of cards. In an alarm they all sway together, twice, then rest. */
export function Floor({ active, dir, sync, className = '', children }: { active: boolean; dir: number; sync: boolean; className?: string; children: React.ReactNode }) {
  return <Row.Provider value={{ active, dir }}><motion.div className={`grid gap-4 lg:grid-cols-12 ${className}`} initial={false} animate={{ x: sync ? [0, -9, 0, 9, 0] : 0 }} transition={sync ? { duration: 4.5, repeat: 1, ease: 'easeInOut' } : { type: 'spring', stiffness: 80, damping: 18 }}>{children}</motion.div></Row.Provider>;
}

/** A card with weight. It arrives on a spring, tips towards the pointer, gives way when its neighbour is touched, and catches a shove. */
export function Cell({ children, className = '', tilt = 5, glass = true, pad = true, clip = !pad }: { children: React.ReactNode; className?: string; tilt?: number; glass?: boolean; pad?: boolean; clip?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), { active, dir } = useContext(Row), less = useStill(), was = useRef(false);
  const inX = useMotionValue(0), inO = useMotionValue(1), turn = useMotionValue(0), ox = useMotionValue(0), oy = useMotionValue(0), gx = useMotionValue(0), gy = useMotionValue(0), soft = { stiffness: 220, damping: 20 }, sx = useSpring(gx, soft), sy = useSpring(gy, soft);
  const px = useMotionValue(0), py = useMotionValue(0), o = { stiffness: 190, damping: 18 }, rx = useSpring(useTransform(py, (v) => -v * tilt), o), ry = useSpring(useTransform(px, (v) => v * tilt), o);
  const x = useTransform(() => inX.get() + ox.get() + sx.get()), y = useTransform(() => oy.get() + sy.get()), at = useMotionTemplate`perspective(1400px) translate3d(${x}px, ${y}px, 0) rotateY(${turn}deg)`;
  useEffect(() => { // cards come in from the side you moved towards, nearest first, and bump to a stop
    if (!active) { was.current = false; return; } if (was.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return; was.current = true; const r = ref.current!.getBoundingClientRect(), far = dir > 0 ? r.left / innerWidth : 1 - r.right / innerWidth, delay = 0.02 + Math.max(0, far) * 0.16 + Math.max(0, r.top / innerHeight) * 0.08;
    inX.set(dir * 180); inO.set(0); turn.set(dir * -16); const a = [animate(inX, 0, { type: 'spring', stiffness: 210, damping: 21, delay }), animate(turn, 0, { type: 'spring', stiffness: 170, damping: 17, delay }), animate(inO, 1, { duration: 0.22, delay })]; return () => a.forEach((q) => { q.stop(); inX.set(0); turn.set(0); inO.set(1); });
  }, [active]);
  useEffect(() => {
    if (less || !active) return; const mid = () => { const r = ref.current!.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const hit = (e: Event) => { const { x: X, y: Y, force } = (e as CustomEvent<Jolt>).detail, [a, b] = mid(), dx = a - X, dy = b - Y, d = Math.hypot(dx, dy) || 1, f = 30 * force * Math.exp(-d / 760), opt = { duration: 0.75, delay: d / 2600, ease: ['easeOut', 'easeInOut'] as any, times: [0, 0.28, 1] }; animate(ox, [ox.get(), (dx / d) * f, 0], opt); animate(oy, [oy.get(), (dy / d) * f, 0], opt); };
    const give = (e: Event) => { const el = (e as CustomEvent<HTMLElement | null>).detail; if (!el || el === ref.current) { gx.set(0); gy.set(0); return; } const r = el.getBoundingClientRect(), [a, b] = mid(), dx = a - r.left - r.width / 2, dy = b - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1, f = 6 * Math.exp(-d / 900); gx.set((dx / d) * f); gy.set((dy / d) * f); };
    addEventListener('undertow:shove', hit); addEventListener('undertow:touch', give); return () => { removeEventListener('undertow:shove', hit); removeEventListener('undertow:touch', give); };
  }, [active, less]);
  const touch = (el: HTMLElement | null) => dispatchEvent(new CustomEvent('undertow:touch', { detail: el }));
  return (
    <motion.div ref={ref} className={`min-w-0 ${className}`} style={{ transform: at, opacity: inO }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') touch(ref.current); }} onPointerLeave={() => { touch(null); px.set(0); py.set(0); }} onPointerMove={(e) => { if (less || !tilt || e.pointerType !== 'mouse' || e.buttons) return; const r = ref.current!.getBoundingClientRect(); px.set(((e.clientX - r.left) / r.width - 0.5) * 2); py.set(((e.clientY - r.top) / r.height - 0.5) * 2); }}>
      <motion.div className={`relative h-full rounded-3xl ${glass ? 'glass' : ''} ${pad ? 'p-6' : ''} ${clip ? 'overflow-hidden' : ''}`} style={{ rotateX: rx, rotateY: ry, transformPerspective: 1100 }}>{children}</motion.div>
    </motion.div>
  );
}
