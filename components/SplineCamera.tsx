'use client';
import { useEffect, useRef } from 'react';
import Spline from '@splinetool/react-spline';
import type { Application, SPEObject } from '@splinetool/runtime';
import { HEAD, JOINT, STAND, type Part } from '@/lib/camera-model';

/** The security camera, running in Spline. */
export default function SplineCamera({ scene, onFail }: { scene: string; onFail: () => void }) {
  const head = useRef<SPEObject | null>(null), raf = useRef(0), aim = useRef([0, 0]);
  useEffect(() => { const m = (e: PointerEvent) => { aim.current = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; }; addEventListener('pointermove', m, { passive: true }); return () => { removeEventListener('pointermove', m); cancelAnimationFrame(raf.current); }; }, []);
  async function load(app: Application) {
    try {
      head.current = app.findObjectByName('Camera') ?? null;
      if (!head.current) {
        app.setBackgroundColor('#ffc2d4');
        const root = await app.createObject('Group', { name: 'Undertow', scale: 2.1, rotation: [0, -28, 0] }), joint = await app.createObject('Group', { name: 'Camera', parent: root, position: JOINT });
        const put = (p: Part, parent: SPEObject) => app.createObject(p.type, { parent, position: p.pos, rotation: p.turn ?? [0, 0, 0], width: p.size[0], height: p.size[1], depth: p.size[2], cornerRadius: p.round ?? 0, material: { color: p.color, roughness: p.rough } as any });
        await Promise.all([...STAND.map((p) => put(p, root)), ...HEAD.map((p) => put(p, joint))]); head.current = joint;
      }
      let x = 0, y = 0; const turn = () => { x += (aim.current[0] - x) * 0.08; y += (aim.current[1] - y) * 0.08; if (head.current) { head.current.rotation.y = x * 0.75; head.current.rotation.x = 0.1 + y * 0.42; } raf.current = requestAnimationFrame(turn); }; turn();
    } catch (e) { console.warn('Spline scene could not be prepared', e); onFail(); }
  }
  return <Spline scene={scene} onLoad={load} className="h-full w-full" />;
}
