import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const admin = vi.hoisted(() => ({ listUsers: vi.fn(), listInvites: vi.fn() }));
vi.mock('./admin', async (orig) => ({ ...(await orig<typeof import('./admin')>()), ...admin }));
vi.mock('../gym/api', () => ({ adminListGyms: vi.fn().mockResolvedValue({ ok: true, data: [{ members: 183 }, { members: 7 }] }) }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ userId: 'me' }) }));

import { AdminPanel } from './AdminPanel';

const u = (id: string, email: string, over = {}) => ({
  id, email, created_at: '2026-11-01T00:00:00Z', last_sign_in_at: null, last_sync_at: null,
  disabled: false, role: 'user', sessions_count: 0, invite_code: null, ...over,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T12:00:00Z') });
  admin.listUsers.mockResolvedValue({ ok: true, data: [
    u('me', 'eu@afterstep.app', { role: 'admin', last_sync_at: '2026-12-18T10:00:00Z', sessions_count: 10 }),
    u('a', 'ana@teste.com', { created_at: '2026-12-16T00:00:00Z', last_sync_at: '2026-12-17T00:00:00Z', sessions_count: 4 }),
    u('b', 'bruno@teste.com'),
  ] });
});
afterEach(() => vi.useRealTimers());

const open = () => render(<MemoryRouter><AdminPanel /></MemoryRouter>);

describe('Painel do administrador', () => {
  it('opens with a summary of accounts, activity, workouts and gyms', async () => {
    open();
    const summary = await screen.findByRole('region', { name: 'Resumo' });
    expect(await within(summary).findByText('190 pessoas')).toBeTruthy();
    expect(within(summary).getByText('Contas').parentElement!.textContent).toContain('3');
    expect(within(summary).getByText('+1 nesta semana')).toBeTruthy();
    expect(within(summary).getByText('Ativas em 7 dias').parentElement!.textContent).toContain('2');
    expect(within(summary).getByText('Treinos registrados').parentElement!.textContent).toContain('14');
    expect(within(summary).getByText('Academias').parentElement!.textContent).toContain('2');
  });

  it('finds an account by e-mail', async () => {
    open();
    await screen.findByText(/bruno@teste.com/);
    fireEvent.change(screen.getByLabelText('Buscar conta por e-mail'), { target: { value: 'ANA' } });
    expect(screen.getByText(/ana@teste.com/)).toBeTruthy();
    expect(screen.queryByText(/bruno@teste.com/)).toBeNull();
  });

  it('says what went wrong with the accounts and tries again', async () => {
    const ok = await admin.listUsers();
    admin.listUsers.mockResolvedValue({ ok: false, error: 'Sua sessão expirou. Saia e entre de novo.' });
    open();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Sua sessão expirou');
    admin.listUsers.mockResolvedValue(ok);
    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText(/bruno@teste.com/)).toBeTruthy();
  });
});
