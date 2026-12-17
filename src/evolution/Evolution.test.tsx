import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { BarChart, LineChart, linePoints } from '../ui/charts';
import { Evolution } from './Evolution';

describe('linePoints', () => {
  it('spreads values across the width and maps min to the bottom, max to the top', () => {
    expect(linePoints([60, 65], 100, 50, 0)).toEqual([[0, 50], [100, 0]]);
    expect(linePoints([60, 62.5, 65], 100, 50, 0)).toEqual([[0, 50], [50, 25], [100, 0]]);
  });
  it('draws a flat line in the middle when all values are equal, and a single point centred', () => {
    expect(linePoints([40, 40], 100, 50, 0)).toEqual([[0, 25], [100, 25]]);
    expect(linePoints([40], 100, 50, 0)).toEqual([[50, 25]]);
  });
});

describe('charts', () => {
  it('LineChart is one image with the summary as its name', () => {
    render(<LineChart values={[60, 65]} ariaLabel="Carga subiu de 60 para 65 kg" />);
    expect(screen.getByRole('img', { name: 'Carga subiu de 60 para 65 kg' })).toBeTruthy();
  });
  it('BarChart draws one bar per value and lights the last one', () => {
    const { container } = render(<BarChart values={[2, 0, 5]} ariaLabel="Séries por semana" />);
    const bars = container.querySelectorAll('.bars__bar');
    expect(bars).toHaveLength(3);
    expect(bars[2].classList.contains('is-now')).toBe(true);
    expect(screen.getByRole('img', { name: 'Séries por semana' })).toBeTruthy();
  });
});

const base = { user_id: 'u1', routine_id: null, routine_name: 'A', ended_at: null, rating: null, updated_at: '', server_seq: null, dirty: 0 as const, deleted_at: null };
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(19, 0, 0, 0); return d.toISOString(); };
let logId = 0;
const log = (session: string, exercise: string, load: number) => ({
  id: `l${logId++}`, user_id: 'u1', session_id: session, exercise_id: exercise, set_index: 0, load_kg: load, reps: 8, rir: null,
  done_at: '', updated_at: '', deleted_at: null, server_seq: null, dirty: 0 as const,
});

const renderScreen = () => render(<MemoryRouter><Evolution /></MemoryRouter>);

describe('Evolution screen', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await db.exercises.bulkPut([
      { id: 'sup', slug: 'supino', name: 'Supino reto', muscle_group: 'Peito', equipment: null, updated_at: '', deleted_at: null, server_seq: 1 },
      { id: 'rem', slug: 'remada', name: 'Remada curvada', muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: 2 },
    ]);
  });

  it('explains what to do when there is nothing yet', async () => {
    renderScreen();
    expect(await screen.findByText('Sua evolução aparece aqui')).toBeTruthy();
    expect(screen.getByText(/Conclua um treino/)).toBeTruthy();
  });

  it('shows the weight graph even before any workout is saved when body permission is on', async () => {
    await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, body: true } } });
    await db.body_measurements.put({
      id: 'm1', user_id: 'u1', updated_at: new Date().toISOString(), deleted_at: null, server_seq: null, dirty: 0,
      measured_on: new Date().toISOString().slice(0, 10), weight_kg: 72.4, source: 'Manual',
      body_fat_pct: null, waist_cm: null, arm_cm: null, thigh_cm: null,
    });
    renderScreen();
    expect(await screen.findByText('Peso corporal')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Peso corporal:/ })).toBeTruthy();
    expect(screen.getByText('72,4')).toBeTruthy();
    expect(screen.getByText('primeiro registro')).toBeTruthy();
  });

  it('lists achievements, the unlocked ones first and the rest with their progress', async () => {
    await db.workout_sessions.bulkPut([
      { ...base, id: 's1', status: 'finished', started_at: daysAgo(20) },
      { ...base, id: 's2', status: 'finished', started_at: daysAgo(6) },
    ]);
    await db.set_logs.bulkPut([log('s1', 'sup', 60), log('s2', 'sup', 65)]);
    renderScreen();
    const list = await screen.findByRole('list', { name: 'Conquistas' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0].textContent).toContain('Primeiro treino');
    expect(items[0].className).toContain('is-done');
    expect(within(list).getByText('2 de 10')).toBeTruthy();
  });

  it('shows the max load of the most trained exercise and switches exercise', async () => {
    await db.workout_sessions.bulkPut([
      { ...base, id: 's1', status: 'finished', started_at: daysAgo(20) },
      { ...base, id: 's2', status: 'finished', started_at: daysAgo(6) },
    ]);
    await db.set_logs.bulkPut([log('s1', 'sup', 60), log('s1', 'rem', 50), log('s2', 'sup', 65)]);
    renderScreen();
    expect(await screen.findByText('65')).toBeTruthy();
    expect(screen.getByText('+5 kg em 2 semanas')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Exercício' }), { target: { value: 'rem' } });
    expect(await screen.findByText('50')).toBeTruthy();
    expect(screen.getByText('primeiro registro')).toBeTruthy();
  });

  it('shows the max load against body weight when body permission is on', async () => {
    await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, body: true } } });
    await db.body_measurements.put({
      id: 'm1', user_id: 'u1', updated_at: new Date().toISOString(), deleted_at: null, server_seq: null, dirty: 0,
      measured_on: new Date().toISOString().slice(0, 10), weight_kg: 72, source: 'Manual',
      body_fat_pct: null, waist_cm: null, arm_cm: null, thigh_cm: null,
    });
    await db.workout_sessions.put({ ...base, id: 's1', status: 'finished', started_at: daysAgo(2) });
    await db.set_logs.put(log('s1', 'sup', 65));
    renderScreen();
    expect(await screen.findByText('0,9× o seu peso')).toBeTruthy();
  });

  it('changes the period and counts workouts in it', async () => {
    await db.workout_sessions.bulkPut([
      { ...base, id: 's1', status: 'finished', started_at: daysAgo(60) },
      { ...base, id: 's2', status: 'finished', started_at: daysAgo(3) },
    ]);
    await db.set_logs.bulkPut([log('s1', 'sup', 60), log('s2', 'sup', 62.5)]);
    renderScreen();
    const periods = await screen.findByRole('group', { name: 'Período' });
    expect(within(periods).getByRole('button', { name: '4 sem' }).getAttribute('aria-pressed')).toBe('true');
    expect(await screen.findByText('1 treino em 4 semanas')).toBeTruthy();
    fireEvent.click(within(periods).getByRole('button', { name: '3 meses' }));
    expect(await screen.findByText('2 treinos em 3 meses')).toBeTruthy();
  });
});
