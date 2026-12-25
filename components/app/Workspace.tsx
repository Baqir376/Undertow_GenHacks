'use client';
import { useEffect, useRef, useState } from 'react';
import { replay } from '@/lib/early';
import { MotionConfig, motion, useSpring, useTransform } from 'motion/react';
import { Cursor } from '../Cursor';
import { GlassLight, Logo } from '../Fx';
import { Silk, mood, type Mood } from '../Silk';
import { shove } from './Bento';
import { Festival } from './Festival';
import { Try } from './Try';
import { ROOM } from './ui';
import { Yours } from './Yours';

const TABS = [['try', 'Try a crowd', 'Try'], ['event', 'Real event', 'Event'], ['video', 'Your video', 'Video']] as const;
type Tab = (typeof TABS)[number][0];
const KEY = 'undertow-tips-seen', seen = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } }, mark = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private window: show the tips next time */ } };
const MOODS: Record<string, Mood> = { listening: mood('#07271e', '#1f7d60', '#134a2c', 0.45), calm: mood('#07301f', '#2fbf8a', '#1d6b3a', 0.5), rising: mood('#5a2406', '#e07a1c', '#8a1f14', 0.55, 0.5), alarm: mood('#6b0630', '#f0326c', '#4a0a3c', 0.6, 1), camera: mood('#1c2925', '#7f938b', '#2c3a36', 0.4) };

/** The light behind the chosen tab. Its front edge is quicker than its back edge, so it stretches like liquid and snaps back. */
function Pill({ at }: { at: number }) {
  const ref = useRef<HTMLSpanElement>(null), was = useRef(-1), l = useSpring(0, { stiffness: 300, damping: 28 }), r = useSpring(0, { stiffness: 300, damping: 28 }), width = useTransform(() => Math.max(0, r.get() - l.get())), squash = useTransform(() => 1 - Math.min(0.28, Math.abs(l.getVelocity() + r.getVelocity()) / 9000));
  useEffect(() => {
    const place = (jump = false) => { const b = ref.current!.parentElement!.querySelectorAll<HTMLElement>('[role=tab]')[at], L = b.offsetLeft, R = L + b.offsetWidth; if (!R) return; if (jump || was.current < 0) { l.jump(L); r.jump(R); } else { at > was.current ? (r.set(R), setTimeout(() => l.set(L), 90)) : (l.set(L), setTimeout(() => r.set(R), 90)); } was.current = at; };
    place(); const again = () => place(true); addEventListener('resize', again); document.fonts?.ready.then(again); return () => removeEventListener('resize', again);
  }, [at]);
  return <motion.span ref={ref} aria-hidden className="absolute top-1 bottom-1 left-0 -z-10 rounded-full bg-ink shadow-[0_8px_24px_-8px_var(--tone)]" style={{ x: l, width, scaleY: squash }} />;
}

export function Workspace() {
  const [tab, setTab] = useState<Tab>('try'), [dir, setDir] = useState(1), [level, setLevel] = useState('listening'), [step, setStep] = useState(0), now = useRef<Tab>('try'), i = TABS.findIndex(([k]) => k === tab);
  const show = (k: Tab) => { const at = (q: Tab) => TABS.findIndex(([t]) => t === q); if (k !== now.current) setDir(at(k) > at(now.current) ? 1 : -1); now.current = k; setTab(k); };
  useEffect(() => { const read = () => { const h = location.hash.slice(1); show(TABS.some(([k]) => k === h) ? (h as Tab) : 'try'); }; read(); addEventListener('hashchange', read); let t: ReturnType<typeof setTimeout> | undefined; if (!seen() && !location.hash) t = setTimeout(() => setStep(1), 1100); return () => { removeEventListener('hashchange', read); clearTimeout(t); }; }, []);
  useEffect(() => { const t = setTimeout(replay); return () => clearTimeout(t); }, []);
  useEffect(() => { if (level === 'alarm') shove(innerWidth / 2, innerHeight / 2, 1.2); }, [level]);
  const go = (k: Tab) => { show(k); setStep(0); history.replaceState(null, '', `#${k}`); }, end = () => { setStep(0); mark(); }, next = () => (step >= 3 ? end() : setStep(step + 1));
  return (
    <MotionConfig reducedMotion="user">
      <GlassLight />
      <div className="desk relative isolate min-h-svh overflow-x-clip pb-8" style={{ '--tone': ROOM[level] } as React.CSSProperties}>
        <Silk pick={() => MOODS[level]} className="-z-10" />
        <header className="sticky top-0 z-30 px-4 pt-4 lg:px-6">
          <motion.div className="glass flex items-center justify-between gap-2 rounded-full p-2 pl-4" initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 20 }}>
            <a href={`${process.env.NEXT_PUBLIC_BASE ?? ''}/`} className="wide flex items-center gap-2.5 text-xl text-ink no-underline" aria-label="Undertow home"><Logo /><span className="max-md:hidden">Undertow</span></a>
            <div role="tablist" aria-label="Undertow" className="relative isolate flex rounded-full bg-night/45 p-1" onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const k = TABS[(i + d + 3) % 3][0]; go(k); document.getElementById(`tab-${k}`)?.focus(); } }}>
              {TABS.map(([k, t, s]) => <button key={k} id={`tab-${k}`} role="tab" aria-selected={tab === k} aria-controls={`panel-${k}`} tabIndex={tab === k ? 0 : -1} onClick={() => go(k)} className={`snap min-h-10 cursor-pointer rounded-full px-4 font-bold transition-colors duration-200 sm:px-6 ${tab === k ? 'text-deep' : 'text-ink'}`}><span className="max-sm:hidden">{t}</span><span className="sm:hidden">{s}</span></button>)}
              <Pill at={i} />
            </div>
            <button className="btn min-h-11 px-4 md:px-5" onClick={() => { go('try'); scrollTo(0, 0); setStep(1); }} aria-label="Show me how"><span className="max-md:hidden">Show me how</span><span className="md:hidden">?</span></button>
          </motion.div>
        </header>
        <main className="px-4 pt-4 lg:px-6">
          <h1 className="vh">Undertow app</h1>
          {TABS.map(([k]) => { const on = tab === k, c = { active: on, dir, onLevel: setLevel }; return <section key={k} id={`panel-${k}`} role="tabpanel" aria-labelledby={`tab-${k}`} hidden={!on}>
            {k === 'try' ? <Try {...c} step={step} next={next} end={end} /> : k === 'event' ? <Festival {...c} /> : <Yours {...c} />}
          </section>; })}
        </main>
      </div>
      <Cursor />
    </MotionConfig>
  );
}
