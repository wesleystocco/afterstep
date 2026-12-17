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

it('waits for enough workouts when asked, except for a month that already closed', async () => {
  const few = render(<MemoryRouter><RewindCard minWorkouts={4} load={async () => ({ ...base, workouts: 3 })} /></MemoryRouter>);
  await new Promise((r) => setTimeout(r, 30));
  expect(few.container.textContent).toBe('');
  few.unmount();
  render(<MemoryRouter><RewindCard minWorkouts={4} load={async () => ({ ...base, workouts: 2, closed: true })} /></MemoryRouter>);
  expect(await screen.findByRole('link', { name: /Rewind de dezembro/ })).toBeTruthy();
});

it('invites to the Rewind of the year, on its own page', async () => {
  render(<MemoryRouter><RewindCard load={async () => ({ ...base, period: 'year', month: 0 })} /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Rewind de 2026/ });
  expect(link.getAttribute('href')).toBe('/rewind/ano');
  expect(link.textContent).toContain('900 repetições até agora');
});
