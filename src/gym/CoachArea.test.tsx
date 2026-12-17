import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import type { MyGym } from './gym';
import { CoachArea } from './CoachArea';

const api = vi.hoisted(() => ({ coachStudents: vi.fn(), studentWorkouts: vi.fn(), sendRoutine: vi.fn() }));
vi.mock('./api', () => api);

const coach: MyGym = {
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'coach',
  share_training: false, join_code: 'AB12CD34', plan: null, seat_limit: null,
};
const routine = (id: string, name: string, dirty: 0 | 1) => ({
  id, user_id: 'c1', name, day_of_week: null, origin: 'manual' as const, position: 0, updated_at: '', deleted_at: null, server_seq: 1, dirty,
});
const at = () => render(
  <MemoryRouter initialEntries={['/academia/professor']}>
    <Routes>
      <Route path="/academia/professor" element={<CoachArea />} />
      <Route path="/academia" element={<p>tela da academia</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  Object.values(api).forEach((f) => f.mockReset());
  api.coachStudents.mockResolvedValue({ ok: true, data: [{ user_id: 's1', name: 'Bia', last_workout_at: '2026-12-16T10:00:00Z', workouts_30d: 9 }] });
  api.studentWorkouts.mockResolvedValue({ ok: true, data: [{ started_at: '2026-12-16T10:00:00Z', routine_name: 'Treino A', sets: 15, best_load: 40 }] });
});

describe('CoachArea', () => {
  it('is only for coaches', async () => {
    await setMeta('gym', { ...coach, role: 'student' });
    at();
    expect(await screen.findByText('tela da academia')).toBeTruthy();
  });

  it('is closed to the owner, who never sees students\' loads', async () => {
    await setMeta('gym', { ...coach, role: 'owner' });
    at();
    expect(await screen.findByText('tela da academia')).toBeTruthy();
    expect(api.coachStudents).not.toHaveBeenCalled();
  });

  it('opens a student, shows the latest workouts and sends a synced sheet', async () => {
    await setMeta('gym', coach);
    await db.routines.bulkPut([routine('r1', 'Superior A', 0), routine('r2', 'Rascunho', 1)]);
    api.sendRoutine.mockResolvedValue({ ok: true, data: 'new' });
    at();
    fireEvent.click(await screen.findByRole('button', { name: /Bia/ }));
    expect(await screen.findByText(/Treino A/)).toBeTruthy();
    expect(screen.getByText(/15 séries/)).toBeTruthy();
    const pick = (await screen.findByLabelText('Ficha para enviar')) as HTMLSelectElement;
    expect([...pick.options].map((o) => o.textContent)).toEqual(['Superior A']);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar ficha para Bia' }));
    await waitFor(() => expect(api.sendRoutine).toHaveBeenCalledWith('r1', 's1'));
    expect(await screen.findByText(/Ficha enviada/)).toBeTruthy();
  });

  it('explains how students appear when nobody shares yet', async () => {
    await setMeta('gym', coach);
    api.coachStudents.mockResolvedValue({ ok: true, data: [] });
    at();
    expect(await screen.findByText(/Compartilhar meus treinos com professores/)).toBeTruthy();
  });
});
