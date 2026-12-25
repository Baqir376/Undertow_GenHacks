import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Yours } from '@/components/app/Yours';

const file = (name = 'crowd.mp4', type = 'video/mp4') => new File(['x'], name, { type });
async function drop(event: 'loadeddata' | 'error', duration = 0, f = file()) {
  const { container } = render(<Yours active dir={1} onLevel={() => {}} />), v = container.querySelector('video')!; Object.defineProperty(v, 'duration', { value: duration, configurable: true });
  await userEvent.setup({ applyAccept: false }).upload(container.querySelector<HTMLInputElement>('#file')!, f); await waitFor(() => expect(v.src).toContain('blob:')); fireEvent(v, new Event(event)); return container;
}
describe('Your video', () => {
  it('explains why a short clip can’t be judged', async () => { await drop('loadeddata', 20.4); expect(await screen.findByText(/This clip is 20 seconds long\. Undertow needs at least 60/)).toBeInTheDocument(); expect(screen.getByRole('status')).toHaveTextContent('Not checked'); });
  it('explains a file that isn’t a playable video', async () => { await drop('error', 0, file('notes.txt', 'text/plain')); expect(await screen.findByText(/can’t play that file. Try an MP4/)).toBeInTheDocument(); });
  it('explains a video with no known length', async () => { await drop('loadeddata', Infinity); expect(await screen.findByText(/doesn’t say how long it is/)).toBeInTheDocument(); });
  it('is ready for another file after an error', async () => { const c = await drop('error'); await screen.findByText(/Try an MP4/); expect(c.querySelector('#result')).toHaveAttribute('data-busy', 'false'); expect(screen.getByText('Packed')).toBeEnabled(); expect(screen.getByText('Check another video')).toBeInTheDocument(); });
  it('explains a sample that fails to download', async () => { vi.stubGlobal('fetch', async () => new Response('', { status: 500 })); render(<Yours active dir={1} onLevel={() => {}} />); await userEvent.click(screen.getByText('Calm')); expect(await screen.findByText(/sample didn’t load/)).toBeInTheDocument(); });
  it('promises privacy where the choice is made', () => { render(<Yours active dir={1} onLevel={() => {}} />); expect(screen.getByText(/It stays on your computer/)).toBeInTheDocument(); });
});
