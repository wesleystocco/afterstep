import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { defaultConsent, saveProfile } from '../profile/profile';
import { Ficha } from './Ficha';
import { Train } from './Train';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/treino" element={<Train />} />
      <Route path="/treino/ficha/:id" element={<Ficha />} />
      <Route path="*" element={null} />
    </Routes>
    <Where />
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
  await saveRow('routines', { id: 'r1', name: 'Upper A', day_of_week: new Date().getDay(), origin: 'manual', position: 0 });
  for (const [i, name] of ['Remada curvada', 'Supino reto'].entries()) {
    await db.exercises.put({ id: `e${i}`, slug: `e${i}`, name, muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: i + 1 });
    await saveRow('routine_exercises', { id: `re${i}`, routine_id: 'r1', exercise_id: `e${i}`, position: i, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
  }
});

describe('Treino', () => {
  it('shows today\'s routine with its numbers and a button that starts it', async () => {
    at('/treino');
    const nums = await screen.findByRole('list', { name: 'Resumo da ficha de hoje' });
    expect(within(nums).getByText('6')).toBeTruthy();
    expect(within(nums).getByText('séries')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Começar treino/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/sessao\//));
  });

  it('offers to build the week from the body and answers', async () => {
    at('/treino');
    const link = await screen.findByRole('link', { name: /Montar meu treino/ });
    expect(link.getAttribute('href')).toBe('/treino/montar');
  });
});

describe('Ficha', () => {
  it('numbers the exercises with sets and rep range, and starts the workout', async () => {
    at('/treino/ficha/r1');
    const list = await screen.findByRole('list', { name: 'Exercícios da ficha' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Remada curvada');
    expect(rows[0].textContent).toContain('3 × 8–12');
    expect(screen.getByRole('link', { name: 'Editar ficha' }).getAttribute('href')).toBe('/treino/ficha/r1/editar');
    fireEvent.click(screen.getByRole('button', { name: /Começar treino/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toMatch(/^\/sessao\//));
  });
});
