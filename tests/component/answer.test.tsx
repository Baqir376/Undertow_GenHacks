import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Answer, FACE, Tip, explain } from '@/components/app/ui';

describe('Answer card', () => {
  it.each([['listening', 'Listening', /needs a minute/], ['calm', 'Calm', /No slow rhythm/], ['rising', 'Rising', /3\.0× the background.*3\.5×/], ['alarm', 'Alarm', /moving as one.*18 seconds/], ['camera', 'Can’t judge', /could be the camera/]])('%s says "%s" and explains why', (level, word, why) => {
    render(<Answer v={{ level, ratio: 3, period: 18, progress: 0.5 }} />); expect(screen.getByRole('status')).toHaveTextContent(word); expect(screen.getByText(why)).toBeInTheDocument();
  });
  it('never relies on colour alone: every level has its own word', () => expect(new Set(Object.values(FACE).map((f) => f.word)).size).toBe(Object.keys(FACE).length));
  it('lets a caller replace the title and text', () => { render(<Answer v={{ level: 'listening' }} title="Not checked" text="Too short" />); expect(screen.getByRole('status')).toHaveTextContent('Not checked'); expect(screen.getByText('Too short')).toBeInTheDocument(); });
  it('explains in whole sentences', () => { for (const level of Object.keys(FACE)) expect(explain({ level, ratio: 4, period: 18 })).toMatch(/^[A-Z].*\.$/); });
});

describe('Tip', () => {
  it('shows only on its own step', () => { render(<Tip n={2} step={1} next={() => {}} end={() => {}} title="t" text="x" className="" />); expect(screen.queryByRole('dialog')).toBeNull(); });
  it('can be followed or skipped', async () => { const next = vi.fn(), end = vi.fn(), u = userEvent.setup(); render(<Tip n={3} step={3} next={next} end={end} title="Read the answer" text="x" className="" />); await u.click(screen.getByText('Got it')); await u.click(screen.getByText('Skip')); expect(next).toHaveBeenCalledOnce(); expect(end).toHaveBeenCalledOnce(); });
});
