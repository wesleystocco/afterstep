import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from './profile';
import { ProfileScreen } from './ProfileScreen';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

it('Perfil leads to the Privacidade screen instead of keeping its own switches', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Privacidade e permissões/ });
  expect(link.getAttribute('href')).toBe('/privacidade');
  expect(screen.queryByRole('switch')).toBeNull();
});

it('opens with the initials of the name and the person\'s workout numbers', async () => {
  const { saveRow } = await import('../db/repo');
  await saveProfile({ display_name: 'Ana Souza' });
  await saveRow('workout_sessions', { id: 's1', routine_id: null, routine_name: 'A', status: 'finished', started_at: '2026-12-10T10:00:00Z', ended_at: '2026-12-10T11:00:00Z', rating: null });
  await saveRow('workout_sessions', { id: 's2', routine_id: null, routine_name: 'B', status: 'active', started_at: '2026-12-11T10:00:00Z', ended_at: null, rating: null });
  await saveRow('set_logs', { id: 'l1', session_id: 's1', exercise_id: 'e1', set_index: 0, load_kg: 50, reps: 10, rir: null, done_at: '2026-12-10T10:10:00Z' });
  await saveRow('set_logs', { id: 'l2', session_id: 's1', exercise_id: 'e1', set_index: 1, load_kg: 50, reps: 10, rir: null, done_at: '2026-12-10T10:12:00Z' });
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(await screen.findByText('AS')).toBeTruthy();
  const stats = await screen.findByRole('list', { name: 'Seus números' });
  expect(stats.textContent).toContain('1treino');
  expect(stats.textContent).toContain('2séries');
  expect(stats.textContent).toContain('1.000 kg');
});

it('credits each photographer with a link to the photo', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(await screen.findByText('Créditos das fotos')).toBeTruthy();
  const link = screen.getByText('Edgar Chaparro').closest('a');
  expect(link?.getAttribute('href')).toBe('https://unsplash.com/photos/sHfo3WOgGTU');
  expect(screen.getByText('Meagan Stone')).toBeTruthy();
});
