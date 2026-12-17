import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetLocalData, setMeta } from '../db/local';
import type { MyGym } from './gym';
import { OwnerPanel } from './OwnerPanel';

const api = vi.hoisted(() => ({
  gymOverview: vi.fn(), gymMembers: vi.fn(), setMemberRole: vi.fn(), removeMember: vi.fn(), setBrand: vi.fn(), rotateCode: vi.fn(),
  gymInvites: vi.fn(), createInvite: vi.fn(), revokeInvite: vi.fn(),
}));
vi.mock('./api', () => api);
const card = vi.hoisted(() => ({ imageToDataUrl: vi.fn() }));
vi.mock('../profile/card', async (orig) => ({ ...(await orig<typeof import('../profile/card')>()), imageToDataUrl: card.imageToDataUrl }));
vi.mock('qrcode', () => ({ toString: async () => '<svg><path d="M0 0"/></svg>' }));

const owner: MyGym = {
  id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'owner',
  share_training: false, join_code: 'AB12CD34', plan: 'pro', seat_limit: 300, palette: 'brasa',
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
    fireEvent.click(await screen.findByRole('tab', { name: 'Membros' }));
    fireEvent.click(await screen.findByRole('button', { name: /Sumidos há 14\+ dias \(1\)/ }));
    const list = screen.getByRole('list', { name: 'Membros' });
    expect(within(list).getByText('Bia')).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: 'Tornar professor' }));
    await waitFor(() => expect(api.setMemberRole).toHaveBeenCalledWith('u1', 'coach'));
  });

  it('shows each member with their photo, or initials when there is none', async () => {
    await setMeta('gym', owner);
    api.gymMembers.mockResolvedValue({ ok: true, data: [
      { user_id: 'u1', name: 'Bia Lima', role: 'student', joined_at: '2026-10-01T00:00:00Z', last_workout_at: null, last_checkin_at: null, avatar: 'data:image/webp;base64,AAAA' },
      { user_id: 'u2', name: 'Caio Reis', role: 'coach', joined_at: '2026-10-01T00:00:00Z', last_workout_at: null, last_checkin_at: null, avatar: null },
    ] });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Membros' }));
    const list = await screen.findByRole('list', { name: 'Membros' });
    expect(within(list).getByRole('img', { name: 'Foto de Bia Lima' }).getAttribute('src')).toBe('data:image/webp;base64,AAAA');
    expect(within(list).getByText('CR')).toBeTruthy();
  });

  it('picks a palette from the ready ones (no free color) and saves name and palette', async () => {
    await setMeta('gym', owner);
    api.setBrand.mockResolvedValue({ ok: true, data: undefined });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Marca' }));
    expect(screen.queryByLabelText(/digite a cor/)).toBeNull();
    const group = screen.getByRole('radiogroup', { name: 'Paleta de cores' });
    expect(within(group).getAllByRole('radio')).toHaveLength(8);
    expect(within(group).getByRole('radio', { name: /Brasa/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(group).getByRole('radio', { name: /Oceano/ }));
    fireEvent.change(screen.getByLabelText('Nome da academia'), { target: { value: 'Forte Centro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() => expect(api.setBrand).toHaveBeenCalledWith('Forte Centro', 'oceano', undefined));
  });

  it('uploads a logo from the device, shrinks it, and can take it off', async () => {
    await setMeta('gym', { ...owner, logo_url: 'data:image/png;base64,OLD' });
    api.setBrand.mockResolvedValue({ ok: true, data: undefined });
    card.imageToDataUrl.mockResolvedValue('data:image/webp;base64,LOGO');
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Marca' }));
    fireEvent.change(screen.getByLabelText('Enviar logo'), { target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] } });
    await waitFor(() => expect(card.imageToDataUrl).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() => expect(api.setBrand).toHaveBeenLastCalledWith('Academia Forte', 'brasa', 'data:image/webp;base64,LOGO'));
    fireEvent.click(screen.getByRole('button', { name: 'Tirar logo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() => expect(api.setBrand).toHaveBeenLastCalledWith('Academia Forte', 'brasa', ''));
  });

  it('creates invites for coaches and students with a number of uses, and cancels one', async () => {
    await setMeta('gym', owner);
    api.gymInvites.mockResolvedValue({ ok: true, data: [
      { code: 'PROF1234', role: 'coach', max_uses: 1, uses: 0, revoked: false, created_at: '2026-12-16T10:00:00Z', created_by_name: 'Dono' },
      { code: 'ALUN5678', role: 'student', max_uses: 30, uses: 12, revoked: false, created_at: '2026-12-15T10:00:00Z', created_by_name: 'Ana' },
    ] });
    api.createInvite.mockResolvedValue({ ok: true, data: 'NOVO0001' });
    api.revokeInvite.mockResolvedValue({ ok: true, data: undefined });
    at();
    fireEvent.click(await screen.findByRole('tab', { name: 'Convites' }));
    const list = await screen.findByRole('list', { name: 'Convites da academia' });
    expect(within(list).getByText('12 de 30 usados')).toBeTruthy();
    expect(within(list).getByText(/criado por Ana/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Professor' }));
    fireEvent.click(screen.getByRole('radio', { name: '1 pessoa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Criar convite' }));
    await waitFor(() => expect(api.createInvite).toHaveBeenCalledWith('coach', 1));
    expect((await screen.findByRole('status')).textContent).toContain('NOVO0001');
    fireEvent.click(within(list).getByRole('button', { name: 'Cancelar convite PROF1234' }));
    await waitFor(() => expect(api.revokeInvite).toHaveBeenCalledWith('PROF1234'));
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
