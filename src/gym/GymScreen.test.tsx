import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetLocalData, setMeta } from '../db/local';
import type { MyGym } from './gym';
import { GymScreen, GymCheckin } from './GymScreen';

const api = vi.hoisted(() => ({
  joinGym: vi.fn(), leaveGym: vi.fn(), setSharing: vi.fn(), checkIn: vi.fn(), gymCoaches: vi.fn(), myCoachToday: vi.fn(),
}));
vi.mock('./api', () => api);

const gym: MyGym = {
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'student',
  share_training: false, join_code: null, plan: null, seat_limit: null,
};
const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/academia" element={<GymScreen />} />
      <Route path="/academia/checkin/:code?" element={<GymCheckin />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  Object.values(api).forEach((f) => f.mockReset());
  api.gymCoaches.mockResolvedValue({ ok: true, data: [] });
  api.myCoachToday.mockResolvedValue({ ok: true, data: null });
});

describe('GymScreen without a gym', () => {
  it('joins with the code and says what the gym sees and never sees', async () => {
    api.joinGym.mockImplementation(async () => { await setMeta('gym', gym); return { ok: true, data: 'g1' }; });
    at('/academia');
    expect(await screen.findByText(/nunca vê/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Código da academia'), { target: { value: 'ab12cd34' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na academia' }));
    await waitFor(() => expect(api.joinGym).toHaveBeenCalledWith('ab12cd34'));
    expect(await screen.findByRole('heading', { name: 'Academia Forte' })).toBeTruthy();
  });
  it('shows the server answer in plain words', async () => {
    api.joinGym.mockResolvedValue({ ok: false, error: 'Código não encontrado. Confira com a recepção da academia.' });
    at('/academia');
    fireEvent.change(await screen.findByLabelText('Código da academia'), { target: { value: 'xx' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na academia' }));
    expect(await screen.findByText('Código não encontrado. Confira com a recepção da academia.')).toBeTruthy();
  });
});

describe('GymScreen as a student', () => {
  beforeEach(async () => { await setMeta('gym', gym); });

  it('checks in and shows the time', async () => {
    api.checkIn.mockResolvedValue({ ok: true, data: '2026-12-17T21:42:00.000Z' });
    at('/academia');
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    expect(await screen.findByText(/Check-in feito às/)).toBeTruthy();
  });
  it('turns on sharing workouts with coaches', async () => {
    api.setSharing.mockResolvedValue({ ok: true, data: undefined });
    at('/academia');
    fireEvent.click(await screen.findByRole('switch', { name: 'Compartilhar meus treinos com professores' }));
    await waitFor(() => expect(api.setSharing).toHaveBeenCalledWith(true));
  });
  it('has no owner or coach areas', async () => {
    at('/academia');
    await screen.findByRole('heading', { name: 'Academia Forte' });
    expect(screen.queryByRole('link', { name: /Painel da academia/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Área do professor/ })).toBeNull();
  });
});

describe('GymScreen as the owner', () => {
  it('links to the panel only (never to students\' loads), and cannot leave', async () => {
    await setMeta('gym', { ...gym, role: 'owner', join_code: 'AB12CD34', plan: 'pro', seat_limit: 300 });
    at('/academia');
    expect(await screen.findByRole('link', { name: /Painel da academia/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Área do professor/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sair da academia' })).toBeNull();
  });
});

describe('GymCheckin (QR da recepção)', () => {
  it('checks in with the code from the QR as soon as it opens', async () => {
    await setMeta('gym', gym);
    api.checkIn.mockResolvedValue({ ok: true, data: '2026-12-17T21:42:00.000Z' });
    at('/academia/checkin/AB12CD34');
    await waitFor(() => expect(api.checkIn).toHaveBeenCalledWith('AB12CD34'));
    expect(await screen.findByText(/Check-in feito às/)).toBeTruthy();
  });
});

describe('GymScreen: professores', () => {
  const ana = { user_id: 'c1', name: 'Ana Prado', avatar: 'data:image/webp;base64,AAAA', bio: 'Hipertrofia e mobilidade', cref: '012345-G/SP' };
  const beto = { user_id: 'c2', name: 'Beto Reis', avatar: null, bio: null, cref: null };

  it('shows the student who attends them today, with photo, introduction and CREF', async () => {
    await setMeta('gym', gym);
    api.myCoachToday.mockResolvedValue({ ok: true, data: ana });
    api.gymCoaches.mockResolvedValue({ ok: true, data: [ana, beto] });
    at('/academia');
    const today = await screen.findByRole('region', { name: 'Seu professor hoje' });
    expect(within(today).getByText('Ana Prado')).toBeTruthy();
    expect(within(today).getByText('Hipertrofia e mobilidade')).toBeTruthy();
    expect(within(today).getByText('CREF 012345-G/SP')).toBeTruthy();
    expect(within(today).getByRole('img', { name: 'Foto de Ana Prado' })).toBeTruthy();
    const team = screen.getByRole('list', { name: 'Professores da academia' });
    expect(within(team).getAllByRole('listitem')).toHaveLength(2);
  });

  it('says when nobody attends the student yet today', async () => {
    await setMeta('gym', gym);
    api.gymCoaches.mockResolvedValue({ ok: true, data: [beto] });
    at('/academia');
    const today = await screen.findByRole('region', { name: 'Seu professor hoje' });
    expect(within(today).getByText(/Nenhum professor te atendeu hoje ainda/)).toBeTruthy();
  });

  it('a coach does not see the "your coach today" card, only the team', async () => {
    await setMeta('gym', { ...gym, role: 'coach' });
    api.gymCoaches.mockResolvedValue({ ok: true, data: [ana, beto] });
    at('/academia');
    expect(await screen.findByRole('list', { name: 'Professores da academia' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Seu professor hoje' })).toBeNull();
    expect(api.myCoachToday).not.toHaveBeenCalled();
  });
});
