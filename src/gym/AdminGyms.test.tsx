import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminGyms } from './AdminGyms';

const api = vi.hoisted(() => ({ adminListGyms: vi.fn(), adminCreateGym: vi.fn(), adminUpdateGymPlan: vi.fn(), adminOwnerInvite: vi.fn(), adminUpdateGym: vi.fn() }));
vi.mock('./api', () => api);

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.adminListGyms.mockResolvedValue({ ok: true, data: [
    { id: 'g1', name: 'Academia Forte', plan: 'pro', seat_limit: 300, members: 183, join_code: 'AB12CD34', created_at: '2026-12-01T00:00:00Z', owner_name: 'Carla', owner_invite: null,
      palette: 'oceano', logo_url: null, coaches: 4, students: 178, checkins_30d: 540, active_30d: 120 },
    { id: 'g2', name: 'Academia Fit', plan: 'start', seat_limit: 100, members: 0, join_code: 'QQ11WW22', created_at: '2026-12-16T00:00:00Z', owner_name: null, owner_invite: 'DONO7788' },
  ] });
});

describe('AdminGyms (dono do app)', () => {
  it('lists each gym with its owner, or the owner invite still waiting to be used', async () => {
    render(<AdminGyms />);
    const forte = (await screen.findByText('Academia Forte')).closest('li')!;
    expect(within(forte).getByText(/183 de 300 alunos · Pro/)).toBeTruthy();
    expect(within(forte).getByText('Dono: Carla')).toBeTruthy();
    const fit = screen.getByText('Academia Fit').closest('li')!;
    expect(within(fit).getByText('DONO7788')).toBeTruthy();
    expect(within(fit).getByText(/Ninguém entrou como dono ainda/)).toBeTruthy();
  });

  it('creates the gym without picking an account and hands over the owner invite', async () => {
    api.adminCreateGym.mockResolvedValue({ ok: true, data: 'ZZ99YY88' });
    render(<AdminGyms />);
    fireEvent.change(await screen.findByLabelText('Nome da academia'), { target: { value: 'Studio Leve' } });
    fireEvent.change(screen.getByLabelText('Plano'), { target: { value: 'start' } });
    expect(screen.queryByLabelText(/Dono \(conta/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Criar academia e convite do dono' }));
    await waitFor(() => expect(api.adminCreateGym).toHaveBeenCalledWith('Studio Leve', 'start', 100));
    const done = await screen.findByRole('status');
    expect(done.textContent).toContain('Studio Leve criada');
    expect(done.textContent).toContain('ZZ99YY88');
  });

  it('makes a new owner invite when the old one got lost', async () => {
    api.adminOwnerInvite.mockResolvedValue({ ok: true, data: 'NOVO5544' });
    render(<AdminGyms />);
    const fit = (await screen.findByText('Academia Fit')).closest('li')!;
    fireEvent.click(within(fit).getByRole('button', { name: 'Novo convite de dono' }));
    await waitFor(() => expect(api.adminOwnerInvite).toHaveBeenCalledWith('g2'));
    expect((await screen.findByRole('status')).textContent).toContain('NOVO5544');
  });

  it('shows coaches, students and the last 30 days when the server sends them', async () => {
    render(<AdminGyms />);
    const forte = (await screen.findByText('Academia Forte')).closest('li')!;
    expect(within(forte).getByText('4 professores · 178 alunos')).toBeTruthy();
    expect(within(forte).getByText('Últimos 30 dias: 540 check-ins de 120 pessoas')).toBeTruthy();
    const fit = screen.getByText('Academia Fit').closest('li')!;
    expect(within(fit).queryByText(/Últimos 30 dias/)).toBeNull();
  });

  it('edits the name and palette of any gym', async () => {
    api.adminUpdateGym.mockResolvedValue({ ok: true, data: undefined });
    render(<AdminGyms />);
    const forte = (await screen.findByText('Academia Forte')).closest('li')!;
    fireEvent.click(within(forte).getByRole('button', { name: 'Editar marca' }));
    const name = within(forte).getByLabelText('Nome da academia') as HTMLInputElement;
    expect(name.value).toBe('Academia Forte');
    expect(within(forte).getByRole('radio', { name: /Oceano/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.change(name, { target: { value: 'Academia Forte Max' } });
    fireEvent.click(within(forte).getByRole('radio', { name: /Brasa/ }));
    fireEvent.click(within(forte).getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() => expect(api.adminUpdateGym).toHaveBeenCalledWith('g1', 'Academia Forte Max', 'brasa', undefined));
    await waitFor(() => expect(api.adminListGyms).toHaveBeenCalledTimes(2));
  });

  it('says what went wrong and tries again', async () => {
    api.adminListGyms.mockResolvedValueOnce({ ok: false, error: 'Sem conexão com o servidor. Confira a internet e tente de novo.' });
    render(<AdminGyms />);
    expect((await screen.findByRole('alert')).textContent).toContain('Sem conexão com o servidor');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Academia Forte')).toBeTruthy();
  });
});
