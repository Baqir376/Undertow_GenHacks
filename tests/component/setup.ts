import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has no drawing, layout or video. These stand-ins let components run; real browsers cover the rest in tests/e2e.
class Seen { constructor(private cb: (e: any[]) => void) {} observe(target: Element) { this.cb([{ isIntersecting: true, intersectionRatio: 1, target }]); } unobserve() {} disconnect() {} }
class Sized { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal('IntersectionObserver', Seen); vi.stubGlobal('ResizeObserver', Sized);
vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
vi.stubGlobal('ImageData', class { data: Uint8ClampedArray; constructor(public width: number, public height: number) { this.data = new Uint8ClampedArray(width * height * 4); } });
const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 100 }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => pen), set: () => true });
HTMLCanvasElement.prototype.getContext = ((kind: string) => (kind === '2d' ? pen : null)) as any;
HTMLMediaElement.prototype.load = () => {}; HTMLMediaElement.prototype.play = async () => {}; HTMLMediaElement.prototype.pause = () => {};
URL.createObjectURL = () => 'blob:test'; URL.revokeObjectURL = () => {}; window.scrollTo = () => {};
afterEach(() => { cleanup(); localStorage.clear(); location.hash = ''; });
