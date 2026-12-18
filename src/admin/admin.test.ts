import { vi } from 'vitest';

const rpc = vi.fn();
const upsert = vi.fn();
const update = vi.fn();
const eq = vi.fn();
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    from: () => ({
      upsert: (...a: unknown[]) => upsert(...a),
      update: (...a: unknown[]) => { update(...a); return { eq: (...b: unknown[]) => eq(...b) }; },
    }),
  },
}));

import {
  adminErrorText, adminSummary, createInvite, deleteUser, listInvites, listUsers, removeExercise, revokeInvite, saveExercise, setDisabled,
  type AdminUser,
} from './admin';

beforeEach(() => { rpc.mockReset(); upsert.mockReset(); update.mockReset(); eq.mockReset(); });

describe('listUsers', () => {
  it('calls admin_list_users and returns the rows', async () => {
    const rows = [{ id: 'u1', email: 'a@b.c', created_at: 'x', last_sign_in_at: null, last_sync_at: null, disabled: false, role: 'user', sessions_count: 3, invite_code: 'ABC' }];
    rpc.mockResolvedValue({ data: rows, error: null });
    expect(await listUsers()).toEqual({ ok: true, data: rows });
    expect(rpc).toHaveBeenCalledWith('admin_list_users');
  });
  it('turns an RPC error into { ok: false, error }', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'forbidden' } });
    expect(await listUsers()).toEqual({ ok: false, error: 'Esta conta não é administradora. Saia e entre com a conta de admin.' });
  });
  it('turns a thrown network failure into an error result', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await listUsers()).toMatchObject({ ok: false });
  });
});

describe('user actions', () => {
  it('deleteUser calls admin_delete_user with p_user', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await deleteUser('u1')).toEqual({ ok: true, data: undefined });
    expect(rpc).toHaveBeenCalledWith('admin_delete_user', { p_user: 'u1' });
  });
  it('setDisabled calls admin_set_disabled with p_user and p_disabled', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await setDisabled('u1', true);
    expect(rpc).toHaveBeenCalledWith('admin_set_disabled', { p_user: 'u1', p_disabled: true });
  });
});

describe('invites', () => {
  it('createInvite(5) sends p_max_uses and returns the code', async () => {
    rpc.mockResolvedValue({ data: 'AB12CD34', error: null });
    expect(await createInvite(5)).toEqual({ ok: true, data: 'AB12CD34' });
    expect(rpc).toHaveBeenCalledWith('admin_create_invite', { p_max_uses: 5 });
  });
  it('createInvite rejects a non-positive number of uses without calling the server', async () => {
    expect(await createInvite(0)).toEqual({ ok: false, error: 'Informe quantos usos o convite terá (mínimo 1)' });
    expect(rpc).not.toHaveBeenCalled();
  });
  it('revokeInvite and listInvites call their RPCs', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await revokeInvite('ab12');
    expect(rpc).toHaveBeenCalledWith('admin_revoke_invite', { p_code: 'ab12' });
    expect(await listInvites()).toEqual({ ok: true, data: [] });
    expect(rpc).toHaveBeenCalledWith('admin_list_invites');
  });
});

describe('exercises', () => {
  it('saveExercise upserts with a fresh updated_at and no deleted_at', async () => {
    upsert.mockResolvedValue({ error: null });
    const res = await saveExercise({ slug: 'remo', name: 'Remo', muscle_group: 'Costas', equipment: null });
    expect(res.ok).toBe(true);
    const row = upsert.mock.calls[0][0];
    expect(row).toMatchObject({ slug: 'remo', name: 'Remo', muscle_group: 'Costas', equipment: null, deleted_at: null });
    expect(typeof row.id).toBe('string');
    expect(Date.parse(row.updated_at)).not.toBeNaN();
  });
  it('saveExercise keeps the id when editing and requires slug and name', async () => {
    upsert.mockResolvedValue({ error: null });
    await saveExercise({ id: 'e1', slug: 'remo', name: 'Remo', muscle_group: 'Costas', equipment: null });
    expect(upsert.mock.calls[0][0].id).toBe('e1');
    expect(await saveExercise({ slug: '', name: 'X', muscle_group: 'A', equipment: null })).toMatchObject({ ok: false });
    expect(await saveExercise({ slug: 'x', name: ' ', muscle_group: 'A', equipment: null })).toMatchObject({ ok: false });
  });
  it('removeExercise soft-deletes with an update filtered by id', async () => {
    eq.mockResolvedValue({ error: null });
    expect(await removeExercise('e1')).toEqual({ ok: true, data: undefined });
    expect(update.mock.calls[0][0].deleted_at).not.toBeNull();
    expect(Date.parse(update.mock.calls[0][0].updated_at)).not.toBeNaN();
    expect(eq).toHaveBeenCalledWith('id', 'e1');
  });
});

describe('adminErrorText', () => {
  it('explains the usual failures in plain Portuguese', () => {
    expect(adminErrorText('JWT expired')).toBe('Sua sessão expirou. Saia e entre de novo.');
    expect(adminErrorText('forbidden')).toBe('Esta conta não é administradora. Saia e entre com a conta de admin.');
    expect(adminErrorText('Could not find the function public.admin_update_gym(p_gym, p_logo, p_name, p_palette) in the schema cache'))
      .toBe('O banco ainda não tem esta parte do app. Cole o supabase/TUDO.sql no SQL Editor do Supabase e rode.');
    expect(adminErrorText('Failed to fetch')).toBe('Sem conexão com o servidor. Confira a internet e tente de novo.');
    expect(adminErrorText('new row for relation "gyms" violates check constraint "gyms_name_check"')).toBe('O nome precisa ter de 2 a 80 letras.');
    expect(adminErrorText('algo estranho')).toBe('Não deu certo: algo estranho');
  });
});

describe('adminSummary', () => {
  const now = new Date('2026-12-18T12:00:00Z');
  const user = (over: Partial<AdminUser>): AdminUser => ({
    id: 'u', email: 'a@b.c', created_at: '2026-11-01T00:00:00Z', last_sign_in_at: null, last_sync_at: null,
    disabled: false, role: 'user', sessions_count: 0, invite_code: null, ...over,
  });
  it('counts accounts, new and active this week, workouts and gyms', () => {
    const users = [
      user({ created_at: '2026-12-15T00:00:00Z', last_sync_at: '2026-12-17T00:00:00Z', sessions_count: 4 }),
      user({ last_sign_in_at: '2026-12-12T00:00:00Z', sessions_count: 10 }),
      user({ last_sync_at: '2026-12-01T00:00:00Z', disabled: true }),
    ];
    const gyms = [{ members: 183 }, { members: 7 }];
    expect(adminSummary(users, gyms, now)).toEqual({ accounts: 3, newThisWeek: 1, activeThisWeek: 2, workouts: 14, disabled: 1, gyms: 2, gymMembers: 190 });
  });
});
