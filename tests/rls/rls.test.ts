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

  const bodyMeasurement = (id: string, userId: string, weight: number, updatedAt: string) => ({
    id, user_id: userId, measured_on: '2026-12-01', weight_kg: weight, source: 'BIA',
    body_fat_pct: 20, waist_cm: null, arm_cm: null, thigh_cm: null, updated_at: updatedAt,
  });

  it('medidas: usuario nao ve nem altera medidas de outra conta', async () => {
    const id = randomUUID();
    const ins = await A.client.from('body_measurements').upsert(bodyMeasurement(id, A.id, 72.5, new Date().toISOString()), { onConflict: 'id' });
    expect(ins.error).toBeNull();
    const seen = await B.client.from('body_measurements').select('id').eq('id', id);
    expect(seen.data).toHaveLength(0);
    await B.client.from('body_measurements').update({ weight_kg: 50 }).eq('id', id);
    const mine = await A.client.from('body_measurements').select('weight_kg').eq('id', id).single();
    expect(mine.data?.weight_kg).toBe(72.5);
    const forged = await B.client.from('body_measurements').insert(bodyMeasurement(randomUUID(), A.id, 72.5, new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('medidas: rejeita valores fora da faixa', async () => {
    for (const weight of [19.9, 500.1]) {
      const { error } = await A.client.from('body_measurements').insert(bodyMeasurement(randomUUID(), A.id, weight, new Date().toISOString()));
      expect(error, String(weight)).not.toBeNull();
    }
    const badSource = await A.client.from('body_measurements').insert({
      ...bodyMeasurement(randomUUID(), A.id, 72, new Date().toISOString()), source: 'Estimado',
    });
    expect(badSource.error).not.toBeNull();
    const badFat = await A.client.from('body_measurements').insert({
      ...bodyMeasurement(randomUUID(), A.id, 72, new Date().toISOString()), body_fat_pct: 71,
    });
    expect(badFat.error).not.toBeNull();
  });

  it('medidas: atualizacao mais antiga nao substitui a recente', async () => {
    const id = randomUUID();
    const first = await A.client.from('body_measurements')
      .upsert(bodyMeasurement(id, A.id, 72.5, '2026-12-02T10:00:00Z'), { onConflict: 'id' }).select().single();
    expect(first.error).toBeNull();
    const stale = await A.client.from('body_measurements')
      .upsert(bodyMeasurement(id, A.id, 68, '2026-12-01T10:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(stale.data?.weight_kg).toBe(72.5);
  });

  const meal = (id: string, userId: string, kcal: number, updatedAt: string) => ({
    id, user_id: userId, day: '2026-12-16', meal: 'almoco', name: 'Arroz branco, cozido', grams: 150,
    kcal, protein_g: 3.8, carbs_g: 42.2, fat_g: 0.3, updated_at: updatedAt,
  });

  it('alimentos: leitura para todos, escrita so do administrador', async () => {
    const read = await A.client.from('foods').select('slug, kcal').eq('slug', 'arroz-branco-cozido').single();
    expect(read.error).toBeNull();
    expect(Number(read.data?.kcal)).toBe(128);
    const write = await A.client.from('foods')
      .insert({ slug: `x-${Date.now()}`, name: 'X', kcal: 1, protein_g: 0, carbs_g: 0, fat_g: 0, source: 'teste' });
    expect(write.error).not.toBeNull();
    await A.client.from('foods').update({ kcal: 1 }).eq('slug', 'arroz-branco-cozido');
    const again = await A.client.from('foods').select('kcal').eq('slug', 'arroz-branco-cozido').single();
    expect(Number(again.data?.kcal)).toBe(128);
  });

  it('refeicoes: usuario nao ve nem altera a refeicao de outro', async () => {
    const id = randomUUID();
    const ins = await A.client.from('meal_entries').upsert(meal(id, A.id, 192, new Date().toISOString()), { onConflict: 'id' });
    expect(ins.error).toBeNull();
    const seen = await B.client.from('meal_entries').select('id').eq('id', id);
    expect(seen.data).toHaveLength(0);
    await B.client.from('meal_entries').update({ kcal: 9999 }).eq('id', id);
    const mine = await A.client.from('meal_entries').select('kcal').eq('id', id).single();
    expect(Number(mine.data?.kcal)).toBe(192);
    const forged = await B.client.from('meal_entries').insert(meal(randomUUID(), A.id, 100, new Date().toISOString()));
    expect(forged.error).not.toBeNull();
  });

  it('refeicoes: refeicao e gramas fora do permitido sao recusados', async () => {
    const bad = [{ meal: 'ceia' }, { grams: 0 }, { grams: 5001 }, { kcal: -1 }, { name: '' }];
    for (const patch of bad) {
      const { error } = await A.client.from('meal_entries').insert({ ...meal(randomUUID(), A.id, 100, new Date().toISOString()), ...patch });
      expect(error, JSON.stringify(patch)).not.toBeNull();
    }
  });

  it('refeicoes: edicao antiga nao vence a recente', async () => {
    const id = randomUUID();
    await A.client.from('meal_entries').upsert(meal(id, A.id, 300, '2026-12-02T10:00:00Z'), { onConflict: 'id' });
    const stale = await A.client.from('meal_entries')
      .upsert(meal(id, A.id, 100, '2026-12-01T10:00:00Z'), { onConflict: 'id' }).select().single();
    expect(stale.error).toBeNull();
    expect(Number(stale.data?.kcal)).toBe(300);
  });

  it('metas de nutricao: a propria pessoa edita, fora da faixa e recusado', async () => {
    const ok = await A.client.from('profiles').update({ kcal_goal: 2200, protein_goal_g: 140 }).eq('id', A.id);
    expect(ok.error).toBeNull();
    const bad = await A.client.from('profiles').update({ kcal_goal: 100 }).eq('id', A.id);
    expect(bad.error).not.toBeNull();
    await B.client.from('profiles').update({ kcal_goal: 3000 }).eq('id', A.id);
    const mine = await A.client.from('profiles').select('kcal_goal').eq('id', A.id).single();
    expect(mine.data?.kcal_goal).toBe(2200);
  });

  it('corpo rapido e plano: a propria pessoa edita, valor invalido e recusado', async () => {
    const ok = await A.client.from('profiles')
      .update({ height_cm: 170.5, body_type: 'definido', session_minutes: 45, train_place: 'casa' }).eq('id', A.id);
    expect(ok.error).toBeNull();
    expect((await A.client.from('profiles').update({ height_cm: 90 }).eq('id', A.id)).error).not.toBeNull();
    expect((await A.client.from('profiles').update({ body_type: 'magro' }).eq('id', A.id)).error).not.toBeNull();
    expect((await A.client.from('profiles').update({ train_place: 'parque' }).eq('id', A.id)).error).not.toBeNull();
    await B.client.from('profiles').update({ height_cm: 200 }).eq('id', A.id);
    const mine = await A.client.from('profiles').select('height_cm, body_type').eq('id', A.id).single();
    expect(Number(mine.data?.height_cm)).toBe(170.5);
    expect(mine.data?.body_type).toBe('definido');
  });

  it('academias (0009): quem não é dono nem professor não vê nada da academia de ninguém', async () => {
    expect((await A.client.rpc('my_gym_info')).data).toEqual([]);
    for (const fn of ['gym_overview', 'gym_members_list', 'gym_rotate_code', 'coach_students', 'admin_list_gyms']) {
      expect((await A.client.rpc(fn)).error?.message, fn).toMatch(/forbidden/);
    }
    expect((await A.client.rpc('gym_update_brand', { p_name: 'X', p_color: '#ffffff', p_logo_url: null })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('coach_student_workouts', { p_student: B.id })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('admin_create_gym', { p_name: 'X', p_plan: 'pro', p_seats: 10 })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('join_gym', { p_code: 'NAOEXISTE' })).error?.message).toMatch(/gym_code_invalid/);
    expect((await A.client.rpc('gym_checkin')).error?.message).toMatch(/not_in_gym/);
    // a contagem de vagas é interna: ninguém chama direto para sondar academias
    expect((await A.client.rpc('gym_has_seat', { p_gym: randomUUID() })).error).not.toBeNull();
    expect((await A.client.from('gyms').select('id')).data).toEqual([]);
    expect((await A.client.from('gym_members').insert({ gym_id: randomUUID(), user_id: A.id, role: 'owner' })).error).not.toBeNull();
  });

  it('papéis (0011): quem está fora da academia não convida, não atende e não muda a marca', async () => {
    for (const fn of ['gym_invites_list']) {
      expect((await A.client.rpc(fn)).error?.message, fn).toMatch(/forbidden/);
    }
    for (const role of ['student', 'coach', 'owner']) {
      expect((await A.client.rpc('gym_create_invite', { p_role: role, p_uses: 5 })).error?.message, role).toMatch(/forbidden/);
    }
    expect((await A.client.rpc('gym_revoke_invite', { p_code: 'NAOEXISTE' })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('gym_set_brand', { p_name: 'X', p_palette: 'oceano', p_logo: null })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('coach_claim_student', { p_student: B.id })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('admin_owner_invite', { p_gym: randomUUID() })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('admin_update_gym_plan', { p_gym: randomUUID(), p_plan: 'pro', p_seats: 10 })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('admin_update_gym', { p_gym: randomUUID(), p_name: 'Outra', p_palette: 'lima', p_logo: null })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('my_coach_today')).data ?? []).toEqual([]);
    expect((await A.client.rpc('gym_coaches')).data ?? []).toEqual([]);
    // o vínculo professor-aluno do dia só muda pelas funções: ninguém grava direto
    expect((await A.client.from('coach_assignments').select('student_id')).data).toEqual([]);
    expect((await A.client.from('coach_assignments').insert({ gym_id: randomUUID(), student_id: B.id, coach_id: A.id })).error).not.toBeNull();
    expect((await A.client.from('invites').insert({ code: 'HACK' + Date.now(), max_uses: 99 })).error).not.toBeNull();
  });

  it('cardápio (0012): quem está fora da academia não manda nem lê cardápio de ninguém', async () => {
    expect((await A.client.rpc('coach_send_meal_plan', { p_student: B.id, p_plan: { meals: [] }, p_note: null })).error?.message).toMatch(/forbidden/);
    expect((await A.client.rpc('my_meal_plans')).data).toEqual([]);
    expect((await A.client.from('meal_plans').select('id')).data).toEqual([]);
    expect((await A.client.from('meal_plans').insert({ gym_id: randomUUID(), student_id: B.id, coach_id: A.id, plan: {} })).error).not.toBeNull();
  });

  it('foto e apresentação (0011): cada um só muda o próprio cartão', async () => {
    expect((await A.client.rpc('profile_set_card', { p_avatar: null, p_bio: 'Oi', p_cref: null })).error).toBeNull();
    await B.client.from('profiles').update({ bio: 'invadido' }).eq('id', A.id);
    const mine = await A.client.from('profiles').select('bio').eq('id', A.id).single();
    expect(mine.data?.bio).toBe('Oi');
  });

  it('delete_my_account remove a conta', async () => {
    const C = await signup('c');
    const del = await C.client.rpc('delete_my_account');
    expect(del.error).toBeNull();
    const login = await newClient().auth.signInWithPassword({ email: C.email, password: PASSWORD });
    expect(login.error).not.toBeNull();
  });
});
