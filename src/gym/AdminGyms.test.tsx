import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminGyms } from './AdminGyms';

const api = vi.hoisted(() => ({ adminListGyms: vi.fn(), adminCreateGym: vi.fn(), adminUpdateGymPlan: vi.fn() }));
vi.mock('./api', () => api);
const admin = vi.hoisted(() => ({ listUsers: vi.fn() }));
vi.mock('../admin/admin', () => admin);

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  admin.listUsers.mockResolvedValue({ ok: true, data: [{ id: 'u9', email: 'dono@academia.com' }] });
  api.adminListGyms.mockResolvedValue({ ok: true, data: [
    { id: 'g1', name: 'Academia Forte', plan: 'pro', seat_limit: 300, members: 183, join_code: 'AB12CD34', created_at: '2026-12-01T00:00:00Z' },
  ] });
});

describe('AdminGyms', () => {
  it('lists gyms with seats in use and the join code', async () => {
    render(<AdminGyms />);
    expect(await screen.findByText('Academia Forte')).toBeTruthy();
    expect(screen.getByText(/183 de 300 alunos · Pro · código AB12CD34/)).toBeTruthy();
  });
  it('creates a gym on a plan, with its seats, for the chosen owner', async () => {
    api.adminCreateGym.mockResolvedValue({ ok: true, data: 'ZZ99YY88' });
    render(<AdminGyms />);
    fireEvent.change(await screen.findByLabelText('Nome da academia'), { target: { value: 'Studio Leve' } });
    fireEvent.change(screen.getByLabelText('Plano'), { target: { value: 'start' } });
    fireEvent.change(await screen.findByLabelText('Dono (conta já cadastrada)'), { target: { value: 'u9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar academia' }));
    await waitFor(() => expect(api.adminCreateGym).toHaveBeenCalledWith('Studio Leve', 'start', 100, 'u9'));
    expect(await screen.findByText(/Código para os alunos: ZZ99YY88/)).toBeTruthy();
  });
});
