'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { useStill } from '@/lib/still';
import { Lit, Rise } from './Fx';

const PLACES = [
  ['Festivals', 'From the stage, a packed front section looks like fun.', '#ffd84d', '#06382b', <path key="p" d="M70 8h180l-22 46H92z" />],
  ['Pilgrimages', 'Thousands of people circle one point, shoulder to shoulder.', '#4fdda0', '#06382b', <path key="p" d="M128 54V26a32 22 0 0 1 64 0v28z" />],
  ['Stations', 'One cancelled train can fill a platform in minutes.', '#ff9226', '#06382b', <path key="p" fillRule="evenodd" d="M24 10h272a14 14 0 0 1 14 14v30H10V24a14 14 0 0 1 14-14zM34 22v16h40V22zm56 0v16h40V22zm56 0v16h40V22zm56 0v16h40V22zm56 0v16h34V22z" />],
] as const;
/** People as bars standing shoulder to shoulder. Some tall, some short, always the same crowd. */
const BARS = Array.from({ length: 17 }, (_, i) => 70 + 44 * ((i * 0.618) % 1));

/** Three places, one row, one rule: whoever opens up squeezes the rest, just like the word at the top. */
export function Who() {
  const row = useRef<HTMLUListElement>(null), on = useInView(row, { amount: 0.4 }), less = useStill(), [open, setOpen] = useState(0), touched = useRef(false);
  useEffect(() => { if (!on || less) return; const t = setInterval(() => { if (!touched.current) setOpen((v) => (v + 1) % 3); }, 4200); return () => clearInterval(t); }, [on, less]);
  const pick = (i: number) => { touched.current = true; setOpen(i); };
  return (
    <section id="who" data-mood="who" className="band pad relative">
      <Rise className="relative m-0 max-w-[15ch]" text="For the people who watch the crowd." />
      <Lit className="relative mt-10 mb-6 max-w-[30ch] text-[clamp(1.5rem,3vw,2.9rem)] leading-[1.25] font-bold tracking-[-.02em] sm:max-w-[36ch]">In 2010, 21 people died in a crowd at the Love Parade in Germany. Researchers later found this same sway in the footage. Undertow is built to show it to a safety team while it’s happening.</Lit>
      <p className="mt-0 mb-16"><a className="snap inline-block rounded-md font-bold text-butter underline underline-offset-4" href="https://www.nature.com/articles/s41586-024-08514-6">Read the study in Nature</a></p>
      <ul ref={row} className="m-0 flex list-none gap-4 p-0 max-lg:flex-col lg:h-[32rem]" onPointerLeave={() => { touched.current = false; }}>
        {PLACES.map(([name, text, bg, fg, prop], i) => { const me = open === i; return (
          <motion.li key={name} className="relative min-w-0 overflow-hidden rounded-[2.5rem] max-lg:min-h-[24rem] lg:basis-0" style={{ background: bg, color: fg }} initial={false} animate={{ flexGrow: me ? 3.2 : 1 }} transition={{ type: 'spring', stiffness: 170, damping: 21 }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') pick(i); }}>
            <button className="absolute inset-0 z-10 cursor-pointer rounded-[2.5rem] bg-transparent outline-offset-[-10px]! focus-visible:outline-deep!" aria-pressed={me} aria-label={`${name}: show the crowd sway`} onClick={() => pick(i)} />
            <div className="absolute inset-x-0 top-0 p-7 sm:p-9"><h3 className="squeeze m-0 text-[clamp(2.2rem,4.4vw,4.4rem)] whitespace-nowrap transition max-lg:[font-variation-settings:'wdth'_110,'wght'_900]!-[font-variation-settings] duration-500 ease-out" style={{ fontVariationSettings: `'wdth' ${me ? 118 : 50}, 'wght' 900` }}>{name}</h3><p className={`mt-3 mb-0 w-[min(26rem,74vw)] text-[1.15rem] font-semibold transition-opacity duration-300 ${me ? 'lg:opacity-100 lg:delay-150' : 'lg:opacity-0'}`}>{text}</p></div>
            <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[56%] w-full" aria-hidden><g fill={fg}>{prop}</g>
              {BARS.map((h, k) => <motion.rect key={k} x={2 + k * 18.7} y={186 - h} width="16.4" height={h + 20} rx="8.2" fill={k % 5 === 2 ? '#fff6ee' : fg} style={{ transformOrigin: `${10 + k * 18.7}px 186px` }} animate={me && !less ? { skewX: [0, -9, 0, 9, 0] } : { skewX: 0 }} transition={me && !less ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 }} />)}</svg>
          </motion.li>); })}
      </ul>
      <div className="mt-20 grid gap-x-16 gap-y-4 lg:grid-cols-[1.2fr_1fr] lg:items-end"><p className="wide m-0 text-[clamp(2.2rem,5vw,4.8rem)]">Then a person decides.</p><p className="lead m-0">Slow the entrance, open another exit, or send someone to look. Undertow points at the danger. It never acts by itself.</p></div>
    </section>
  );
}
