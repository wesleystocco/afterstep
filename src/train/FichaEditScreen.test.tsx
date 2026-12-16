import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { defaultConsent, saveProfile } from '../profile/profile';
import { FichaEdit } from './FichaEdit';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/treino/nova" element={<FichaEdit />} />
      <Route path="/treino/ficha/:id/editar" element={<FichaEdit />} />
      <Route path="*" element={null} />
    </Routes>
    <Where />
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
  await saveRow('routines', { id: 'r1', name: 'Upper A', day_of_week: 1, origin: 'manual', position: 0 });
  for (const [i, name] of ['Remada curvada', 'Supino reto'].entries()) {
    await db.exercises.put({ id: `e${i}`, slug: `e${i}`, name, muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: i + 1 });
    await saveRow('routine_exercises', { id: `re${i}`, routine_id: 'r1', exercise_id: `e${i}`, position: i, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
  }
});

const liveItems = async () =>
  (await db.routine_exercises.where('routine_id').equals('r1').toArray())
    .filter((r) => !r.deleted_at)
    .sort((a, b) => a.position - b.position);

describe('Editar ficha', () => {
  it('changes the sets with steppers, updates the summary and saves', async () => {
    at('/treino/ficha/r1/editar');
    expect(await screen.findByDisplayValue('Upper A')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Editar ficha' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Exercícios' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar séries de Remada curvada' }));
    expect(within(screen.getByRole('group', { name: 'Séries de Remada curvada' })).getByText('4')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Resumo da ficha' })).getByText('7')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino'));
    const items = await liveItems();
    expect(items.find((r) => r.exercise_id === 'e0')?.sets).toBe(4);
  });

  it('shows the rest as a clock and steps it by 15 seconds', async () => {
    at('/treino/ficha/r1/editar');
    const rest = await screen.findByRole('group', { name: 'Descanso de Remada curvada' });
    expect(within(rest).getByText('01:30')).toBeTruthy();
    fireEvent.click(within(rest).getByRole('button', { name: 'Aumentar descanso de Remada curvada' }));
    expect(within(rest).getByText('01:45')).toBeTruthy();
  });

  it('keeps the minimum reps at or below the maximum', async () => {
    at('/treino/ficha/r1/editar');
    const max = await screen.findByRole('button', { name: 'Diminuir reps máximas de Remada curvada' });
    for (let k = 0; k < 5; k++) fireEvent.click(max);
    expect(within(screen.getByRole('group', { name: 'Reps máximas de Remada curvada' })).getByText('7')).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Reps mínimas de Remada curvada' })).getByText('7')).toBeTruthy();
  });

  it('reorders exercises and saves the new order', async () => {
    at('/treino/ficha/r1/editar');
    fireEvent.click(await screen.findByRole('button', { name: 'Descer Remada curvada' }));
    const rows = within(screen.getByRole('list', { name: 'Exercícios' })).getAllByRole('listitem');
    expect(rows[0].textContent).toContain('Supino reto');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino'));
    expect((await liveItems()).map((r) => r.exercise_id)).toEqual(['e1', 'e0']);
  });

  it('a new ficha asks for a name before saving', async () => {
    at('/treino/nova');
    expect(await screen.findByRole('heading', { name: 'Nova ficha' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Resumo da ficha' }).textContent).toBe('0exercícios0séries0minutos');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar ficha' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Dê um nome à ficha');
  });
});
