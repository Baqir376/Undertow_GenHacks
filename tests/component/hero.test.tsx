import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Hero } from '@/components/Hero';
import { W } from '@/lib/world';

const wait = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)));
beforeEach(() => { Object.assign(W, { p: 0, still: true }); });
const start = () => { render(<Hero ready />); return document.getElementById('hold')!; };

describe('Hold to let people in', () => {
  it('says what Undertow does before anything else', () => { start(); expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Packed crowds.*sway.*You can’t see it/); expect(screen.getByText(/warns people when a crowd/)).toBeInTheDocument(); });
  it('fills only while held, and empties again after', async () => { const b = start(); fireEvent.pointerDown(b, { button: 0 }); await wait(700); const full = W.p; expect(full).toBeGreaterThan(0.03); expect(b).toHaveTextContent('Keep holding'); fireEvent.pointerUp(b); await wait(700); expect(W.p).toBeLessThan(full); expect(b).toHaveTextContent('Hold again'); });
  it('a quick tap still lets a group in', async () => { const b = start(); fireEvent.pointerDown(b, { button: 0 }); fireEvent.pointerUp(b); await wait(200); expect(W.p).toBeGreaterThan(0.08); });
  it('works with the space bar', async () => { const b = start(); fireEvent.keyDown(b, { key: ' ' }); await wait(500); expect(b).toHaveTextContent('Keep holding'); fireEvent.keyUp(b, { key: ' ' }); expect(b).not.toHaveTextContent('Keep holding'); });
  it('takes the same time on a slow computer', async () => { // regression: at 5 frames a second the hold once took over 40 s
    const b = start(), real = requestAnimationFrame; vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => setTimeout(() => f(performance.now()), 200)); await wait(300); const p0 = W.p, t0 = performance.now(); fireEvent.pointerDown(b, { button: 0 }); await wait(2500); vi.stubGlobal('requestAnimationFrame', real);
    expect((W.p - p0) / ((performance.now() - t0) / 1000)).toBeGreaterThan(0.09); // a full plaza in 7.5 s is 0.13 a second, less the soft start
  });
  it('ignores the right mouse button', async () => { const b = start(); fireEvent.pointerDown(b, { button: 2 }); await wait(200); expect(W.p).toBe(0); });
  it('stops filling when the window loses focus', async () => { const b = start(); fireEvent.pointerDown(b, { button: 0 }); await wait(200); act(() => { window.dispatchEvent(new Event('blur')); }); expect(b).not.toHaveTextContent('Keep holding'); });
  it('a click from a screen reader fills the whole plaza, then offers the way on and the way back', async () => {
    const b = start(); fireEvent.click(b, { detail: 0 }); await waitFor(() => expect(screen.getByRole('heading', { name: 'Undertow caught it.' })).toHaveFocus(), { timeout: 12000 });
    expect(screen.getByRole('link', { name: 'Test the real alarm' })).toHaveAttribute('href', '/app/'); fireEvent.click(screen.getByText('Let them out')); await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument(), { timeout: 4000 }); expect(W.p).toBeLessThan(0.05);
  }, 20000);
});
