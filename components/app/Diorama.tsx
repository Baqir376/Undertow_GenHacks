'use client';
import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { useState } from 'react';
import * as THREE from 'three';
import { AREA } from '@/lib/engine/sim.js';
import { HEAD, STAND, JOINT } from '@/lib/camera-model';
import { makePeople } from '@/lib/people';
import { Piece } from '../CameraStage';
import { Studio } from '../Studio';

const TONE: Record<string, THREE.Color> = { listening: new THREE.Color('#1d6b56'), calm: new THREE.Color('#4fdda0'), rising: new THREE.Color('#ff9226'), alarm: new THREE.Color('#ff2e74'), camera: new THREE.Color('#7f938b') };
const GLOW: Record<string, THREE.Color> = { listening: new THREE.Color('#58c7b4'), calm: new THREE.Color('#4fdda0'), rising: new THREE.Color('#ff9226'), alarm: new THREE.Color('#ff2e74'), camera: new THREE.Color('#a9bdb5') };
const MAX = 2300, SEE = { uT: { value: 0 }, uC: { value: new THREE.Color('#58c7b4') } }, HALO = { uC: { value: new THREE.Color('#58c7b4') } };
/** What the camera can see: a pyramid from its lens to the four corners of the crowd. */
function pyramid() { const a = [0, 5.1, -7.4], c = [[-11.6, 0.1, -7.6], [11.6, 0.1, -7.6], [11.6, 0.1, 8.1], [-11.6, 0.1, 8.1]], v: number[] = [], d: number[] = []; for (let i = 0; i < 4; i++) { v.push(...a, ...c[i], ...c[(i + 1) % 4]); d.push(0, 1, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(d, 1)); return g; }

/** The simulated crowd as a model on a table. It only shows the simulation; the detector never reads this view. */
function Model({ sim, level }: { sim: React.RefObject<any>; level: React.RefObject<string> }) {
  const people = useMemo(() => makePeople(MAX, false, 21), []), at = useMemo(() => ({ x: new Float32Array(MAX), z: new Float32Array(MAX), size: new Float32Array(MAX), face: Float32Array.from({ length: MAX }, () => (Math.random() - 0.5) * 1.6) }), []);
  const scan = useRef<THREE.Mesh>(null), halo = useRef<THREE.ShaderMaterial>(null), sight = useMemo(pyramid, []), slab = useRef<THREE.Group>(null), cam = useRef<THREE.Group>(null); useEffect(() => () => people.dispose(), [people]);
  useFrame((st, dt) => {
    const s = sim.current; if (!s) return; dt = Math.min(dt, 0.05); const k = 1 - Math.exp(-9 * dt), g = 1 - Math.exp(-8 * dt), { a, b } = people, T = st.clock.elapsedTime; let i = 0;
    const tone = TONE[level.current!] ?? TONE.listening, loud = level.current === 'alarm' ? 0.6 : level.current === 'rising' ? 0.5 : 0, q = people.wash.value; q.x += (tone.r - q.x) * g; q.y += (tone.g - q.y) * g; q.z += (tone.b - q.z) * g; q.w += (loud - q.w) * g * 0.6;
    people.pack.value += (Math.min(1, s.density / 5.5) - people.pack.value) * g;
    s.each((x: number, y: number, p: any) => {
      if (i >= MAX) return; const hop = s.mode === 'jump' ? Math.abs(Math.sin(Math.PI * 2 * (s.t + 0.12 * p.beat))) : 0, X = x - AREA.w / 2 - s.cam[0], Z = y - AREA.h / 2 - s.cam[1] + 0.12 * hop, o = i * 4;
      if (at.size[i] < 0.03 || Math.abs(X - at.x[i]) > 3) { at.x[i] = X; at.z[i] = Z; at.size[i] = Math.min(at.size[i], 0.05); } at.x[i] += (X - at.x[i]) * k; at.z[i] += (Z - at.z[i]) * k; at.size[i] += ((Math.abs(at.x[i]) < 12.1 && Math.abs(at.z[i]) < 8.4 ? 0.92 : 0) - at.size[i]) * g;
      a[o] = at.x[i]; a[o + 1] = at.z[i]; a[o + 2] = s.mode === 'walk' ? Math.PI / 2 : at.face[i]; a[o + 3] = at.size[i];
      b[o] = 0.5 * Math.sin(T * 0.6 + i); b[o + 1] += ((s.mode === 'jump' ? 0.9 : s.mode === 'sway' ? 0.95 : 0) - b[o + 1]) * g; b[o + 2] += (0.3 * Math.abs(Math.sin(T * 7 + (i % 9) * 0.09)) * (s.mode === 'jump' ? 1 : 0) - b[o + 2]) * 0.4; i++;
    });
    const n = i; for (; i < MAX; i++) { at.size[i] *= 1 - g; a[i * 4 + 3] = at.size[i] < 0.03 ? 0 : at.size[i]; } people.commit(n < MAX ? MAX : n);
    if (scan.current) { const m = scan.current.material as THREE.ShaderMaterial; m.uniforms.uT.value = T; (m.uniforms.uC.value as THREE.Color).lerp(GLOW[level.current!] ?? GLOW.listening, g); (halo.current!.uniforms.uC.value as THREE.Color).copy(m.uniforms.uC.value); }
    const mat = ((slab.current!.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial); mat.color.lerp(TONE[level.current!] ?? TONE.listening, 1 - Math.exp(-5 * dt));
    const shake = s.mode === 'camera' ? 1 : 0; cam.current!.rotation.z = shake * 0.28 * Math.cos(T * 3.2); cam.current!.rotation.x = 0.62 + shake * 0.18 * Math.sin(T * 3.2);
  });
  return (
    <group position-y={-1.2}>
      <group ref={slab}><RoundedBox args={[25, 1, 17.6]} radius={0.45} smoothness={5} position={[0, -0.5, 0]}><meshStandardMaterial color="#1d6b56" roughness={0.5} /></RoundedBox></group>
      <primitive object={people.group} />
      <group position={[0, 0, -8.9]}>
        <mesh position={[0, 2.9, 0]}><cylinderGeometry args={[0.13, 0.13, 6.2, 24]} /><meshStandardMaterial color="#fff" roughness={0.4} /></mesh>
        <group position={[0, 5.4, 0.75]} scale={0.0125}>{STAND.map((p, i) => <Piece key={i} p={p} />)}<group ref={cam} position={JOINT} rotation-x={0.62}>{HEAD.map((p, i) => <Piece key={i} p={p} />)}</group></group>
      </group>
      <mesh ref={scan} geometry={sight} renderOrder={5}><shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} uniforms={SEE} vertexShader="attribute float d; varying float v; void main(){ v = d; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }" fragmentShader="varying float v; uniform float uT; uniform vec3 uC; void main(){ float line = exp(-pow((v - fract(uT * 0.3)) * 26.0, 2.0)); gl_FragColor = vec4(uC, 0.06 + 0.16 * (1.0 - v) + 0.34 * line); }" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1.02, 0.6]}><planeGeometry args={[44, 34]} /><shaderMaterial ref={halo} transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={HALO} vertexShader="varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }" fragmentShader="varying vec2 u; uniform vec3 uC; void main(){ vec2 d = abs(u - 0.5) * vec2(44.0, 34.0) - vec2(11.9, 8.1); float r = length(max(d, 0.0)); gl_FragColor = vec4(uC, 0.55 * pow(max(0.0, 1.0 - r / 7.0), 2.2)); }" /></mesh>
    </group>
  );
}

export default function Diorama({ sim, level, live, onUp }: { sim: React.RefObject<any>; level: React.RefObject<string>; live: boolean; onUp: () => void }) {
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas resize={{ offsetSize: true }} dpr={dpr} frameloop={live ? 'always' : 'never'} camera={{ fov: 32, near: 1, far: 120, position: [-10, 21, 29] }} onCreated={({ camera, size }) => { requestAnimationFrame(() => requestAnimationFrame(onUp)); camera.position.multiplyScalar(Math.max(1, Math.min(1.7, 1.42 / (size.width / size.height))) * 1.22); }} gl={{ alpha: true, toneMapping: THREE.NeutralToneMapping }} className="cursor-grab touch-pan-y active:cursor-grabbing">
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.5, d - 0.3))} flipflops={4} />
      <Studio /><Model sim={sim} level={level} />
      <OrbitControls enablePan={false} enableZoom={false} target={[0, -2.4, 0]} minPolarAngle={0.05} maxPolarAngle={1.3} rotateSpeed={0.6} />
    </Canvas>
  );
}
