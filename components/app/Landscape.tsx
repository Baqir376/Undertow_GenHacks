'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { LAND, SEA, land, periodAt, type Festival, type Judged } from '@/lib/terrain';

const TONE: Record<string, string> = { calm: '#2fbf8a', rising: '#ff9226', alarm: '#ff2e74', camera: '#a9bdb5' };
const VERT = 'attribute vec3 tone; varying vec3 p, n, c; void main() { p = position; n = normal; c = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// ground that glows once it has been reached: green hills when calm, and whatever breaks the surface burns
const FRAG = /* glsl */ `
varying vec3 p, n, c; uniform float uAt, uSea; uniform vec2 uHot;
float line(float v, float w) { float d = abs(fract(v - .5) - .5) / fwidth(v); return 1. - smoothstep(w - .5, w + .5, d); }
void main() {
  vec3 N = normalize(n); float sun = max(0., dot(N, normalize(vec3(-.55, .7, .45)))), side = max(0., dot(N, normalize(vec3(.8, .25, .5)))), up = clamp(p.y / uSea, 0., 1.), over = smoothstep(uSea - .05, uSea + .25, p.y);
  vec3 low = vec3(.006, .045, .033), col = mix(low, c * .42, up * up) * (.35 + 1.25 * sun) + c * .10 * side; col = mix(col, mix(c, vec3(1., .80, .30), smoothstep(uSea + .6, uSea + 3., p.y)) * (.45 + .85 * sun), over);
  float grid = max(line(p.x / ${(LAND.w / 55.66).toFixed(5)} / 5., .5), line((p.z / ${LAND.d.toFixed(1)}) * 8., .5)); col += c * grid * (.10 + .25 * up);
  float past = 1. - smoothstep(uAt - .02, uAt + .02, p.x); vec3 dark = vec3(.008, .05, .038) * (.6 + sun) + vec3(.05, .2, .15) * grid * .5; col = mix(dark, col, past);
  col += vec3(1., .96, .9) * exp(-pow((p.x - uAt) * 13., 2.)) * (.55 + up); // the slice you are holding
  col += vec3(1.) * .5 * exp(-dot(p.xz - uHot, p.xz - uHot) * 9.); gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

/** Words around the landscape. They are ordinary page text, moved into place each frame. */
const TAGS: { text: string; at: (d: Festival) => [number, number, number]; strong?: boolean }[] = [
  ...[50, 40, 30, 20, 10, 0].map((m) => ({ text: m ? `${m} min` : 'opening', at: (d: Festival): [number, number, number] => { const n = d.t.length, i = d.t.findIndex((t) => t >= -m * 60); return [((i < 0 ? n - 1 : i) / (n - 1) - 0.5) * LAND.w, 0, LAND.d / 2 + 0.9]; } })),
  ...[3, 10, 30].map((s) => ({ text: `${s} s`, at: (): [number, number, number] => [-LAND.w / 2 - 0.9, 0, (Math.log(s / LAND.quick) / Math.log(LAND.slow / LAND.quick) - 0.5) * LAND.d] })),
  { text: 'alarm level', at: () => [-LAND.w / 2 + 1.6, SEA + 0.35, -LAND.d / 2], strong: true },
];

function Ground({ d, res, pos, onScrub, onTip, tags }: { tags: React.RefObject<HTMLDivElement | null>; d: Festival; res: Judged[]; pos: number; onScrub: (i: number) => void; onTip: (t: string) => void }) {
  const { h, raw, n } = useMemo(() => land(d, res), [d, res]), { camera, size, pointer, gl } = useThree(), still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []), X = (i: number) => (i / (n - 1) - 0.5) * LAND.w;
  gl.debug.checkShaderErrors = false;
  const geo = useMemo(() => {
    const { nz } = LAND, p = new Float32Array(n * nz * 3), c = new Float32Array(n * nz * 3), ix: number[] = [], col = new THREE.Color(); for (let i = 0; i < n; i++) { col.set(TONE[res[i].level]); for (let z = 0; z < nz; z++) { const o = 3 * (i * nz + z); p[o] = X(i); p[o + 1] = h[i * nz + z]; p[o + 2] = (z / (nz - 1) - 0.5) * LAND.d; col.toArray(c, o); if (i < n - 1 && z < nz - 1) { const a = i * nz + z; ix.push(a, a + 1, a + nz, a + 1, a + nz + 1, a + nz); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('tone', new THREE.BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }, [h, res]);
  useEffect(() => () => geo.dispose(), [geo]);
  const uni = useMemo(() => ({ uAt: { value: -LAND.w }, uSea: { value: SEA }, uHot: { value: new THREE.Vector2(99, 99) } }), []), lean = useRef(new THREE.Vector2()), sheet = useRef<THREE.Mesh>(null), mat = useRef<THREE.ShaderMaterial>(null), v = useMemo(() => new THREE.Vector3(), []), spots = useMemo(() => TAGS.map((t) => t.at(d)), [d]);
  useFrame((_, dt) => {
    const k = still ? 1 : 1 - Math.exp(-14 * dt), u = mat.current!.uniforms; u.uAt.value += (X(pos) - u.uAt.value) * k; sheet.current!.position.x = u.uAt.value;
    lean.current.lerp(still ? new THREE.Vector2() : pointer, 1 - Math.exp(-3 * dt)); const slim = size.width < 620, far = slim ? 1.42 * Math.max(1, 1.05 / (size.width / size.height)) : Math.max(1, 2.35 / (size.width / size.height)), a = (slim ? -1.16 : -0.32) + // on a phone, look along the hour instead of across it
      lean.current.x * 0.16, r = 23 * far; camera.position.set(Math.sin(a) * r, 12.5 * far + lean.current.y * -2, Math.cos(a) * r); camera.lookAt(-0.2, 1.1, 0.5); camera.updateMatrixWorld();
    const el = tags.current?.children; if (el) spots.forEach((s, i) => { v.set(...s).project(camera); (el[i] as HTMLElement).style.opacity = slim && (i === 1 || i === 3 || i === 4) ? '0' : '1'; (el[i] as HTMLElement).style.transform = `translate(${Math.min(size.width - 34, Math.max(TAGS[i].strong ? 58 : 18, ((v.x + 1) / 2) * size.width)).toFixed(1)}px, ${((1 - v.y) / 2 * size.height).toFixed(1)}px) translate(-50%, -50%)`; });
  });
  const at = (e: ThreeEvent<PointerEvent>) => Math.round(Math.min(1, Math.max(0, e.point.x / LAND.w + 0.5)) * (n - 1));
  const tell = (e: ThreeEvent<PointerEvent>) => { const i = at(e), z = Math.round(Math.min(1, Math.max(0, e.point.z / LAND.d + 0.5)) * (LAND.nz - 1)); mat.current!.uniforms.uHot.value.set(e.point.x, e.point.z); onTip(`${Math.round(-d.t[i] / 60)} minutes before, a ${periodAt(z / (LAND.nz - 1)).toFixed(0)}-second rhythm: ${raw[i * LAND.nz + z].toFixed(1)}× the background`); };
  return (
    <group>
      <mesh geometry={geo} onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); onScrub(at(e)); }} onPointerMove={(e) => { e.stopPropagation(); if (e.buttons) onScrub(at(e)); tell(e); }} onPointerOut={() => { mat.current!.uniforms.uHot.value.set(99, 99); onTip(''); }}><shaderMaterial ref={mat} vertexShader={VERT} fragmentShader={FRAG} uniforms={uni} side={THREE.DoubleSide} /></mesh>
      {/* the surface: the alarm level. Calm crowds stay under it. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, SEA, 0]} raycast={() => null}><planeGeometry args={[LAND.w + 0.6, LAND.d + 0.6]} /><meshBasicMaterial color="#9ff5d2" transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <mesh ref={sheet} rotation-y={Math.PI / 2} position={[0, 2.7, 0]} raycast={() => null}><planeGeometry args={[LAND.d + 0.8, 5.4]} /><meshBasicMaterial color="#fff6ee" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}
/** A real festival as a landscape. (offsetSize: measure the box itself, not how it looks while its card is still turning in.) The clear sheet is the alarm level: when a hill breaks through it, the alarm sounds. */
export default function Landscape({ live, ...p }: { d: Festival; res: Judged[]; pos: number; live: boolean; onScrub: (i: number) => void; onTip: (t: string) => void }) {
  const [dpr, setDpr] = useState(1.6), tags = useRef<HTMLDivElement>(null);
  return <div className="relative h-full"><Canvas resize={{ offsetSize: true }} dpr={dpr} frameloop={live ? 'always' : 'never'} camera={{ fov: 30, near: 1, far: 140, position: [-8, 12, 24] }} gl={{ alpha: true, antialias: true }} className="touch-pan-y"><PerformanceMonitor onDecline={() => setDpr((v) => Math.max(0.6, v - 0.3))} flipflops={4} /><Ground {...p} tags={tags} /></Canvas><div ref={tags} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>{TAGS.map((t) => <span key={t.text} className={`absolute top-0 left-0 text-[.875rem] font-bold whitespace-nowrap ${t.strong ? 'rounded-full bg-ink px-3 py-0.5 text-deep' : 'text-soft'}`}>{t.text}</span>)}</div></div>;
}
