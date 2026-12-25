// Regression: moving the slider in the first instant, before the simulation existed, once left a packed crowd behind a slider that said 1.
import { fireEvent, render, screen } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';

const made: number[][] = [];
vi.mock('@/lib/engine/sim.js', async (real) => { const m: any = await real(); return { ...m, CrowdSim: class extends m.CrowdSim { constructor(seed: number, d: number) { super(seed, d); made.push([d]); } } }; });
import { Try } from '@/components/app/Try';

/** Moves the slider after the page is drawn but before its effects have run. */
function Eager() { useLayoutEffect(() => { fireEvent.change(document.getElementById('density')!, { target: { value: '1' } }); }, []); return null; }
const props = { active: true, dir: 1, onLevel: () => {}, step: 0, next: () => {}, end: () => {} };

describe('Try a crowd', () => {
  it('keeps a choice made before the simulation is ready', () => { made.length = 0; render(<><Try {...props} /><Eager /></>); expect(screen.getByRole('slider')).toHaveValue('1'); expect(made).toEqual([[1]]); });
  it('starts packed, with all four crowds on offer', () => { made.length = 0; render(<Try {...props} />); expect(made).toEqual([[6]]); for (const n of ['Packed tight', 'Room to move', 'Jumping fans', 'Shaky camera']) expect(screen.getByRole('button', { name: n })).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Packed tight' })).toHaveAttribute('aria-pressed', 'true'); });
});
