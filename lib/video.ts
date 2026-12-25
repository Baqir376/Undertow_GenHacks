import { FlowMeter, toGray } from './engine/flow.js';

export const asset = (p: string) => `${process.env.NEXT_PUBLIC_BASE ?? ''}/data/${p}`;

function seek(video: HTMLVideoElement, t: number) {
  return new Promise<void>((ok, bad) => {
    const done = () => { clearTimeout(timer); video.removeEventListener('seeked', done); ok(); };
    const timer = setTimeout(() => { video.removeEventListener('seeked', done); bad(new Error('The browser could not read this part of the video.')); }, 8000);
    video.addEventListener('seeked', done); video.currentTime = t;
  });
}

/** Steps through a video at exact times and measures how each block of the picture drifts. */
export async function* motionOf(video: HTMLVideoElement, fps: number, W: number, signal?: AbortSignal) {
  const H = Math.round((W * video.videoHeight) / video.videoWidth / 2) * 2, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true })!, meter = new FlowMeter(W, H, { gx: 8, gy: 5, fps }), n = Math.floor(video.duration * fps);
  for (let i = 0; i < n; i++) {
    if (signal?.aborted) return;
    await seek(video, i / fps + 0.001);
    g.drawImage(video, 0, 0, W, H);
    const v = meter.push(toGray(g.getImageData(0, 0, W, H).data, new Float32Array(W * H)));
    if (v) yield { v: v as Float32Array, i, n };
  }
}

export function fit(canvas: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] {
  const d = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  const g = canvas.getContext('2d')!; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  return [g, w, h];
}
