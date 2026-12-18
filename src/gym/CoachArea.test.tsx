import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import type { MyGym } from './gym';
import { CoachArea } from './CoachArea';

const api = vi.hoisted(() => ({
  coachStudents: vi.fn(), studentWorkouts: vi.fn(), sendRoutine: vi.fn(), claimStudent: vi.fn(), releaseStudent: vi.fn(),
  gymInvites: vi.fn(), createInvite: vi.fn(), revokeInvite: vi.fn(), sendMealPlan: vi.fn(),
}));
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
    fireEvent.click(await screen.findByRole('button', { name: /^Bia/ }));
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

  it('claims a free student for today, shows who has the others, and releases', async () => {
    await setMeta('gym', coach);
    api.coachStudents.mockResolvedValue({ ok: true, data: [
      { user_id: 's1', name: 'Bia', last_workout_at: null, workouts_30d: 2, avatar: null, coach_today: null, mine_today: false },
      { user_id: 's2', name: 'Caio', last_workout_at: null, workouts_30d: 4, avatar: null, coach_today: 'Ana', mine_today: false },
    ] });
    api.claimStudent.mockResolvedValue({ ok: true, data: undefined });
    at();
    const list = await screen.findByRole('list', { name: 'Alunos' });
    const caio = within(list).getByText('Caio').closest('li')!;
    expect(within(caio).getByText('Com Ana hoje')).toBeTruthy();
    expect(within(caio).queryByRole('button', { name: /Atender/ })).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Atender Bia hoje' }));
    await waitFor(() => expect(api.claimStudent).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(api.coachStudents).toHaveBeenCalledTimes(2));
  });

  it('puts the students it already attends today at the top, with a release button', async () => {
    await setMeta('gym', coach);
    api.coachStudents.mockResolvedValue({ ok: true, data: [
      { user_id: 's1', name: 'Bia', last_workout_at: null, workouts_30d: 2, avatar: null, coach_today: null, mine_today: false },
      { user_id: 's3', name: 'Duda', last_workout_at: null, workouts_30d: 1, avatar: 'data:image/webp;base64,AAAA', coach_today: 'Você', mine_today: true },
    ] });
    api.releaseStudent.mockResolvedValue({ ok: true, data: undefined });
    at();
    const today = await screen.findByRole('list', { name: 'Atendendo hoje' });
    expect(within(today).getByText('Duda')).toBeTruthy();
    expect(within(today).getByRole('img', { name: 'Foto de Duda' })).toBeTruthy();
    fireEvent.click(within(today).getByRole('button', { name: 'Liberar Duda' }));
    await waitFor(() => expect(api.releaseStudent).toHaveBeenCalledWith('s3'));
  });

  it('builds an example menu from the goal it types and sends it with a note', async () => {
    await setMeta('gym', coach);
    api.sendMealPlan.mockResolvedValue({ ok: true, data: 'p1' });
    at();
    fireEvent.click(await screen.findByRole('button', { name: /^Bia/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Montar cardápio para Bia' }));
    const box = screen.getByRole('group', { name: 'Cardápio para Bia' });
    fireEvent.change(within(box).getByLabelText('Meta do dia (kcal)'), { target: { value: '900' } });
    fireEvent.click(within(box).getByRole('button', { name: 'Montar' }));
    expect(within(box).getByRole('alert').textContent).toMatch(/1200 a 5000/);
    fireEvent.change(within(box).getByLabelText('Meta do dia (kcal)'), { target: { value: '2200' } });
    fireEvent.click(within(box).getByRole('button', { name: 'Montar' }));
    expect(within(box).getByRole('region', { name: 'Almoço' })).toBeTruthy();
    fireEvent.change(within(box).getByLabelText('Recado para o aluno (opcional)'), { target: { value: 'Beba água' } });
    fireEvent.click(within(box).getByRole('button', { name: 'Enviar cardápio para Bia' }));
    await waitFor(() => expect(api.sendMealPlan).toHaveBeenCalledTimes(1));
    const [student, plan, note] = api.sendMealPlan.mock.calls[0];
    expect(student).toBe('s1');
    expect(note).toBe('Beba água');
    expect(plan.meals).toHaveLength(4);
    expect(Math.abs(plan.totals.kcal - 2200)).toBeLessThanOrEqual(220);
    expect(await within(box).findByText(/Cardápio enviado/)).toBeTruthy();
  });

  it('does not offer to send a sheet to a student another coach attends today', async () => {
    await setMeta('gym', coach);
    await db.routines.bulkPut([routine('r1', 'Superior A', 0)]);
    api.coachStudents.mockResolvedValue({ ok: true, data: [
      { user_id: 's2', name: 'Caio', last_workout_at: null, workouts_30d: 4, avatar: null, coach_today: 'Ana', mine_today: false },
    ] });
    at();
    fireEvent.click(await screen.findByRole('button', { name: /Caio/ }));
    expect(await screen.findByText(/Ana está atendendo Caio hoje/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Enviar ficha para Caio' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Montar cardápio para Caio' })).toBeNull();
  });

  it('invites students only (never coaches)', async () => {
    await setMeta('gym', coach);
    api.gymInvites.mockResolvedValue({ ok: true, data: [] });
    api.createInvite.mockResolvedValue({ ok: true, data: 'ALUNO777' });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Convidar alunos' }));
    expect(await screen.findByRole('button', { name: 'Criar convite' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Professor' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '10 pessoas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }));
    await waitFor(() => expect(api.createInvite).toHaveBeenCalledWith('student', 10));
  });
});
