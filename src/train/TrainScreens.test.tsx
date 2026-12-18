import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { saveMeasurement } from '../body/body';
import { saveRow } from '../db/repo';
import { finishSession, logSet, startSession } from '../session/session';
import { defaultConsent, saveProfile, setOptional } from '../profile/profile';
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

  it('says Continuar when today\'s workout is already open', async () => {
    const id = await startSession('r1');
    at('/treino');
    fireEvent.click(await screen.findByRole('button', { name: /^Continuar treino/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(`/sessao/${id}`));
    expect(screen.queryByRole('button', { name: /Começar treino/ })).toBeNull();
  });

  it('does not promise a new workout while another one is open', async () => {
    await saveRow('routines', { id: 'r2', name: 'Outro', day_of_week: null, origin: 'manual', position: 1 });
    await startSession('r2');
    at('/treino');
    expect(await screen.findByRole('button', { name: /Continuar treino em andamento/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Começar treino/ })).toBeNull();
  });

  it('offers to build the week from the body and answers', async () => {
    at('/treino');
    const link = await screen.findByRole('link', { name: /Montar meu treino/ });
    expect(link.getAttribute('href')).toBe('/treino/montar');
  });

  it('tags a routine only when it came from the coach or the rules, never as "manual"', async () => {
    await saveRow('routines', { id: 'r2', name: 'Do prof', day_of_week: null, origin: 'professor', position: 1 });
    at('/treino');
    await screen.findByText('Do prof');
    expect(screen.queryByText('manual')).toBeNull();
    expect(screen.getByText('do professor')).toBeTruthy();
  });
});

describe('Treino: arte do equipamento', () => {
  it('draws on each routine what it uses most, and on today\'s card', async () => {
    const today = new Date().getDay();
    // A ficha de hoje do beforeEach (sem equipamento) vai para outro dia.
    await saveRow('routines', { id: 'r1', name: 'Upper A', day_of_week: (today + 4) % 7, origin: 'manual', position: 2 });
    await saveRow('routines', { id: 'rA', name: 'Braços', day_of_week: today, origin: 'manual', position: 0 });
    await saveRow('routines', { id: 'rB', name: 'Pernas', day_of_week: (today + 2) % 7, origin: 'manual', position: 1 });
    await db.exercises.bulkPut([
      { id: 'h1', slug: 'h1', name: 'Rosca', muscle_group: 'Bíceps', equipment: 'Halteres', updated_at: '', deleted_at: null, server_seq: 1 },
      { id: 'm1', slug: 'm1', name: 'Leg press', muscle_group: 'Pernas', equipment: 'Máquina', updated_at: '', deleted_at: null, server_seq: 2 },
      { id: 'b1', slug: 'b1', name: 'Agachamento', muscle_group: 'Pernas', equipment: 'Barra', updated_at: '', deleted_at: null, server_seq: 3 },
    ]);
    await saveRow('routine_exercises', { id: 'x1', routine_id: 'rA', exercise_id: 'h1', position: 0, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 60 });
    await saveRow('routine_exercises', { id: 'x2', routine_id: 'rB', exercise_id: 'm1', position: 0, sets: 4, reps_min: 8, reps_max: 12, rest_seconds: 60 });
    await saveRow('routine_exercises', { id: 'x3', routine_id: 'rB', exercise_id: 'b1', position: 1, sets: 2, reps_min: 8, reps_max: 12, rest_seconds: 60 });
    const { container } = at('/treino');
    await screen.findAllByText('Pernas');
    await waitFor(() => expect(container.querySelector('.today-card [data-gear]')?.getAttribute('data-gear')).toBe('dumbbell'));
    const pernas = screen.getByRole('link', { name: /Pernas/ });
    expect(pernas.querySelector('[data-gear]')?.getAttribute('data-gear')).toBe('machine');
  });
  it('puts the photo that matches each routine behind today\'s card and on each row', async () => {
    const today = new Date().getDay();
    await saveRow('routines', { id: 'r1', name: 'Upper A', day_of_week: (today + 4) % 7, origin: 'manual', position: 2 });
    await saveRow('routines', { id: 'rP', name: 'Pernas', day_of_week: today, origin: 'manual', position: 0 });
    await saveRow('routines', { id: 'rC', name: 'Puxar (costas)', day_of_week: (today + 2) % 7, origin: 'manual', position: 1 });
    const { container } = at('/treino');
    await screen.findAllByText('Pernas');
    await waitFor(() => expect(container.querySelector('.today-card img.today-card__photo')?.getAttribute('src')).toMatch(/pernas/));
    expect(screen.getByRole('link', { name: /Puxar/ }).querySelector('img')?.getAttribute('src')).toMatch(/puxar/);
  });
});

describe('Ficha', () => {
  it('opens with the routine photo behind the summary', async () => {
    await saveRow('routines', { id: 'rP', name: 'Pernas', day_of_week: null, origin: 'manual', position: 5 });
    const { container } = at('/treino/ficha/rP');
    await screen.findByRole('heading', { name: 'Pernas' });
    expect(container.querySelector('img.ficha__photo')?.getAttribute('src')).toMatch(/pernas/);
  });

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

describe('Ficha: easier version', () => {
  beforeEach(async () => {
    await db.exercises.bulkPut([
      { id: 'e0', slug: 'barra-fixa', name: 'Barra fixa', muscle_group: 'Costas', equipment: 'Peso do corpo', updated_at: '', deleted_at: null, server_seq: 9 },
      { id: 'pf', slug: 'puxada-frontal', name: 'Puxada frontal', muscle_group: 'Costas', equipment: 'Máquina', updated_at: '', deleted_at: null, server_seq: 10 },
    ]);
    for (const day of ['2026-01-01', '2026-01-03']) {
      const id = await startSession('r1');
      await logSet({ sessionId: id, exerciseId: 'e0', setIndex: 0, loadText: '0', repsText: '4', rir: 0 });
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
    }
  });

  it('hints a first load from body weight on exercises never done', async () => {
    await db.exercises.update('e1', { slug: 'supino-reto', equipment: 'Barra' });
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await setOptional('body', true);
    at('/treino/ficha/r1');
    expect(await screen.findByText(/começar com 25 kg × 8/)).toBeTruthy();
  });

  it('offers the easier version and swaps it only after confirming', async () => {
    at('/treino/ficha/r1');
    fireEvent.click(await screen.findByRole('button', { name: /Trocar por Puxada frontal/ }));
    expect(screen.getByText('Trocar Barra fixa por Puxada frontal só nesta ficha? O histórico continua guardado.')).toBeTruthy();
    expect((await db.routine_exercises.get('re0'))!.exercise_id).toBe('e0');
    fireEvent.click(screen.getByRole('button', { name: 'Trocar' }));
    await waitFor(async () => expect((await db.routine_exercises.get('re0'))!.exercise_id).toBe('pf'));
    const list = await screen.findByRole('list', { name: 'Exercícios da ficha' });
    await waitFor(() => expect(within(list).getAllByRole('listitem')[0].textContent).toContain('Puxada frontal'));
  });

  it('can be dismissed with Cancelar', async () => {
    at('/treino/ficha/r1');
    fireEvent.click(await screen.findByRole('button', { name: /Trocar por Puxada frontal/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByText(/só nesta ficha/)).toBeNull();
    expect((await db.routine_exercises.get('re0'))!.exercise_id).toBe('e0');
  });
});

describe('Ficha: últimas vezes', () => {
  it('opens the last sessions of an exercise with the date and the best set', async () => {
    for (const [day, load] of [['2026-01-01', '60'], ['2026-01-05', '62,5']] as const) {
      const id = await startSession('r1');
      await logSet({ sessionId: id, exerciseId: 'e0', setIndex: 0, loadText: load, repsText: '8', rir: 2 });
      await logSet({ sessionId: id, exerciseId: 'e0', setIndex: 1, loadText: '50', repsText: '10', rir: 2 });
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T12:00:00.000Z` });
    }
    at('/treino/ficha/r1');
    const list = await screen.findByRole('list', { name: 'Últimas vezes: Remada curvada' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(['5 de jan62,5 kg × 82 séries', '1 de jan60 kg × 82 séries']);
    expect(screen.queryByRole('list', { name: 'Últimas vezes: Supino reto' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver como fazer Supino reto (abre o YouTube)' })).toBeTruthy();
  });
});

describe('Treino for someone without days planned', () => {
  it('with no fichas, shows no rest day and no week of "Folga"', async () => {
    await db.routines.clear();
    at('/treino');
    await screen.findByText('Nenhuma ficha ainda');
    expect(screen.queryByText('Dia de descanso')).toBeNull();
    expect(screen.queryByLabelText('Plano semanal')).toBeNull();
  });

  it('with fichas but no day marked, asks to pick one instead of calling it a rest day', async () => {
    await db.routines.clear();
    await saveRow('routines', { id: 'r9', name: 'Corpo todo', day_of_week: null, origin: 'manual', position: 0 });
    at('/treino');
    expect(await screen.findByText('Escolha uma ficha para hoje')).toBeTruthy();
    expect(screen.queryByText('Dia de descanso')).toBeNull();
  });
});
