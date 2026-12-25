// A crowd of little 3D people, drawn in two batches: everyone, and everyone's shadow.
// Each person is one shared model; the graphics card poses it from a few numbers per person.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SHIRT = 0, SKIN = 1, HAIR = 2, TROUSERS = 3, DARK = 4;
const BODY = 0, HEAD = 1, ARM = 2;

/** One person, 1.75 m tall, facing +z. `aPart` says which colour and which limb each point belongs to. */
function model(fine: boolean) {
  const bits: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, part: number, limb: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, tilt = 0) => {
    g.scale(sx, sy, sz); if (tilt) g.rotateX(tilt); g.translate(x, y, z); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[2 * i] = part; a[2 * i + 1] = limb; }
    g.setAttribute('aPart', new THREE.BufferAttribute(a, 2)); bits.push(g);
  };
  const r = fine ? 12 : 8, s = fine ? 6 : 5;
  for (const d of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.092, 0.6, 2, s), TROUSERS, BODY, d * 0.105, 0.4, 0);
    add(new THREE.CapsuleGeometry(0.066, 0.4, 2, s), SHIRT, ARM, d * 0.3, 1.1, 0);
    add(new THREE.SphereGeometry(0.07, s, 4), SKIN, ARM, d * 0.3, 0.82, 0.01);
    add(new THREE.SphereGeometry(0.024, 6, 4), DARK, HEAD, d * 0.066, 1.585, 0.166);
  }
  add(new THREE.CapsuleGeometry(0.21, 0.3, 3, r), SHIRT, BODY, 0, 1.08, 0, 1.12, 1, 0.76);
  add(new THREE.SphereGeometry(0.18, r + 2, r - 2), SKIN, HEAD, 0, 1.57, 0);
  add(new THREE.SphereGeometry(0.196, r + 2, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, HEAD, 0, 1.585, -0.012, 1, 1, 1, -0.5);
  return mergeGeometries(bits)!;
}

const COMMON = /* glsl */ `
attribute vec4 iA; // x, z, facing, size
attribute vec4 iB; // head turn, arms up, height off the ground, lean
vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }`;

const SHIRTS = ['#ffffff', '#ffd84d', '#ff2e74', '#ffffff', '#ff9226', '#ff8fb3', '#ffffff', '#06382b', '#ffd84d', '#ffe3ec', '#ff2e74', '#8ff0c4'];
const SKINS = ['#f2c39b', '#c98a5b', '#8a5a3a', '#e5ab7c', '#5f3d28', '#d99c6c'], HAIRS = ['#2a1c17', '#5b3a26', '#15110f', '#a86b36', '#e2b45f', '#33241f', '#b9b4c0', '#1b1a22'];

export type People = { group: THREE.Group; a: Float32Array; b: Float32Array; commit: (n: number) => void; pack: { value: number }; wash: { value: THREE.Vector4 }; dispose: () => void };

export function makePeople(max: number, fine = true, seed = 7): People {
  let q = seed; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647), pick = (l: string[]) => new THREE.Color(l[Math.floor(rnd() * l.length)]);
  const a = new Float32Array(max * 4), b = new Float32Array(max * 4), shirt = new Float32Array(max * 3), skin = new Float32Array(max * 3), hair = new Float32Array(max * 3);
  for (let i = 0; i < max; i++) { pick(SHIRTS).toArray(shirt, i * 3); pick(SKINS).toArray(skin, i * 3); pick(HAIRS).toArray(hair, i * 3); }
  const base = model(fine), g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'aPart']) g.setAttribute(k, base.attributes[k]);
  const A = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage), B = new THREE.InstancedBufferAttribute(b, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iShirt', new THREE.InstancedBufferAttribute(shirt, 3)); g.setAttribute('iSkin', new THREE.InstancedBufferAttribute(skin, 3)); g.setAttribute('iHair', new THREE.InstancedBufferAttribute(hair, 3));

  const pack = { value: 0 }, wash = { value: new THREE.Vector4(1, 1, 1, 0) }, mat = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPack = pack; s.uniforms.uWash = wash;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nattribute vec2 aPart; attribute vec3 iShirt; attribute vec3 iSkin; attribute vec3 iHair; varying vec3 vCol; uniform float uPack; uniform vec4 uWash;`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal;
        if (aPart.y > 1.5) objectNormal = rx(objectNormal, -iB.y * 2.9); else if (aPart.y > 0.5) objectNormal = ry(objectNormal, iB.x);
        objectNormal = ry(objectNormal, iA.z);`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; float hgt = position.y;
        if (aPart.y > 1.5) { vec3 pv = vec3(sign(position.x) * 0.28, 1.31, 0.0); transformed = pv + rx(position - pv, -iB.y * 2.9); }
        else if (aPart.y > 0.5) transformed = ry(position, iB.x);
        transformed = ry(transformed, iA.z) * iA.w; transformed.x += iB.w * transformed.y; transformed += vec3(iA.x, iB.z, iA.y);
        vec3 col = aPart.x < 0.5 ? iShirt : aPart.x < 1.5 ? iSkin : aPart.x < 2.5 ? iHair : aPart.x < 3.5 ? vec3(0.012, 0.075, 0.058) : vec3(0.012);
        // the tighter the crowd, the less light reaches the ground between people
        col = mix(col, uWash.rgb * (0.3 + 0.95 * sqrt(dot(col, vec3(0.3, 0.55, 0.15)))), uWash.a); // the alarm floods everyone with its colour
        vCol = col * mix(1.0, mix(0.28, 1.0, smoothstep(0.35, 1.5, hgt)), uPack);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vCol;');
  };
  const crowd = new THREE.Mesh(g, mat); crowd.frustumCulled = false;

  const sq = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), sg = new THREE.InstancedBufferGeometry(); sg.index = sq.index; for (const k of ['position', 'uv']) sg.setAttribute(k, sq.attributes[k]); sg.setAttribute('iA', A); sg.setAttribute('iB', B);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: `${COMMON}\nvarying vec2 vUv; varying float vK; void main() { vUv = uv; float k = iA.w / (1.0 + iB.z * 0.9); vec4 mv = modelViewMatrix * vec4(position * vec3(1.35, 1.0, 0.95) * k + vec3(iA.x + 0.2 + iB.z * 0.25, 0.012, iA.y + 0.1), 1.0); vK = k * k * (1.0 - smoothstep(12.0, 34.0, -mv.z) * 0.8); gl_Position = projectionMatrix * mv; }`, fragmentShader: `varying vec2 vUv; varying float vK; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.01, 0.13, 0.1, 0.5 * vK * pow(max(0.0, 1.0 - d), 1.3)); }` });
  const shadow = new THREE.Mesh(sg, sm); shadow.frustumCulled = false; shadow.renderOrder = -1;
  const group = new THREE.Group(); group.add(shadow, crowd);
  return { group, a, b, pack, wash, commit: (n) => { g.instanceCount = sg.instanceCount = n; A.needsUpdate = B.needsUpdate = true; }, dispose: () => { g.dispose(); sg.dispose(); base.dispose(); sq.dispose(); mat.dispose(); sm.dispose(); } };
}
