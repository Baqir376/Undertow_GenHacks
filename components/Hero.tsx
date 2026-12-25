'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { Magnetic } from './Fx';
import { Squeeze } from './Squeeze';
import { APP } from '@/lib/links';
import { W, density, sway } from '@/lib/world';

gsap.registerPlugin(SplitText);
const SAY = [[0, 'Plenty of room. Everyone moves in their own time.'], [0.3, 'Getting busy. Still nothing to worry about.'], [0.56, 'Past four per square metre, they push each other. Look: they sway.']] as const;
const FILL = 7.5, spring = { type: 'spring', stiffness: 260, damping: 24 } as const;

/** The home page is the demo: hold the button, and you are the one who overfills the word. */
export function Hero({ ready }: { ready: boolean }) {
  const box = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null), num = useRef<HTMLSpanElement>(null), ring = useRef<SVGCircleElement>(null), line = useRef<SVGPathElement>(null), after = useRef<HTMLHeadingElement>(null);
  const g = useRef({ hold: false, auto: false, target: 0, done: false, since: 0, scrolled: false }), [phase, setPhase] = useState<'idle' | 'filling' | 'alarm'>('idle'), [say, setSay] = useState(0), [held, setHeld] = useState(false), [still, setStill] = useState(false), [rolling, setRolling] = useState(false), here = useInView(box, { amount: 0.1 });

  useEffect(() => setStill(matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  useEffect(() => { // the headline rises line by line
    if (!ready) return; const h = title.current; if (!h) return; h.style.visibility = 'visible'; if (W.still) return;
    const s = new SplitText(h, { type: 'lines,words', mask: 'lines' }), t = gsap.from(s.words, { yPercent: 115, duration: 1.1, ease: 'expo.out', stagger: 0.07, delay: 0.35, onComplete: () => s.revert() });
    return () => { t.kill(); s.revert(); };
  }, [ready]);

  useEffect(() => {
    let seen = 'idle', talk = 0, last = performance.now(), span = 1; const s = g.current, size = () => { span = Math.max(1, (box.current?.offsetHeight ?? 0) - innerHeight); }; size(); addEventListener('resize', size);
    const tick = () => {
      const now = performance.now(), dt = Math.min(0.3, (now - last) / 1000); last = now; // real time, so a slow computer fills the word just as fast
      const q = W.still || scrollY < 4 ? 0 : Math.min(1, scrollY / span / 0.72); if (s.done && s.scrolled && q < 0.7) { s.done = false; s.target = q; gsap.killTweensOf(W, 'p'); }
      if (!s.done) {
        if (q > s.target) { s.target = q; s.scrolled = true; } // scrolling lets people in too
        else if (s.hold || s.auto) { s.target = Math.min(1, s.target + dt / FILL); s.scrolled = false; } else if (s.target < 0.999 || s.scrolled) s.target = Math.max(q, s.target - dt * (s.scrolled ? 1.5 : 1 / 16)); // let go and people wander off again
        W.p += (s.target - W.p) * (1 - Math.exp(-(W.still ? 60 : 6) * dt)); if (W.p > 0.95) { s.done = true; s.hold = s.auto = false; setHeld(false); gsap.to(W, { p: 1, duration: 0.6 }); }
      }
      setRolling(s.scrolled); const p = W.p, n = density(p), next = s.done ? 'alarm' : p > 0.012 ? 'filling' : 'idle'; if (next !== seen) setPhase((seen = next) as typeof phase);
      const i = SAY.findLastIndex(([a]) => p >= a); if (i !== talk) setSay((talk = i));
      if (num.current) { num.current.textContent = n.toFixed(1); num.current.style.fontStretch = `${(145 - 90 * Math.min(1, (n - 1.6) / 4.8)).toFixed(0)}%`; }
      ring.current?.setAttribute('stroke-dashoffset', (100 - Math.min(1, p / 0.95) * 100).toFixed(1));
      if (line.current) { const h = sway(p) * 60; let d = ''; for (let x = 0; x <= 200; x += 4) d += `${x ? 'L' : 'M'}${x} ${(78 - h * Math.exp(-(((x - 138) / 24) ** 2)) - 3 * Math.sin(x * 1.7) * Math.cos(x * 0.6)).toFixed(1)}`; line.current.setAttribute('d', d); }
    };
    gsap.ticker.add(tick); const drop = () => { s.hold = false; setHeld(false); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop); addEventListener('blur', drop);
    return () => { gsap.ticker.remove(tick); removeEventListener('resize', size); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); removeEventListener('blur', drop); };
  }, []);
  useEffect(() => { if (!here) { g.current.hold = g.current.auto = false; setHeld(false); } }, [here]);
  useEffect(() => { if (phase === 'alarm' && !g.current.scrolled) after.current?.focus({ preventScroll: true }); }, [phase]);

  const press = () => { g.current.hold = true; g.current.since = performance.now(); setHeld(true); };
  // a quick tap lets a group in; a tap from a screen reader or voice control fills the whole word
  const release = () => { if (g.current.hold && performance.now() - g.current.since < 260) g.current.target = Math.min(1, g.current.target + 0.13); g.current.hold = false; setHeld(false); };
  const empty = () => { const s = g.current; s.target = 0; s.scrolled = false; if (scrollY > 4) scrollTo({ top: 0, behavior: 'instant' }); gsap.to(W, { p: 0, duration: W.still ? 0 : 2.4, ease: 'power2.inOut', overwrite: true, onComplete: () => { s.done = false; } }); document.getElementById('hold')?.focus({ preventScroll: true }); };

  return (
    <section ref={box} id="play" className={`relative ${still ? '' : 'h-[230svh]'}`} aria-label="Fill the word">
      <div className="sticky top-0 flex h-svh min-h-[36rem] flex-col overflow-hidden">
        <div className="pad pointer-events-none relative z-[1] grid flex-1 items-center pt-[5.5rem]">
          <AnimatePresence initial={false}>
            {phase === 'idle' && (
              <motion.div key="idle" className="col-start-1 row-start-1 grid items-end gap-x-12 gap-y-4" exit={{ opacity: 0, y: -36, transition: { duration: 0.2 } }} initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }}>
                <h1 ref={title} className={`${ready ? '' : 'invisible'} m-0 xl:col-start-1 xl:row-start-1 text-[clamp(2.1rem,9.4vw,3.6rem)] leading-[1.02] sm:text-[clamp(2.8rem,5.5vw,6rem)]`}>Packed crowds sway.<br />You can’t see it.</h1>
                <motion.p className="lead m-0 xl:col-start-1 xl:row-start-1 xl:w-[24rem] xl:justify-self-end xl:relative xl:top-4 xl:text-[1.12rem]" initial={{ opacity: 0, y: 20 }} animate={ready ? { opacity: 1, y: 0 } : {}} transition={{ ...spring, delay: 0.8 }}>Undertow can. It warns people when a crowd starts moving as one, a sign found in dangerously dense crowds.</motion.p>
              </motion.div>
            )}
            {phase === 'filling' && (
              <motion.div key="filling" className="pointer-events-none col-start-1 row-start-1 grid grid-cols-[auto_1fr] items-center gap-x-6 sm:gap-x-10 lg:grid-cols-[auto_1fr_16rem]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.18 } }} transition={spring}>
                <p className="m-0 min-w-[7.5rem] sm:min-w-[13rem]"><span ref={num} className="wide num block text-[clamp(4.4rem,11vw,10rem)] leading-[.8]">1.6</span><span className="mt-3 block font-bold">people per m²</span></p>
                <p className="m-0 max-w-[24ch] text-[clamp(1.15rem,2.1vw,2rem)] leading-tight font-bold" aria-live="polite">{SAY[say][1]}</p>
                <svg viewBox="0 0 200 88" className="hidden w-full lg:block" role="img" aria-label="Illustration: a flat line grows a hump as the crowd starts to sway"><path d="M0 50H200" stroke="#fff6ee" strokeOpacity=".6" strokeDasharray="5 6" strokeWidth="1.5" /><path ref={line} fill="none" stroke="#ffd84d" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></svg>
              </motion.div>
            )}
            {phase === 'alarm' && (
              <motion.div key="alarm" className="pointer-events-auto col-start-1 row-start-1 grid items-end gap-x-12 gap-y-4 lg:grid-cols-[1fr_25rem]" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.18 } }} transition={{ type: 'spring', stiffness: 240, damping: 22 }}>
                <div><p className="m-0 mb-4 w-fit rounded-full bg-white px-5 py-1.5 text-lg font-extrabold text-alarm">Alarm</p><h2 ref={after} tabIndex={-1} className="m-0 text-[clamp(2.4rem,7vw,7rem)] outline-none">Undertow caught it.</h2></div>
                <div><p className="m-0 mb-5 text-[1.08rem]">You packed in 6.5 people per square metre, and they all began to drift together. Inside a real crowd, one sway takes about 18 seconds. Nobody notices.</p><div className="flex flex-wrap gap-3 max-sm:gap-2"><Magnetic><a href={APP} className="btn go max-sm:px-4">Test the real alarm</a></Magnetic><Magnetic><button className="btn max-sm:px-4" onClick={empty}>Let them out</button></Magnetic></div></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <motion.div className="pad cursor-pointer text-ink" data-cursor={phase === 'alarm' ? 'Shove' : 'Hold'} initial={false} animate={{ paddingBottom: phase === 'alarm' ? '5svh' : '20svh' }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} onPointerDown={(e) => { if (e.pointerType === 'mouse' && e.button === 0 && phase !== 'alarm') press(); }}><Squeeze word="CROWD" fills tall={0.4} /></motion.div>
        <motion.div className="absolute inset-x-0 bottom-[clamp(1.4rem,5svh,3rem)] flex justify-center" initial={{ y: 200 }} animate={ready && phase !== 'alarm' ? { y: 0 } : { y: 240 }} transition={{ ...spring, delay: ready && phase === 'idle' ? 0.9 : 0 }} inert={phase === 'alarm'}>
          <Magnetic pull={0.18}><motion.button id="hold" className="snap glass flex min-h-[76px] cursor-pointer touch-none items-center gap-4 rounded-full py-2.5 pr-8 pl-3 text-left text-ink select-none [-webkit-touch-callout:none]" animate={{ scale: held ? 0.95 : 1 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }}
            onPointerDown={(e) => { if (e.button === 0) press(); }} onPointerUp={release} onContextMenu={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release(); } }} onBlur={() => { g.current.hold = false; setHeld(false); }} onClick={(e) => { if (e.detail === 0) g.current.auto = !g.current.auto; }}>
            <svg viewBox="0 0 56 56" className="size-[54px] shrink-0" aria-hidden><circle cx="28" cy="28" r="23" fill="none" stroke="#fff6ee" strokeOpacity=".2" strokeWidth="6" /><circle ref={ring} cx="28" cy="28" r="23" fill="none" stroke="#ffd84d" strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray="100 200" strokeDashoffset="100" transform="rotate(-90 28 28)" /><motion.rect x="19.5" y="16" width="17" height="24" rx="8.5" fill="none" stroke="#ffd84d" strokeWidth="6.5" animate={{ scaleX: held ? 0.6 : 1 }} style={{ transformOrigin: '28px 28px' }} /></svg>
            <span><span className="wide block text-[clamp(1.1rem,1.7vw,1.4rem)] leading-tight">{held ? 'Keep holding' : 'Hold to let people in'}</span><span className="mt-0.5 block text-[.95rem] text-ink">{phase === 'idle' ? still ? 'See what happens when it gets too full' : 'Or just scroll and watch it fill' : held ? 'More are coming' : rolling ? 'Keep scrolling' : 'They’re leaving. Hold again'}</span></span>
          </motion.button></Magnetic>
        </motion.div>
      </div>
    </section>
  );
}
