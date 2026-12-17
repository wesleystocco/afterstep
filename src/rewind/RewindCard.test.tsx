import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Rewind } from './rewind';
import { RewindCard } from './RewindCard';

const base: Rewind & { closed: boolean } = {
  year: 2026, month: 11, closed: false, workouts: 5, previousWorkouts: 2, minutes: 250, reps: 900, volumeKg: 20000,
  favorite: null, split: { upper: 1, lower: 0, core: 0 }, focus: 'upper', topMuscle: null, bestDay: 1, records: 0, biggestJump: null,
};

it('invites to the Rewind of the month with a teaser number', async () => {
  render(<MemoryRouter><RewindCard load={async () => base} /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Rewind de dezembro/ });
  expect(link.getAttribute('href')).toBe('/rewind');
  expect(link.textContent).toContain('900 repetições até agora');
});

it('is absent while the month has no workout', async () => {
  const { container } = render(<MemoryRouter><RewindCard load={async () => ({ ...base, workouts: 0 })} /></MemoryRouter>);
  await new Promise((r) => setTimeout(r, 30));
  expect(container.textContent).toBe('');
});
