// One model of a security camera, described as plain parts so two engines can build it:
// Spline when a scene link is set, Three.js otherwise. Units are centimetres.
export type Part = { type: 'Cube' | 'Cylinder' | 'Sphere' | 'Torus'; pos: [number, number, number]; size: [number, number, number]; round?: number; turn?: [number, number, number]; color: string; rough: number; metal?: number; glow?: boolean };

export const STAND: Part[] = [
  { type: 'Cylinder', pos: [0, 98, -58], size: [58, 10, 58], color: '#f4f6fb', rough: 0.4 },
  { type: 'Cylinder', pos: [0, 66, -58], size: [15, 62, 15], color: '#ffd84d', rough: 0.35 },
  { type: 'Sphere', pos: [0, 34, -58], size: [30, 30, 30], color: '#f4f6fb', rough: 0.35 },
];
/** These parts turn to follow the pointer, around the ball joint. */
export const JOINT: [number, number, number] = [0, 34, -58];
export const HEAD: Part[] = [
  { type: 'Cube', pos: [0, -24, 38], size: [76, 66, 150], round: 26, color: '#ffffff', rough: 0.32 },
  { type: 'Cube', pos: [0, 14, 52], size: [88, 10, 172], round: 5, color: '#ff2e74', rough: 0.35 },
  { type: 'Cylinder', pos: [0, -24, 116], size: [62, 14, 62], turn: [90, 0, 0], color: '#06382b', rough: 0.3 },
  { type: 'Torus', pos: [0, -24, 123], size: [58, 58, 7], color: '#ffd84d', rough: 0.25, metal: 0.8 },
  { type: 'Sphere', pos: [0, -24, 114], size: [44, 44, 32], color: '#04251d', rough: 0.05, metal: 0.2 },
  { type: 'Sphere', pos: [-9, -14, 128], size: [8, 8, 4], color: '#ffffff', rough: 0.1, glow: true },
  { type: 'Sphere', pos: [27, -48, 113], size: [7, 7, 6], color: '#ff9226', rough: 0.3, glow: true },
];
