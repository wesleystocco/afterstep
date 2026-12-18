import { resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { db } from '../db/local';

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  authSignOut: vi.fn(),
  rpc: vi.fn(),
  syncOnce: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { signUp: mocks.signUp, signInWithPassword: mocks.signIn, signOut: mocks.authSignOut },
    rpc: mocks.rpc,
  },
}));
vi.mock('../sync/engine', () => ({ syncOnce: mocks.syncOnce }));
vi.mock('../sync/remote', () => ({ createSupabaseRemote: () => ({}) }));

import { adoptUser, checkSignOut, signIn, signOut, signUpWithInvite } from './auth';

beforeEach(async () => {
  vi.clearAllMocks();
  await resetLocalData();
  await setMeta('user_id', 'u1');
  mocks.authSignOut.mockResolvedValue({ error: null });
  mocks.syncOnce.mockResolvedValue({ pushed: 0, pulled: 0 });
});

describe('signUpWithInvite', () => {
  it('rejects a 7 character password before any network call', async () => {
    const res = await signUpWithInvite('a@b.com', '1234567', 'CODIGO');
    expect(res).toEqual({ ok: false, reason: 'weak_password' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it('rejects an invalid invite without calling signUp', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    const res = await signUpWithInvite('a@b.com', '12345678', 'RUIM');
    expect(res).toEqual({ ok: false, reason: 'invalid_invite' });
    expect(mocks.rpc).toHaveBeenCalledWith('check_invite', { p_code: 'RUIM' });
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it('passes the invite code as user metadata', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.signUp.mockResolvedValue({ data: { user: { id: 'x' } }, error: null });
    const res = await signUpWithInvite('a@b.com', '12345678', 'BOM');
    expect(res).toEqual({ ok: true });
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'a@b.com', password: '12345678', options: { data: { invite_code: 'BOM' } },
    });
  });

  it('maps an already registered email', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.signUp.mockResolvedValue({ data: { user: null }, error: { message: 'User already registered', status: 422 } });
    expect(await signUpWithInvite('a@b.com', '12345678', 'BOM')).toEqual({ ok: false, reason: 'email_taken' });
  });

  it('maps the database trigger rejection to invalid_invite', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.signUp.mockResolvedValue({ data: { user: null }, error: { message: 'Database error saving new user', status: 500 } });
    expect(await signUpWithInvite('a@b.com', '12345678', 'BOM')).toEqual({ ok: false, reason: 'invalid_invite' });
  });
});

describe('signIn', () => {
  it('maps wrong credentials and banned users', async () => {
    mocks.signIn.mockResolvedValueOnce({ data: {}, error: { message: 'Invalid login credentials', status: 400 } });
    expect(await signIn('a@b.com', 'x')).toEqual({ ok: false, reason: 'invalid' });
    mocks.signIn.mockResolvedValueOnce({ data: {}, error: { message: 'User is banned', status: 400, code: 'user_banned' } });
    expect(await signIn('a@b.com', 'x')).toEqual({ ok: false, reason: 'disabled' });
  });
});

describe('signOut', () => {
  const pend = (n: number) =>
    Promise.all(Array.from({ length: n }, (_, i) =>
      saveRow('routines', { id: `r${i}`, name: 'A', day_of_week: null, origin: 'manual', position: 0 })));

  it('asks for confirmation when items are pending and the sync fails', async () => {
    await pend(2);
    mocks.syncOnce.mockResolvedValue({ pushed: 0, pulled: 0, error: 'rede' });
    expect(await checkSignOut()).toMatchObject({ pending: 2 });
    expect(await signOut({ force: false })).toBe('needs_confirmation');
    expect(mocks.authSignOut).not.toHaveBeenCalled();
    expect(await db.routines.count()).toBe(2);
  });

  it('signs out and wipes local data when forced', async () => {
    await pend(2);
    mocks.syncOnce.mockResolvedValue({ pushed: 0, pulled: 0, error: 'rede' });
    expect(await signOut({ force: true })).toBe('done');
    expect(mocks.authSignOut).toHaveBeenCalled();
    expect(await db.routines.count()).toBe(0);
  });

  it('syncs first and signs out when the queue empties', async () => {
    await pend(1);
    mocks.syncOnce.mockImplementation(async () => {
      await db.routines.toCollection().modify({ dirty: 0 });
      return { pushed: 1, pulled: 0 };
    });
    expect(await signOut({ force: false })).toBe('done');
    expect(await db.routines.count()).toBe(0);
  });

  it('signs out directly with nothing pending', async () => {
    expect(await signOut({ force: false })).toBe('done');
    expect(mocks.syncOnce).not.toHaveBeenCalled();
  });
});

describe('adoptUser', () => {
  it('keeps local data when the same user signs in again', async () => {
    await saveRow('routines', { id: 'r1', name: 'A', day_of_week: null, origin: 'manual', position: 0 });
    await adoptUser('u1', 'a@b.c');
    expect(await db.routines.count()).toBe(1);
  });
  it('wipes the previous account local data when a different user signs in on this device', async () => {
    await saveRow('routines', { id: 'r1', name: 'A', day_of_week: null, origin: 'manual', position: 0 });
    await adoptUser('u2', 'outra@b.c');
    expect(await db.routines.count()).toBe(0);
    const { getMeta } = await import('../db/local');
    expect(await getMeta('user_id')).toBe('u2');
    expect(await getMeta('email')).toBe('outra@b.c');
  });
  it('adopts the first user without wiping anything', async () => {
    await resetLocalData();
    await adoptUser('u1', 'a@b.c');
    const { getMeta } = await import('../db/local');
    expect(await getMeta('user_id')).toBe('u1');
  });
});

describe('clear messages for rate limit and bad e-mail', () => {
  it('sign in: too many attempts becomes rate_limited', async () => {
    mocks.signIn.mockResolvedValue({ error: { message: 'Request rate limit reached', status: 429, code: 'over_request_rate_limit' } });
    expect(await signIn('a@b.com', '12345678')).toEqual({ ok: false, reason: 'rate_limited' });
  });

  it('sign up: an e-mail with a bad format becomes invalid_email, and too many attempts rate_limited', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.signUp.mockResolvedValue({ error: { message: 'Unable to validate email address: invalid format', code: 'email_address_invalid', status: 400 } });
    expect(await signUpWithInvite('a@b', '12345678', 'CODIGO')).toEqual({ ok: false, reason: 'invalid_email' });
    mocks.signUp.mockResolvedValue({ error: { message: 'email rate limit exceeded', code: 'over_email_send_rate_limit', status: 429 } });
    expect(await signUpWithInvite('a@b.com', '12345678', 'CODIGO')).toEqual({ ok: false, reason: 'rate_limited' });
  });

  it('has a message for each new reason', async () => {
    const { authMessage } = await import('./auth');
    expect(authMessage.rate_limited).toBe('Muitas tentativas seguidas. Espere um minuto e tente de novo.');
    expect(authMessage.invalid_email).toBe('Confira o e-mail: parece incompleto');
  });
});
