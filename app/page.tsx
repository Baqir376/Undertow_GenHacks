'use client';
import { useEffect, useRef, useState } from 'react';
import { MotionConfig, motion, useInView, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Hero } from '@/components/Hero';
import { Who } from '@/components/Who';
import { Silk, blend, mood, type Mood } from '@/components/Silk';
import { Squeeze } from '@/components/Squeeze';
import { Cursor } from '@/components/Cursor';
import { ScrollLine } from '@/components/ScrollLine';
import { Clip } from '@/components/Clip';
import { How } from '@/components/How';
import { Watcher } from '@/components/Watcher';
import { GlassLight, Logo, Magnetic, Rise } from '@/components/Fx';
import { APP } from '@/lib/links';
import { W, alarm, sway } from '@/lib/world';

const NAV = [['#proof', 'Real footage'], ['#how', 'How it works'], ['#who', 'Who it’s for'], ['#why', 'Setup'], ['#limits', 'Limits']];
const LIMITS = [
  ['It spots a sign, not a crush.', 'The festival data shows the sway appearing. It doesn’t show a crush, and Undertow doesn’t predict one.'],
  ['One event isn’t proof.', 'We set the alarm level using the same festival we report here. It needs testing on others first.'],
  ['Long real video is untested.', 'The only open footage lasts 10 seconds. The full video alarm has only been tested on simulated crowds.'],
  ['The camera must stay still.', 'If the whole picture moves together, Undertow says it can’t judge.'],
];
const pop = { type: 'spring', stiffness: 210, damping: 22 } as const;

// One cloth for the whole page. The hold game heats it from green to pink, and each section has its own light.
const GAME = [mood('#0a4534', '#35c48b', '#1d6b3a', 0.72), mood('#8a3a06', '#ffc04a', '#c22f1c', 0.95, 0.5), mood('#a80a48', '#ff7a6a', '#6b0a5a', 1, 1)];
const MOODS: Record<string, Mood> = { proof: mood('#07271e', '#1f7d60', '#134a2c', 0.5), how: mood('#08332a', '#2fbf8a', '#1d6b3a', 0.55), who: mood('#470a2a', '#c21f56', '#5a0f1c', 0.6), why: mood('#0a3328', '#2fae7c', '#1d6b3a', 0.42), result: mood('#c00a50', '#ff5a78', '#7a0a4a', 0.8, 0.5), limits: mood('#06231b', '#1b6b54', '#123f2a', 0.42), end: mood('#a02a10', '#ffb648', '#c2104e', 0.95, 0.3) };
const pick = (): Mood => {
  const y = innerHeight * 0.55; let id = ''; for (const e of document.querySelectorAll<HTMLElement>('[data-mood]')) if (e.getBoundingClientRect().top < y) id = e.dataset.mood!;
  if (id) return MOODS[id]; const t = alarm(W.p), i = Math.min(1, Math.floor(t)); return { ...blend(GAME[i], GAME[i + 1], t - i), sync: sway(W.p) };
};

/** The one number that matters, counted up when it comes into view. */
function Result() {
  const ref = useRef<HTMLDivElement>(null), on = useInView(ref, { once: true, amount: 0.6 }), n = useMotionValue(0), s = useSpring(n, { stiffness: 45, damping: 15 }), t = useTransform(s, (v) => Math.round(v).toString());
  useEffect(() => { if (on) n.set(23); }, [on]);
  return (
    <section id="result" data-mood="result" className="band pad relative text-center text-white">
      <div ref={ref} className="relative">
        <p className="m-0 text-[clamp(1.2rem,2vw,1.7rem)] font-semibold">At a real festival, the first lasting alarm came</p>
        <p className="wide num m-0 my-3 text-[clamp(7rem,27vw,24rem)] leading-[.8] text-butter"><motion.span>{t}</motion.span></p>
        <p className="wide m-0 text-[clamp(1.9rem,4.4vw,4rem)]">minutes before the opening</p>
        <p className="mx-auto mt-6 mb-9 max-w-[46ch] text-[1.15rem] font-bold">The crowd had reached 4.2 people per square metre. Below 3.5, it stayed quiet in all 108 readings.</p>
        <Magnetic><a href={`${APP}#event`} className="btn bg-white! text-lg text-deep! hover:bg-butter!">Replay the festival</a></Magnetic>
      </div>
    </section>
  );
}

export default function Page() {
  const [ready, setReady] = useState(false);
  useEffect(() => { W.still = matchMedia('(prefers-reduced-motion: reduce)').matches; W.p = 0; let dead = false; Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1200))]).then(() => { if (!dead) setReady(true); }); return () => { dead = true; }; }, []);
  return (
    <MotionConfig reducedMotion="user">
      <Silk pick={pick} /><GlassLight /><Cursor />{ready && <ScrollLine />}
      <motion.header className="pad pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center" initial={{ y: -150 }} animate={ready ? { y: 0 } : {}} transition={pop}>
        <div className="glass pointer-events-auto flex w-full max-w-[64rem] items-center justify-between rounded-full py-2 pr-2 pl-4">
          <a href="#top" className="wide flex items-center gap-2.5 text-xl text-ink no-underline"><Logo />Undertow</a>
          <nav className="hidden gap-1 lg:flex" aria-label="Sections">{NAV.map(([h, t]) => <a key={h} href={h} className="snap rounded-full px-3.5 py-2 font-semibold text-ink no-underline">{t}</a>)}</nav>
          <a href={APP} className="btn go min-h-11 px-5 py-2">Open the app</a>
        </div>
      </motion.header>
      <main id="top" className="relative z-10">
        <Hero ready={ready} /><Clip /><How /><Who /><Watcher /><Result />
        <section id="limits" data-mood="limits" className="band pad relative">
          <Rise className="relative m-0 mb-16" text="What it can’t promise" />
          <div className="relative">{LIMITS.map(([t, d]) => <motion.div key={t} className="group grid gap-x-12 gap-y-2 border-t border-white/20 py-8 last:border-b lg:grid-cols-[1.1fr_1fr] lg:items-baseline" initial={{ y: 40, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} transition={pop}><h3 className="m-0 text-[clamp(1.5rem,2.7vw,2.7rem)] transition-transform duration-300 group-hover:translate-x-3">{t}</h3><p className="m-0 max-w-[48ch] text-lg text-soft">{d}</p></motion.div>)}</div>
        </section>
        <footer id="end" data-mood="end" className="pad relative flex min-h-svh flex-col justify-between gap-12 pt-[max(20svh,8rem)] pb-5">
          <div className="flex flex-wrap items-end justify-between gap-8"><h2 className="m-0 text-[clamp(2.8rem,8vw,7.6rem)]">Try to fool it.</h2><Magnetic><a href={APP} className="btn go min-h-[64px] px-10 text-xl">Open the app</a></Magnetic></div>
          <div data-cursor="Shove"><Squeeze word="UNDERTOW" tall={0.3} /></div>
          <div className="glass w-full rounded-[1.6rem] bg-night/70! p-5 text-left text-[.95rem] sm:p-6">
            <p className="m-0">The discovery belongs to François Gu, Benjamin Guiselin, Nicolas Bain, Iker Zuriguel and Denis Bartolo: <a className="font-semibold text-ink underline" href="https://www.nature.com/articles/s41586-024-08514-6">“Emergence of collective oscillations in massive human crowds”</a>, Nature 638 (2025). Footage and festival measurements are <a className="font-semibold text-ink underline" href="https://zenodo.org/records/14050598">their open data</a>, <a className="font-semibold text-ink underline" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, resized and averaged for this page. Built for GenHacks 2026 with help from AI tools.</p>
          </div>
        </footer>
      </main>
    </MotionConfig>
  );
}
