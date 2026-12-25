'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { hasWebGL } from '@/lib/webgl';
import { SPLINE_SCENE } from '@/lib/spline';
import { Rise, Tilt } from './Fx';

const SplineCamera = dynamic(() => import('./SplineCamera'), { ssr: false }), CameraStage = dynamic(() => import('./CameraStage'), { ssr: false });

const WHY = [
  ['Motion, not faces', 'It never looks for faces and never counts heads. It only measures how patches of the picture move.'],
  ['Nothing leaves your computer', 'The video is read inside your browser. There’s no upload and no account.'],
  ['You can see why', 'There’s no hidden AI model. One graph shows the rhythm it found and the line it crossed.'],
];

/** The camera hangs in the middle of the stage and lights up each reason in turn, all by itself. */
export function Watcher() {
  const ref = useRef<HTMLDivElement>(null), near = useInView(ref, { once: true, margin: '500px' }), on = useInView(ref, { margin: '0px 0px 300px 0px' }), look = useRef(0), [lit, setLit] = useState(0), [engine, setEngine] = useState<'wait' | 'spline' | 'three' | 'none'>('wait');
  useEffect(() => { if (near) setEngine(!hasWebGL() ? 'none' : SPLINE_SCENE ? 'spline' : 'three'); }, [near]);
  useEffect(() => { if (!on) return; const t = setInterval(() => { look.current = (look.current + 1) % 3; setLit(look.current); }, 2600); return () => clearInterval(t); }, [on]);
  const point = (i: number) => { look.current = i; setLit(i); };
  return (
    <section id="why" data-mood="why" className="band pad relative">
      <div className="relative mx-auto max-w-[62rem] text-center"><Rise className="m-0" text="All it needs is one still camera." /><p className="lead mx-auto mt-5 mb-0">Point it down at the crowd and leave it there. Undertow does the watching.</p></div>
      <div ref={ref} className={`relative mx-auto w-full max-w-[84rem] ${engine === 'none' ? 'h-16' : 'h-[min(56svh,30rem)] lg:h-[34rem]'}`}>
        {engine === 'spline' && <><SplineCamera scene={SPLINE_SCENE} onFail={() => setEngine('three')} /><a className="absolute top-0 right-0 text-[.85rem] font-semibold text-ink underline" href="https://spline.design">Made with Spline</a></>}
        {engine === 'three' && <CameraStage look={look} on={on} />}
      </div>
      <div className={`relative mx-auto grid max-w-[84rem] gap-4 lg:grid-cols-3 ${engine === 'none' ? '' : '-mt-4 lg:-mt-24'}`}>
        {WHY.map(([t, d], i) => (
          <motion.div key={t} onPointerEnter={() => point(i)} initial={{ y: 90, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true, amount: 0.2 }} transition={{ type: 'spring', stiffness: 110, damping: 17, delay: i * 0.09 }}>
            <motion.div className="h-full" animate={{ y: lit === i ? -14 : 0, scale: lit === i ? 1.03 : 1, color: lit === i ? '#06382b' : '#fff6ee' }} transition={{ type: 'spring', stiffness: 160, damping: 16, color: { duration: 0 } }}>
              <Tilt max={7} className="glass rounded-[2rem] p-8"><motion.span className="absolute inset-0 -z-10 rounded-[2rem] bg-butter" initial={false} animate={{ opacity: lit === i ? 1 : 0 }} transition={{ duration: 0.15 }} aria-hidden /><h3 className="m-0 mb-3">{t}</h3><p className="m-0">{d}</p></Tilt>
            </motion.div>
          </motion.div>))}
      </div>
    </section>
  );
}
