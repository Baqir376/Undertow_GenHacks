// Integration: real published data -> real detector -> what the visitor reads.
import { readFileSync } from 'node:fs';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Festival } from '@/components/app/Festival';

const data = readFileSync('public/data/festival2023.json', 'utf8');
beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => new Response(data))));

describe('Real event', () => {
  it('states the result found by the detector', async () => { render(<Festival active dir={1} onLevel={() => {}} />); expect(await screen.findByText(/first lasting alarm comes 23:\d\d before the opening, at 4\.2 people per m².*0 of 108/)).toBeInTheDocument(); });
  it('jumps to the first alarm and tells the page', async () => {
    const level = vi.fn(), u = userEvent.setup(); render(<Festival active dir={1} onLevel={level} />); await screen.findByText(/first lasting alarm/); await u.click(screen.getByText('First alarm'));
    expect(screen.getByRole('status')).toHaveTextContent('Alarm'); expect(level).toHaveBeenLastCalledWith('alarm'); expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', expect.stringMatching(/^23:.*Alarm$/));
  });
  it('can be scrubbed with the keyboard and stops at both ends', async () => {
    const u = userEvent.setup(); render(<Festival active dir={1} onLevel={() => {}} />); await screen.findByText(/first lasting alarm/); const s = screen.getByRole('slider'); act(() => s.focus());
    await u.keyboard('{Home}'); expect(s).toHaveAttribute('aria-valuenow', '0'); await u.keyboard('{ArrowLeft}'); expect(s).toHaveAttribute('aria-valuenow', '0'); await u.keyboard('{ArrowRight}{PageDown}{PageUp}'); expect(s).toHaveAttribute('aria-valuenow', '20'); await u.keyboard('{End}{ArrowRight}'); expect(s.getAttribute('aria-valuenow')).toBe(s.getAttribute('aria-valuemax'));
  });
  it('does not crash when a frame arrives with an earlier time than the click', async () => { // regression: this once blanked the whole page
    const real = requestAnimationFrame; let early = true; vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => real((t) => f(early ? ((early = false), t - 5000) : t)));
    const u = userEvent.setup(); render(<Festival active dir={1} onLevel={() => {}} />); await screen.findByText(/first lasting alarm/); act(() => screen.getByRole('slider').focus()); await u.keyboard('{Home}'); early = true; await u.click(screen.getByText('Play'));
    await new Promise((r) => setTimeout(r, 120)); expect(+screen.getByRole('slider').getAttribute('aria-valuenow')!).toBeGreaterThanOrEqual(0); vi.stubGlobal('requestAnimationFrame', real);
  });
  it('shows the end result straight away when motion is reduced', async () => { render(<Festival active dir={1} onLevel={() => {}} />); await waitFor(() => { const s = screen.getByRole('slider'); expect(+s.getAttribute('aria-valuenow')!).toBeGreaterThan(100); }); });
  it.each([['is missing', async () => new Response('', { status: 404 })], ['is broken', async () => new Response('{oops')], ['cannot be reached', async () => { throw new TypeError('offline'); }]])('says so in plain words when the data file %s', async (_, f) => { vi.stubGlobal('fetch', f); render(<Festival active dir={1} onLevel={() => {}} />); expect(await screen.findByText(/didn’t load. Reload the page/)).toBeInTheDocument(); expect(screen.getByText('Play')).toBeDisabled(); });
});
