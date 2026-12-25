'use client';
import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { HEAD, JOINT, STAND, type Part } from '@/lib/camera-model';
import { Studio } from './Studio';

export function Piece({ p }: { p: Part }) {
  const [w, h, d] = p.size, mat = <meshPhysicalMaterial color={p.color} roughness={p.rough} metalness={p.metal ?? 0} clearcoat={p.rough < 0.2 ? 1 : 0.35} emissive={p.glow ? p.color : '#000'} emissiveIntensity={p.glow ? 1.6 : 0} />, rot = (p.turn ?? [0, 0, 0]).map((a) => (a * Math.PI) / 180) as [number, number, number];
  if (p.type === 'Cube') return <RoundedBox args={[w, h, d]} radius={p.round ?? 1} smoothness={6} position={p.pos}>{mat}</RoundedBox>;
  return <mesh position={p.pos} rotation={rot} scale={p.type === 'Sphere' ? [w / 2, h / 2, d / 2] : 1}>{p.type === 'Cylinder' ? <cylinderGeometry args={[w / 2, w / 2, h, 48]} /> : p.type === 'Torus' ? <torusGeometry args={[w / 2, d / 2, 20, 56]} /> : <sphereGeometry args={[1, 40, 28]} />}{mat}</mesh>;
}

/** Turns to whichever card it is told to look at. */
function Model({ look }: { look: React.RefObject<number> }) {
  const joint = useRef<THREE.Group>(null), beam = useRef<THREE.Mesh>(null), root = useRef<THREE.Group>(null), cone = useMemo(() => { const g = new THREE.ConeGeometry(120, 330, 48, 1, true); g.translate(0, -165, 0); g.rotateX(-Math.PI / 2); return g; }, []);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime, x = (look.current! - 1) * 0.92, k = 1 - Math.exp(-4.5 * dt);
    joint.current!.rotation.y += (x - joint.current!.rotation.y) * k; joint.current!.rotation.x += (0.62 + 0.03 * Math.sin(t * 1.3) - joint.current!.rotation.x) * k; root.current!.position.y = 2 + Math.sin(t * 1.1) * 2;
  });
  return (
    <group ref={root}>
      {STAND.map((p, i) => <Piece key={i} p={p} />)}
      <group ref={joint} position={JOINT}>{HEAD.map((p, i) => <Piece key={i} p={p} />)}
        <mesh ref={beam} geometry={cone} position={[0, -24, 118]}><shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide} vertexShader="varying float v; void main(){ v = position.z / 330.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }" fragmentShader="varying float v; void main(){ gl_FragColor = vec4(1.0, 0.9, 0.45, 0.85 * pow(max(0.0, 1.0 - v), 1.8)); }" /></mesh>
      </group>
    </group>
  );
}

export default function CameraStage({ look, on }: { look: React.RefObject<number>; on: boolean }) {
  return <Canvas resize={{ offsetSize: true }} dpr={[1, 1.75]} frameloop={on ? 'always' : 'never'} camera={{ fov: 30, near: 10, far: 3000, position: [0, -40, 640] }} gl={{ alpha: true, toneMapping: THREE.NeutralToneMapping }} style={{ pointerEvents: 'none' }}><Studio power={0.75} /><Model look={look} /></Canvas>;
}
