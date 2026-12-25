'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Soft studio light, made in the browser: no image to download. */
export function Studio({ power = 0.55 }: { power?: number }) {
  const { gl, scene } = useThree(); gl.debug.checkShaderErrors = false; // checking makes the page wait for the graphics card
  useEffect(() => { const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = rt.texture; scene.environmentIntensity = power; return () => { scene.environment = null; rt.dispose(); pm.dispose(); }; }, [gl, scene, power]);
  return <><directionalLight position={[-5, 11, 6]} intensity={2.1} color="#fff6ea" /><hemisphereLight args={['#ffffff', '#c9d2ea', 0.7]} /></>;
}
