import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { loadEnv } from 'vite';

const env = loadEnv('test', process.cwd(), '');
const code = env.TEST_INVITE_CODE;
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const PASSWORD = 'senha-de-teste-123';

if (!code) console.warn('rls.test: defina TEST_INVITE_CODE em .env.test.local para rodar estes testes.');
const d = code ? describe : describe.skip;

const newClient = (): SupabaseClient =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function signup(label: string) {
  const client = newClient();
  const email = `rls-${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@${env.TEST_EMAIL_DOMAIN ?? "mailinator.com"}`;
  const { data, error } = await client.auth.signUp({ email, password: PASSWORD, options: { data: { invite_code: code } } });
  if (error || !data.user) throw new Error(`signUp ${label}: ${error?.message}`);
  return { client, email, id: data.user.id };
}

const routine = (id: string, userId: string, name: string, updated_at: string) => ({
  id, user_id: userId, name, origin: 'manual', position: 0, updated_at,
});

d('RLS e funcoes do banco', () => {
  const users: Array<{ client: SupabaseClient }> = [];
  let A: Awaited<ReturnType<typeof signup>>;
  let B: Awaited<ReturnType<typeof signup>>;

  beforeAll(async () => {
    A = await signup('a');
    B = await signup('b');
    users.push(A, B);
  });

  afterAll(async () => {
    for (const u of users) await u.client.rpc('delete_my_account');
  });

  it('recusa cadastro com convite invalido', async () => {
    const { error } = await newClient().auth.signUp({
      email: `rls-bad-${Date.now()}@${env.TEST_EMAIL_DOMAIN ?? "mailinator.com"}`, password: PASSWORD, options: { data: { invite_code: 'NAO-EXISTE' } },
    });
    expect(error).not.toBeNull();
    const { data } = await newClient().rpc('check_invite', { p_code: 'NAO-EXISTE' });
    expect(data).toBe(false);
  });

  it('aceita check_invite com o convite de teste', async () => {
    const { data } = await newClient().rpc('check_invite', { p_code: code });
    expect(data).toBe(true);
  });

  it('isola linhas entre contas', async () => {
    const id = randomUUID();
    const ins = await A.client.from('routines').insert(routine(id, A.id, 'Ficha de A', new Date().toISOString()));
    expect(ins.error).toBeNull();

    const seen = await B.client.from('routines').select('*').eq('id', id);
    expect(seen.data).toEqual([]);

    const upd = await B.client.from('routines').update({ name: 'invadida' }).eq('id', id).select();
    expect(upd.data).toEqual([]);

    const forged = await B.client.from('routines').insert(routine(randomUUID(), A.id, 'forjada', new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('impede que o usuario se torne administrador', async () => {
    const { error } = await A.client.from('profiles').update({ role: 'admin' }).eq('id', A.id);
    expect(error).not.toBeNull();
    const { data } = await A.client.from('profiles').select('role').eq('id', A.id).single();
    expect(data?.role).toBe('user');
  });

  it('bloqueia funcoes de administrador para usuario comum', async () => {
    for (const [fn, args] of [
      ['admin_list_users', {}], ['admin_create_invite', { p_max_uses: 1 }], ['admin_list_invites', {}],
      ['admin_delete_user', { p_user: B.id }], ['admin_set_disabled', { p_user: B.id, p_disabled: true }],
    ] as const) {
      const { error } = await A.client.rpc(fn, args);
      expect(error, fn).not.toBeNull();
    }
  });

  it('mantem a edicao mais recente (LWW) e renumera server_seq', async () => {
    const id = randomUUID();
    const first = await A.client.from('routines')
      .upsert(routine(id, A.id, 'Nome novo', '2026-01-02T00:00:00Z'), { onConflict: 'id' }).select().single();
    expect(first.error).toBeNull();
    const stale = await A.client.from('routines')
      .upsert(routine(id, A.id, 'Nome velho', '2026-01-01T00:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(stale.data?.name).toBe('Nome novo');
    expect(stale.data?.server_seq).toBeGreaterThan(first.data?.server_seq);
  });

  it('upsert repetido nao duplica', async () => {
    const id = randomUUID();
    const row = routine(id, A.id, 'Repetida', new Date().toISOString());
    await A.client.from('routines').upsert(row, { onConflict: 'id' });
    await A.client.from('routines').upsert(row, { onConflict: 'id' });
    const { data } = await A.client.from('routines').select('id').eq('id', id);
    expect(data).toHaveLength(1);
  });

  it('exercicios: leitura para todos, escrita so do administrador', async () => {
    const read = await A.client.from('exercises').select('id');
    expect(read.data!.length).toBeGreaterThanOrEqual(30);
    const write = await A.client.from('exercises')
      .insert({ slug: `x-${Date.now()}`, name: 'X', muscle_group: 'Teste' });
    expect(write.error).not.toBeNull();
  });


  const water = (id: string, userId: string, ml: number, updatedAt: string) => ({
    id, user_id: userId, ml, logged_at: '2026-12-15T10:00:00Z', updated_at: updatedAt,
  });

  it('agua: usuario nao ve nem altera a agua de outro', async () => {
    const id = randomUUID();
    const ins = await A.client.from('water_logs').upsert(water(id, A.id, 250, new Date().toISOString()), { onConflict: 'id' });
    expect(ins.error).toBeNull();
    const seen = await B.client.from('water_logs').select('id').eq('id', id);
    expect(seen.data).toHaveLength(0);
    await B.client.from('water_logs').update({ ml: 999 }).eq('id', id);
    const mine = await A.client.from('water_logs').select('ml').eq('id', id).single();
    expect(mine.data?.ml).toBe(250);
    const forged = await B.client.from('water_logs').insert(water(randomUUID(), A.id, 250, new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('agua: ml fora de 1 a 3000 e recusado', async () => {
    for (const ml of [0, 3001, -5]) {
      const { error } = await A.client.from('water_logs').insert(water(randomUUID(), A.id, ml, new Date().toISOString()));
      expect(error, String(ml)).not.toBeNull();
    }
    for (const ml of [1, 3000]) {
      const { error } = await A.client.from('water_logs').insert(water(randomUUID(), A.id, ml, new Date().toISOString()));
      expect(error, String(ml)).toBeNull();
    }
  });

  it('agua: upsert repetido nao duplica e edicao antiga nao vence', async () => {
    const id = randomUUID();
    await A.client.from('water_logs').upsert(water(id, A.id, 500, '2026-01-02T00:00:00Z'), { onConflict: 'id' });
    await A.client.from('water_logs').upsert(water(id, A.id, 500, '2026-01-02T00:00:00Z'), { onConflict: 'id' });
    const stale = await A.client.from('water_logs')
      .upsert(water(id, A.id, 100, '2026-01-01T00:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(stale.data?.ml).toBe(500);
    const all = await A.client.from('water_logs').select('id').eq('id', id);
    expect(all.data).toHaveLength(1);
  });

  it('perfil: usuario altera a propria meta de agua e nao a de outro', async () => {
    const own = await A.client.from('profiles').update({ water_goal_ml: 3000 }).eq('id', A.id);
    expect(own.error).toBeNull();
    const read = await A.client.from('profiles').select('water_goal_ml').eq('id', A.id).single();
    expect(read.data?.water_goal_ml).toBe(3000);
    await A.client.from('profiles').update({ water_goal_ml: 4000 }).eq('id', B.id);
    const other = await B.client.from('profiles').select('water_goal_ml').eq('id', B.id).single();
    expect(other.data?.water_goal_ml).toBe(2500);
  });

  it('perfil: meta de agua fora de 500 a 10000 e recusada', async () => {
    for (const v of [100, 10001]) {
      const { error } = await A.client.from('profiles').update({ water_goal_ml: v }).eq('id', A.id);
      expect(error, String(v)).not.toBeNull();
    }
  });

  const checkIn = (id: string, userId: string, day: string, v: Record<string, number | null>, updatedAt: string) => ({
    id, user_id: userId, day, sleep: null, energy: null, soreness: null, mood: null, ...v, updated_at: updatedAt,
  });

  it('check-in: usuario nao ve nem altera o check-in de outro', async () => {
    const id = randomUUID();
    const ins = await A.client.from('check_ins').upsert(checkIn(id, A.id, '2026-12-01', { sleep: 3 }, new Date().toISOString()), { onConflict: 'id' });
    expect(ins.error).toBeNull();
    const seen = await B.client.from('check_ins').select('id').eq('id', id);
    expect(seen.data).toHaveLength(0);
    await B.client.from('check_ins').update({ sleep: 1 }).eq('id', id);
    const mine = await A.client.from('check_ins').select('sleep').eq('id', id).single();
    expect(mine.data?.sleep).toBe(3);
    const forged = await B.client.from('check_ins').insert(checkIn(randomUUID(), A.id, '2026-12-02', {}, new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('check-in: respostas fora da faixa sao recusadas e vazias sao aceitas', async () => {
    const bad: Array<Record<string, number>> = [{ sleep: 0 }, { sleep: 5 }, { energy: 4 }, { soreness: 3 }, { soreness: -1 }, { mood: 0 }];
    for (const [i, v] of bad.entries()) {
      const { error } = await A.client.from('check_ins').insert(checkIn(randomUUID(), A.id, `2026-11-${String(i + 1).padStart(2, '0')}`, v, new Date().toISOString()));
      expect(error, JSON.stringify(v)).not.toBeNull();
    }
    const ok = await A.client.from('check_ins').insert(checkIn(randomUUID(), A.id, '2026-11-20', { sleep: 4, energy: 3, soreness: 0, mood: 1 }, new Date().toISOString()));
    expect(ok.error).toBeNull();
    const empty = await A.client.from('check_ins').insert(checkIn(randomUUID(), A.id, '2026-11-21', {}, new Date().toISOString()));
    expect(empty.error).toBeNull();
  });

  it('check-in: um por dia por pessoa', async () => {
    const first = await A.client.from('check_ins').insert(checkIn(randomUUID(), A.id, '2026-11-25', { mood: 2 }, new Date().toISOString()));
    expect(first.error).toBeNull();
    const second = await A.client.from('check_ins').insert(checkIn(randomUUID(), A.id, '2026-11-25', { mood: 3 }, new Date().toISOString()));
    expect(second.error).not.toBeNull();
    const other = await B.client.from('check_ins').insert(checkIn(randomUUID(), B.id, '2026-11-25', { mood: 3 }, new Date().toISOString()));
    expect(other.error).toBeNull();
  });

  it('check-in: upsert repetido nao duplica e edicao antiga nao vence', async () => {
    const id = randomUUID();
    await A.client.from('check_ins').upsert(checkIn(id, A.id, '2026-11-28', { energy: 2 }, '2026-11-28T10:00:00Z'), { onConflict: 'id' });
    await A.client.from('check_ins').upsert(checkIn(id, A.id, '2026-11-28', { energy: 2 }, '2026-11-28T10:00:00Z'), { onConflict: 'id' });
    const stale = await A.client.from('check_ins')
      .upsert(checkIn(id, A.id, '2026-11-28', { energy: 1 }, '2026-11-28T09:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(stale.data?.energy).toBe(2);
    const all = await A.client.from('check_ins').select('id').eq('user_id', A.id).eq('day', '2026-11-28');
    expect(all.data).toHaveLength(1);
  });

  const body = (id: string, userId: string, v: Record<string, unknown>, updatedAt: string) => ({
    id, user_id: userId, measured_on: '2026-12-10', weight_kg: 72.4, source: 'manual', ...v, updated_at: updatedAt,
  });

  it('medidas: usuario nao ve nem altera as medidas de outro', async () => {
    const id = randomUUID();
    const ins = await A.client.from('body_measurements').upsert(body(id, A.id, {}, new Date().toISOString()), { onConflict: 'id' });
    expect(ins.error).toBeNull();
    const seen = await B.client.from('body_measurements').select('id').eq('id', id);
    expect(seen.data).toHaveLength(0);
    await B.client.from('body_measurements').update({ weight_kg: 99 }).eq('id', id);
    const mine = await A.client.from('body_measurements').select('weight_kg').eq('id', id).single();
    expect(Number(mine.data?.weight_kg)).toBe(72.4);
    const forged = await B.client.from('body_measurements').insert(body(randomUUID(), A.id, {}, new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('medidas: valores fora da faixa sao recusados e opcionais vazios aceitos', async () => {
    const bad: Array<Record<string, unknown>> = [
      { weight_kg: 10 }, { weight_kg: 401 }, { source: 'olho' }, { body_fat_pct: 1 }, { body_fat_pct: 80 },
      { waist_cm: 20 }, { arm_cm: 101 }, { thigh_cm: 10 },
    ];
    for (const v of bad) {
      const { error } = await A.client.from('body_measurements').insert(body(randomUUID(), A.id, v, new Date().toISOString()));
      expect(error, JSON.stringify(v)).not.toBeNull();
    }
    const full = await A.client.from('body_measurements').insert(body(randomUUID(), A.id,
      { source: 'bia', body_fat_pct: 19.2, waist_cm: 82, arm_cm: 35.5, thigh_cm: 58 }, new Date().toISOString()));
    expect(full.error).toBeNull();
    const twoSameDay = await A.client.from('body_measurements').insert(body(randomUUID(), A.id, {}, new Date().toISOString()));
    expect(twoSameDay.error).toBeNull();
  });

  it('medidas: upsert repetido nao duplica e edicao antiga nao vence', async () => {
    const id = randomUUID();
    await A.client.from('body_measurements').upsert(body(id, A.id, { weight_kg: 70 }, '2026-12-10T10:00:00Z'), { onConflict: 'id' });
    await A.client.from('body_measurements').upsert(body(id, A.id, { weight_kg: 70 }, '2026-12-10T10:00:00Z'), { onConflict: 'id' });
    const stale = await A.client.from('body_measurements')
      .upsert(body(id, A.id, { weight_kg: 90 }, '2026-12-10T09:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(Number(stale.data?.weight_kg)).toBe(70);
    const all = await A.client.from('body_measurements').select('id').eq('id', id);
    expect(all.data).toHaveLength(1);
  });

  it('delete_my_account remove a conta', async () => {
    const C = await signup('c');
    const del = await C.client.rpc('delete_my_account');
    expect(del.error).toBeNull();
    const login = await newClient().auth.signInWithPassword({ email: C.email, password: PASSWORD });
    expect(login.error).not.toBeNull();
  });
});
