import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import type { Exercise, Food, Profile, SyncTable } from '../db/types';
import { syncOnce, type Remote, type RemoteProfile } from './engine';

type Row = Record<string, any>;

class FakeRemote implements Remote {
  tables: Record<string, Map<string, Row>> = {
    routines: new Map(), routine_exercises: new Map(), workout_sessions: new Map(), set_logs: new Map(), water_logs: new Map(), check_ins: new Map(), body_measurements: new Map(), meal_entries: new Map(),
  };
  exercises: Exercise[] = [];
  foods: Food[] = [];
  foodPulls = 0;
  profile: RemoteProfile | null = null;
  seq = 0;
  pushCalls = 0;
  pushOrder: SyncTable[] = [];
  pullArgs: Array<[SyncTable, number]> = [];
  profilePatches: Array<Record<string, unknown>> = [];
  failBeforeWrite = false;
  failAfterWrite = false;
  failPull = false;
  failTable: SyncTable | null = null;
  failProfile = false;
  missingTable: SyncTable | null = null;
  missingColumns: string[] = [];
  gate: Promise<void> | null = null;
  started!: () => void;
  pushStarted = new Promise<void>((r) => { this.started = r; });

  async push(table: SyncTable, rows: Row[]) {
    this.pushCalls++;
    this.pushOrder.push(table);
    if (this.failTable === table) throw new Error('tabela ausente: ' + table);
    if (this.missingTable === table) throw new Error(`Could not find the table 'public.${table}' in the schema cache`);
    this.started();
    for (const r of rows) {
      expect('dirty' in r).toBe(false);
      expect('server_seq' in r).toBe(false);
    }
    if (this.gate) await this.gate;
    if (this.failBeforeWrite) { this.failBeforeWrite = false; throw new Error('rede caiu'); }
    for (const r of rows) {
      const cur = this.tables[table].get(r.id);
      if (cur && r.updated_at < cur.updated_at) { this.tables[table].set(r.id, { ...cur, server_seq: ++this.seq }); continue; }
      this.tables[table].set(r.id, { ...r, server_seq: ++this.seq });
    }
    if (this.failAfterWrite) { this.failAfterWrite = false; throw new Error('timeout'); }
  }
  async pull(table: SyncTable, afterSeq: number, limit: number) {
    this.pullArgs.push([table, afterSeq]);
    if (this.failPull) throw new Error('rede caiu');
    return [...this.tables[table].values()].filter((r) => r.server_seq > afterSeq)
      .sort((a, b) => a.server_seq - b.server_seq).slice(0, limit);
  }
  async pullExercises(afterSeq: number, limit: number) {
    return this.exercises.filter((e) => (e.server_seq ?? 0) > afterSeq).slice(0, limit);
  }
  async pullFoods(afterSeq: number, limit: number) {
    this.foodPulls++;
    return this.foods.filter((e) => (e.server_seq ?? 0) > afterSeq).slice(0, limit);
  }
  async pushProfile(patch: Record<string, unknown>) {
    if (this.failProfile) throw new Error('coluna ausente');
    const col = this.missingColumns.find((k) => k in patch);
    if (col) throw new Error(`Could not find the '${col}' column of 'profiles' in the schema cache`);
    this.profilePatches.push(patch);
  }
  async pullProfile() { return this.profile; }
  seed(table: SyncTable, row: Row) { this.tables[table].set(row.id, { ...row, server_seq: ++this.seq }); }
}

const routine = (over: Row = {}) => ({
  id: 'r1', name: 'Upper A', day_of_week: 2, origin: 'regras' as const, position: 0, ...over,
});
const remoteRoutine = (over: Row = {}) => ({
  id: 'r1', user_id: 'u1', name: 'Remota', day_of_week: null, origin: 'manual', position: 0,
  updated_at: '2026-01-01T10:00:00.000Z', deleted_at: null, ...over,
});

let remote: FakeRemote;
beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  remote = new FakeRemote();
});

describe('push', () => {
  it('sends dirty rows parent before child and clears dirty', async () => {
    await saveRow('routines', routine());
    await saveRow('routine_exercises', {
      id: 'e1', routine_id: 'r1', exercise_id: 'x1', position: 0, sets: 4, reps_min: 8, reps_max: 10, rest_seconds: 90,
    });
    const res = await syncOnce(remote);
    expect(res.error).toBeUndefined();
    expect(res.pushed).toBe(2);
    expect(remote.pushOrder).toEqual(['routines', 'routine_exercises']);
    expect((await db.routines.get('r1'))!.dirty).toBe(0);

    const again = await syncOnce(remote);
    expect(again.pushed).toBe(0);
  });

  it('retry after a lost response keeps one remote row', async () => {
    await saveRow('routines', routine());
    remote.failAfterWrite = true;
    const first = await syncOnce(remote);
    expect(first.error).toBeDefined();
    expect((await db.routines.get('r1'))!.dirty).toBe(1);
    const second = await syncOnce(remote);
    expect(second.error).toBeUndefined();
    expect(remote.tables.routines.size).toBe(1);
    expect((await db.routines.get('r1'))!.dirty).toBe(0);
  });

  it('keeps a row dirty when it is edited while its push is in flight', async () => {
    await saveRow('routines', routine());
    let release!: () => void;
    remote.gate = new Promise<void>((r) => { release = r; });
    const running = syncOnce(remote);
    await remote.pushStarted;
    await saveRow('routines', routine({ name: 'Editada durante o envio' }));
    release();
    await running;
    const local = (await db.routines.get('r1'))!;
    expect(local.dirty).toBe(1);
    expect(local.name).toBe('Editada durante o envio');
  });

  it('a network error leaves dirty rows and cursors untouched', async () => {
    await saveRow('routines', routine());
    remote.failBeforeWrite = true;
    const res = await syncOnce(remote);
    expect(res.error).toBe('rede caiu');
    expect((await db.routines.get('r1'))!.dirty).toBe(1);
    expect(await getMeta('cursor:routines')).toBeUndefined();
  });

  it('two simultaneous calls share one push', async () => {
    await saveRow('routines', routine());
    const [a, b] = await Promise.all([syncOnce(remote), syncOnce(remote)]);
    expect(a).toBe(b);
    expect(remote.pushCalls).toBe(1);
  });
});

describe('pull', () => {
  it('applies new rows, advances the cursor and asks only for newer rows next time', async () => {
    remote.seed('routines', remoteRoutine());
    await syncOnce(remote);
    const local = (await db.routines.get('r1'))!;
    expect(local.name).toBe('Remota');
    expect(local.dirty).toBe(0);
    expect(await getMeta('cursor:routines')).toBe(1);

    remote.seed('routines', remoteRoutine({ id: 'r2' }));
    remote.pullArgs = [];
    await syncOnce(remote);
    expect(remote.pullArgs.find(([t]) => t === 'routines')).toEqual(['routines', 1]);
    expect(await db.routines.count()).toBe(2);
  });

  it('keeps a newer dirty local row over an older remote row', async () => {
    await saveRow('routines', routine({ name: 'Local nova' }));
    await db.routines.update('r1', { updated_at: '2026-01-01T10:00:00.000Z' });
    remote.seed('routines', remoteRoutine({ updated_at: '2026-01-01T09:00:00.000Z' }));
    await syncOnce(remote);
    expect((await db.routines.get('r1'))!.name).toBe('Local nova');
  });

  it('applies a newer remote row over an older dirty local row', async () => {
    await saveRow('routines', routine({ name: 'Local velha' }));
    await db.routines.update('r1', { updated_at: '2026-01-01T10:00:00.000Z' });
    remote.seed('routines', remoteRoutine({ updated_at: '2026-01-01T11:00:00.000Z' }));
    await syncOnce(remote);
    const local = (await db.routines.get('r1'))!;
    expect(local.name).toBe('Remota');
    expect(local.dirty).toBe(0);
  });

  it('applies a remote row over a clean local row', async () => {
    await db.routines.put({ ...remoteRoutine({ name: 'Antiga', updated_at: '2026-01-01T08:00:00.000Z' }), server_seq: 0, dirty: 0 } as any);
    remote.seed('routines', remoteRoutine({ updated_at: '2026-01-01T09:00:00.000Z' }));
    await syncOnce(remote);
    expect((await db.routines.get('r1'))!.name).toBe('Remota');
  });

  it('stores remote tombstones', async () => {
    remote.seed('routines', remoteRoutine({ deleted_at: '2026-01-02T00:00:00.000Z', updated_at: '2026-01-02T00:00:00.000Z' }));
    await syncOnce(remote);
    expect((await db.routines.get('r1'))!.deleted_at).toBe('2026-01-02T00:00:00.000Z');
  });

  it('normalizes postgres timestamps to ISO Z', async () => {
    remote.seed('routines', remoteRoutine({ updated_at: '2026-01-01T10:00:00+00:00' }));
    await syncOnce(remote);
    expect((await db.routines.get('r1'))!.updated_at).toBe('2026-01-01T10:00:00.000Z');
  });

  it('caches exercises', async () => {
    remote.exercises = [{
      id: 'x1', slug: 'supino-reto', name: 'Supino reto', muscle_group: 'Peito', equipment: 'Barra',
      updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 3,
    }];
    await syncOnce(remote);
    expect((await db.exercises.get('x1'))!.slug).toBe('supino-reto');
    expect(await getMeta('cursor:exercises')).toBe(3);
  });
});

describe('profile', () => {
  it('pushes a dirty profile and stores role and disabled from the server', async () => {
    const p: Profile = {
      id: 'u1', display_name: 'Wesley', goal: 'forca', days_per_week: 4, water_goal_ml: 2500, consent: null,
      dirty: 1, updated_at: '2026-01-01T00:00:00.000Z',
    };
    await db.profile.put(p);
    remote.profile = { id: 'u1', role: 'admin', disabled: false, display_name: 'Wesley', goal: 'forca', days_per_week: 4 };
    await syncOnce(remote);
    expect(remote.profilePatches[0]).toMatchObject({ display_name: 'Wesley', goal: 'forca', days_per_week: 4 });
    expect((await db.profile.get('u1'))!.dirty).toBe(0);
    expect(await getMeta('role')).toBe('admin');
    expect(await getMeta('disabled')).toBe(false);
  });
});

describe('isolated failures', () => {
  it('a failing profile push does not stop the tables', async () => {
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ display_name: 'Ana' });
    await saveRow('routines', routine());
    remote.failProfile = true;
    const res = await syncOnce(remote);
    expect(res.error).toBe('coluna ausente');
    expect((await db.routines.get('r1'))!.dirty).toBe(0);
  });

  it('a failing table does not stop the next ones and keeps its own rows dirty', async () => {
    await saveRow('routines', routine());
    await saveRow('workout_sessions', {
      id: 's1', routine_id: null, routine_name: 'X', status: 'active' as const, started_at: '2026-01-01T10:00:00.000Z',
      ended_at: null, rating: null,
    });
    remote.failTable = 'routines';
    const res = await syncOnce(remote);
    expect(res.error).toBe('tabela ausente: routines');
    expect((await db.routines.get('r1'))!.dirty).toBe(1);
    expect(await getMeta('cursor:routines')).toBeUndefined();
    expect((await db.workout_sessions.get('s1'))!.dirty).toBe(0);
    expect(remote.profilePatches.some((p) => 'last_sync_at' in p)).toBe(false);
  });

  it('a table the server does not have yet waits, without failing the sync', async () => {
    await saveRow('routines', routine());
    remote.missingTable = 'routines';
    const res = await syncOnce(remote);
    expect(res.error).toBeUndefined();
    expect(res.waiting).toEqual(['routines']);
    expect(await getMeta('sync_waiting')).toEqual(['routines']);
    expect((await db.routines.get('r1'))!.dirty).toBe(1);
    expect(remote.profilePatches.some((p) => 'last_sync_at' in p)).toBe(true);
  });

  it('a profile with fields the server does not have yet still sends the basic ones', async () => {
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ display_name: 'Ana', session_minutes: 45 });
    remote.missingColumns = ['session_minutes'];
    const res = await syncOnce(remote);
    expect(res.error).toBeUndefined();
    expect(remote.profilePatches[0]).toMatchObject({ display_name: 'Ana' });
    expect('session_minutes' in remote.profilePatches[0]).toBe(false);
    expect(res.waiting).toEqual(['profiles']);
    expect((await db.profile.toArray())[0].dirty).toBe(1);
  });

  it('a clean sync reports no error and records last_sync_at', async () => {
    await saveRow('routines', routine());
    const res = await syncOnce(remote);
    expect(res.error).toBeUndefined();
    expect(remote.profilePatches.some((p) => 'last_sync_at' in p)).toBe(true);
  });
});

describe('check-in', () => {
  it('pushes today\'s check-in and clears dirty', async () => {
    const { saveCheckIn } = await import('../checkin/checkin');
    const { setOptional } = await import('../profile/profile');
    await setOptional('health', true);
    const saved = await saveCheckIn({ sleep: 3, energy: 2, soreness: 0, mood: 3 });
    const res = await syncOnce(remote);
    expect(res.error).toBeUndefined();
    expect(remote.pushOrder).toContain('check_ins');
    expect((await db.check_ins.get(saved.id))!.dirty).toBe(0);
  });
});

describe('water', () => {
  it('sends water logs after set logs', async () => {
    const { defaultConsent, saveProfile } = await import('../profile/profile');
    await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, nutrition: true } } });
    await saveRow('routines', routine());
    await saveRow('water_logs', { id: 'w1', ml: 250, logged_at: '2026-12-15T10:00:00.000Z' });
    await syncOnce(remote);
    expect(remote.pushOrder.indexOf('water_logs')).toBeGreaterThan(remote.pushOrder.indexOf('routines'));
    expect((await db.water_logs.get('w1'))!.dirty).toBe(0);
  });

  describe('body measurements', () => {
    it('does not push measurements while the body permission is off', async () => {
      await saveRow('body_measurements', {
        id: 'm1', measured_on: '2026-12-15', weight_kg: 72, source: 'Manual', body_fat_pct: null,
        waist_cm: null, arm_cm: null, thigh_cm: null,
      });
      const result = await syncOnce(remote);
      expect(result.error).toBeUndefined();
      expect(remote.pushOrder).not.toContain('body_measurements');
      expect((await db.body_measurements.get('m1'))!.dirty).toBe(1);
    });

    it('pushes measurements when the body permission is on', async () => {
      const { defaultConsent, saveProfile } = await import('../profile/profile');
      await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, body: true } } });
      await saveRow('body_measurements', {
        id: 'm1', measured_on: '2026-12-15', weight_kg: 72, source: 'Manual', body_fat_pct: null,
        waist_cm: null, arm_cm: null, thigh_cm: null,
      });
      const result = await syncOnce(remote);
      expect(result.error).toBeUndefined();
      expect(remote.pushOrder).toContain('body_measurements');
      expect((await db.body_measurements.get('m1'))!.dirty).toBe(0);
    });
  });

  it('does not sync water logs while nutrition permission is off', async () => {
    await saveRow('water_logs', { id: 'w1', ml: 250, logged_at: '2026-12-15T10:00:00.000Z' });
    const result = await syncOnce(remote);
    expect(result.error).toBeUndefined();
    expect(remote.pushOrder).not.toContain('water_logs');
    expect((await db.water_logs.get('w1'))!.dirty).toBe(1);
  });

  describe('nutrition', () => {
    const entry = { id: 'e1', day: '2026-12-16', meal: 'almoco' as const, name: 'Arroz branco, cozido', grams: 150, kcal: 192, protein_g: 3.8, carbs_g: 42.2, fat_g: 0.3, food_id: null };
    const rice: Food = { id: 'f1', slug: 'arroz-branco-cozido', name: 'Arroz branco, cozido', kcal: 128, protein_g: 2.5, carbs_g: 28.1, fat_g: 0.2, source: 'TACO', updated_at: '2026-12-16T00:00:00.000Z', deleted_at: null, server_seq: 7 };
    const turnOn = async () => (await import('../profile/profile')).setOptional('nutrition', true);

    it('keeps meals and the food base off the network while Nutrição is off', async () => {
      remote.foods = [rice];
      await saveRow('meal_entries', entry);
      const result = await syncOnce(remote);
      expect(result.error).toBeUndefined();
      expect(remote.pushOrder).not.toContain('meal_entries');
      expect(remote.foodPulls).toBe(0);
      expect((await db.meal_entries.get('e1'))!.dirty).toBe(1);
    });

    it('pushes meals and pulls the food base once Nutrição is on', async () => {
      await turnOn();
      remote.foods = [rice];
      await saveRow('meal_entries', entry);
      const result = await syncOnce(remote);
      expect(result.error).toBeUndefined();
      expect(remote.tables.meal_entries.get('e1')).toMatchObject({ kcal: 192, grams: 150 });
      expect(await db.foods.get('f1')).toMatchObject({ slug: 'arroz-branco-cozido', kcal: 128 });
      expect(await getMeta('cursor:foods')).toBe(7);
    });

    it('stores food values from the server as numbers', async () => {
      await turnOn();
      remote.foods = [{ ...rice, kcal: '128.0' as unknown as number, protein_g: '2.5' as unknown as number }];
      await syncOnce(remote);
      const f = await db.foods.get('f1');
      expect(f!.kcal).toBe(128);
      expect(f!.protein_g).toBe(2.5);
    });

    it('sends nutrition goals only after the person sets them', async () => {
      const { saveProfile } = await import('../profile/profile');
      await saveProfile({ water_goal_ml: 2500 });
      await syncOnce(remote);
      expect(remote.profilePatches[0]).not.toHaveProperty('kcal_goal');
      await saveProfile({ kcal_goal: 2200, protein_goal_g: 140 });
      await syncOnce(remote);
      expect(remote.profilePatches.find((p) => 'kcal_goal' in p)).toMatchObject({ kcal_goal: 2200, protein_goal_g: 140 });
    });
  });

  it('pushes the water goal with the profile', async () => {
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ water_goal_ml: 3000 });
    await syncOnce(remote);
    expect(remote.profilePatches[0]).toMatchObject({ water_goal_ml: 3000 });
  });

  it('keeps the server water goal on a clean profile', async () => {
    remote.profile = { id: 'u1', role: 'user', disabled: false, water_goal_ml: 3500 };
    await syncOnce(remote);
    expect((await db.profile.get('u1'))!.water_goal_ml).toBe(3500);
  });

  it('brings photo, bio and CREF from the server to this device', async () => {
    remote.profile = { id: 'u1', role: 'user', disabled: false, avatar: 'data:image/webp;base64,AAAA', bio: 'Mobilidade', cref: null };
    await syncOnce(remote);
    expect(await getMeta('card')).toEqual({ avatar: 'data:image/webp;base64,AAAA', bio: 'Mobilidade', cref: null });
  });

  it('leaves the photo alone on a server that does not have the column yet', async () => {
    await setMeta('card', { avatar: 'data:image/webp;base64,BBBB', bio: null, cref: null });
    remote.profile = { id: 'u1', role: 'user', disabled: false };
    await syncOnce(remote);
    expect((await getMeta<{ avatar: string }>('card'))!.avatar).toBe('data:image/webp;base64,BBBB');
  });
});

describe('plan and quick body fields on the profile', () => {
  const lastPatch = () => remote.profilePatches.find((p) => 'display_name' in p)!;

  it('never sends plan fields that were never set', async () => {
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ display_name: 'Ana' });
    await syncOnce(remote);
    for (const k of ['height_cm', 'body_type', 'session_minutes', 'train_place']) expect(lastPatch()).not.toHaveProperty(k);
  });

  it('sends time and place always, height and body type only with Medidas on', async () => {
    const { saveProfile, defaultConsent, setOptional } = await import('../profile/profile');
    await saveProfile({ consent: defaultConsent(), session_minutes: 45, train_place: 'casa', height_cm: 170, body_type: 'normal' });
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ session_minutes: 45, train_place: 'casa' });
    expect(lastPatch()).not.toHaveProperty('height_cm');
    expect(lastPatch()).not.toHaveProperty('body_type');
    remote.profilePatches = [];
    await setOptional('body', true);
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ height_cm: 170, body_type: 'normal' });
  });

  it('clearing height and body type travels even with Medidas off', async () => {
    const { saveProfile, defaultConsent } = await import('../profile/profile');
    await saveProfile({ consent: defaultConsent(), height_cm: null, body_type: null });
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ height_cm: null, body_type: null });
  });

  it('sends preferences only once they were set, and brings them back from the server', async () => {
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ display_name: 'Ana' });
    await syncOnce(remote);
    expect(lastPatch()).not.toHaveProperty('preferences');
    remote.profilePatches = [];
    const prefs = { secondary_goal: 'condicionamento' as const, likes: ['bicicleta' as const], avoid_impact: true };
    await saveProfile({ goal: 'emagrecimento', preferences: prefs });
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ goal: 'emagrecimento', preferences: prefs });
  });

  it('keeps preferences that come from the server', async () => {
    remote.profile = { id: 'u1', goal: 'saude', days_per_week: 3, preferences: { likes: ['natacao'], avoid_impact: false } };
    await syncOnce(remote);
    expect((await db.profile.get('u1'))?.preferences).toEqual({ likes: ['natacao'], avoid_impact: false });
  });

  it('stores the plan fields that come from the server', async () => {
    remote.profile = { id: 'u1', goal: 'forca', days_per_week: 4, height_cm: 182, body_type: 'atletico', session_minutes: 60, train_place: 'academia' };
    await syncOnce(remote);
    expect(await db.profile.get('u1')).toMatchObject({ height_cm: 182, body_type: 'atletico', session_minutes: 60, train_place: 'academia' });
  });
});

describe('about-you fields on the profile', () => {
  const lastPatch = () => remote.profilePatches.find((p) => 'display_name' in p)!;

  it('sends sex, birth year and fitness once set, and brings them back from the server', async () => {
    const { saveProfile, defaultConsent } = await import('../profile/profile');
    await saveProfile({ consent: defaultConsent(), sex: 'feminino', birth_year: 1995, fitness: 'medio' });
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ sex: 'feminino', birth_year: 1995, fitness: 'medio' });
    await db.profile.clear();
    remote.profile = { id: 'u1', sex: 'masculino', birth_year: 1988, fitness: 'alto', habits: { smoker: false } };
    await syncOnce(remote);
    const p = (await db.profile.toArray())[0];
    expect(p).toMatchObject({ sex: 'masculino', birth_year: 1988, fitness: 'alto', habits: { smoker: false } });
  });

  it('sends habits only with Dados de saúde on, and clearing them always travels', async () => {
    const { saveProfile, defaultConsent, setOptional } = await import('../profile/profile');
    await saveProfile({ consent: defaultConsent(), habits: { smoker: true, alcohol: 'frequente' } });
    await syncOnce(remote);
    expect(lastPatch()).not.toHaveProperty('habits');
    remote.profilePatches = [];
    await setOptional('health', true);
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ habits: { smoker: true, alcohol: 'frequente' } });
    remote.profilePatches = [];
    await setOptional('health', false);
    await saveProfile({ habits: null });
    await syncOnce(remote);
    expect(lastPatch()).toMatchObject({ habits: null });
  });
});
