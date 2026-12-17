import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetLocalData, setMeta } from '../db/local';
import type { MyGym } from './gym';
import { OwnerPanel } from './OwnerPanel';

const api = vi.hoisted(() => ({
  gymOverview: vi.fn(), gymMembers: vi.fn(), setMemberRole: vi.fn(), removeMember: vi.fn(), updateBrand: vi.fn(), rotateCode: vi.fn(),
}));
vi.mock('./api', () => api);
vi.mock('qrcode', () => ({ toString: async () => '<svg><path d="M0 0"/></svg>' }));

const owner: MyGym = {
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'owner',
  share_training: false, join_code: 'AB12CD34', plan: 'pro', seat_limit: 300,
};
const overview = {
  members: 200, students: 190, coaches: 4, new_members: 12, active: 150, workouts: 1420, checkins: 900,
  by_hour: Array.from({ length: 24 }, (_, h) => (h === 18 ? 80 : 5)), by_weekday: [10, 50, 40, 45, 30, 20, 5],
};
const at = () => render(
  <MemoryRouter initialEntries={['/academia/painel']}>
    <Routes>
      <Route path="/academia/painel" element={<OwnerPanel />} />
      <Route path="/academia" element={<p>tela da academia</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  Object.values(api).forEach((f) => f.mockReset());
  api.gymOverview.mockResolvedValue({ ok: true, data: overview });
});

describe('OwnerPanel', () => {
  it('sends anyone who is not the owner back to the gym page', async () => {
    await setMeta('gym', { ...owner, role: 'coach' });
    at();
    expect(await screen.findByText('tela da academia')).toBeTruthy();
  });

  it('shows engagement, seats and the busiest hours', async () => {
    await setMeta('gym', owner);
    at();
    expect(await screen.findByText('75%')).toBeTruthy();
    expect(screen.getByText('190 de 300 alunos do plano Pro')).toBeTruthy();
    expect(screen.getByText('Mais cheio: 18h às 19h, pelos check-ins.')).toBeTruthy();
    expect(screen.getByText('1.420')).toBeTruthy();
  });

  it('lists missing students and turns a student into a coach', async () => {
    await setMeta('gym', owner);
    api.gymMembers.mockResolvedValue({ ok: true, data: [
      { user_id: 'u1', name: 'Bia', role: 'student', joined_at: '2026-10-01T00:00:00Z', last_workout_at: null, last_checkin_at: null },
    ] });
    api.setMemberRole.mockResolvedValue({ ok: true, data: undefined });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Alunos' }));
    fireEvent.click(await screen.findByRole('button', { name: /Sumidos há 14\+ dias \(1\)/ }));
    const list = screen.getByRole('list', { name: 'Membros' });
    expect(within(list).getByText('Bia')).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: 'Tornar professor' }));
    await waitFor(() => expect(api.setMemberRole).toHaveBeenCalledWith('u1', 'coach'));
  });

  it('refuses a brand color that would be unreadable and saves a good one', async () => {
    await setMeta('gym', owner);
    api.updateBrand.mockResolvedValue({ ok: true, data: undefined });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Marca' }));
    const input = screen.getByLabelText('Ou digite a cor (ex.: #ff9c55)');
    fireEvent.change(input, { target: { value: '#1a237e' } });
    expect(screen.getByRole('button', { name: 'Salvar marca' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Usar a cor #48c9de' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() => expect(api.updateBrand).toHaveBeenCalledWith('Academia Forte', '#48c9de', null));
  });

  it('shows the front desk QR with the join code', async () => {
    await setMeta('gym', owner);
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Recepção' }));
    const desk = await screen.findByRole('img', { name: /academia\/checkin\/AB12CD34/ });
    expect(within(desk.closest('.owner__desk') as HTMLElement).getByText('AB12CD34')).toBeTruthy();
  });

  it('has an A4 sheet for printing: gym name, big QR, three steps and the code, hidden from screen readers', async () => {
    await setMeta('gym', owner);
    const { container } = at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Recepção' }));
    await screen.findByRole('img', { name: /AB12CD34/ });
    const sheet = container.querySelector('.owner__print') as HTMLElement;
    expect(sheet).toBeTruthy();
    expect(sheet.getAttribute('aria-hidden')).toBe('true');
    expect(sheet.textContent).toContain('Academia Forte');
    expect(sheet.querySelectorAll('ol li')).toHaveLength(3);
    expect(sheet.textContent).toContain('AB12CD34');
    await waitFor(() => expect(sheet.querySelector('svg')).toBeTruthy());
  });
});
