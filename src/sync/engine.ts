import { db, getMeta, nowIso, setMeta } from '../db/local';
import { SYNC_TABLES, type Exercise, type Food, type Profile, type SyncTable } from '../db/types';
import { isEnabled, type OptionalKey } from '../profile/profile';

export type ProfilePatch = {
  display_name?: string | null;
  goal?: Profile['goal'];
  days_per_week?: number;
  water_goal_ml?: number;
  kcal_goal?: number | null;
  protein_goal_g?: number | null;
  carbs_goal_g?: number | null;
  fat_goal_g?: number | null;
  height_cm?: number | null;
  body_type?: Profile['body_type'];
  session_minutes?: number | null;
  train_place?: Profile['train_place'];
  preferences?: Profile['preferences'];
  sex?: Profile['sex'];
  birth_year?: number | null;
  fitness?: Profile['fitness'];
  habits?: Profile['habits'];
  consent?: Profile['consent'];
  last_sync_at?: string;
  last_seen_at?: string;
};

export type RemoteProfile = Partial<Profile> & {
  role?: 'user' | 'admin'; disabled?: boolean;
  /** Foto e perfil público (0011); ausentes num servidor sem essas colunas. */
  avatar?: string | null; bio?: string | null; cref?: string | null;
};

type Row = Record<string, any>;

export interface Remote {
  push(table: SyncTable, rows: Row[]): Promise<void>;
  pull(table: SyncTable, afterSeq: number, limit: number): Promise<Row[]>;
  pullExercises(afterSeq: number, limit: number): Promise<Exercise[]>;
  pullFoods(afterSeq: number, limit: number): Promise<Food[]>;
  pushProfile(patch: ProfilePatch): Promise<void>;
  pullProfile(): Promise<RemoteProfile | null>;
}

/** waiting: partes que o servidor ainda não tem (SQL pendente); os dados ficam guardados no aparelho. */
export type SyncResult = { pushed: number; pulled: number; error?: string; waiting?: string[] };

/** O servidor respondeu que a tabela ou a coluna não existe: falta rodar uma atualização do banco. */
export const serverLacks = (e: unknown): boolean =>
  /schema cache|does not exist/i.test(e instanceof Error ? e.message : String(e));

const PUSH_BATCH = 200;
const PULL_BATCH = 500;
const TIME_FIELDS = ['updated_at', 'deleted_at', 'started_at', 'ended_at', 'done_at'];

let inflight: Promise<SyncResult> | null = null;

export function syncOnce(remote: Remote): Promise<SyncResult> {
  if (!inflight) {
    inflight = run(remote).finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

function normalize(row: Row): Row {
  const out: Row = { ...row };
  for (const f of TIME_FIELDS) {
    if (typeof out[f] === 'string') out[f] = new Date(out[f]).toISOString();
  }
  return out;
}

/** Tabelas que só sincronizam com a permissão ligada (desligar corta a coleta e o envio, sem apagar). */
const CONSENT_FOR: Partial<Record<SyncTable, OptionalKey>> = {
  water_logs: 'nutrition', meal_entries: 'nutrition', body_measurements: 'body', check_ins: 'health',
};

async function run(remote: Remote): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0 };
  // Cada etapa roda mesmo que outra falhe; só a primeira falha é reportada.
  const wait = (part: string) => { (result.waiting ??= []).push(part); };
  const attempt = async (step: () => Promise<void>, part?: string): Promise<void> => {
    try {
      await step();
    } catch (e) {
      if (part && serverLacks(e)) wait(part);
      else result.error ??= e instanceof Error ? e.message : String(e);
    }
  };

  await attempt(async () => { if (await syncProfile(remote)) wait('profiles'); });
  await attempt(async () => { result.pulled += await pullExercises(remote); });
  if (isEnabled((await db.profile.toArray())[0], 'nutrition')) {
    await attempt(async () => { result.pulled += await pullFoods(remote); }, 'foods');
  }
  for (const table of SYNC_TABLES) {
    const purpose = CONSENT_FOR[table];
    if (purpose && !isEnabled((await db.profile.toArray())[0], purpose)) continue;
    // Envio e puxada de uma tabela formam uma unidade: se o envio falha, a puxada dela é pulada.
    await attempt(async () => {
      result.pushed += await pushTable(remote, table);
      result.pulled += await pullTable(remote, table);
    }, table);
  }
  await setMeta('sync_waiting', result.waiting ?? []);
  if (!result.error) {
    await attempt(async () => {
      const stamp = nowIso();
      await setMeta('last_sync_at', stamp);
      await remote.pushProfile({ last_sync_at: stamp });
    });
  }
  return result;
}

/** Devolve true quando o servidor ainda não aceita todos os campos: os básicos vão e o resto espera (perfil fica pendente). */
async function syncProfile(remote: Remote): Promise<boolean> {
  const local = (await db.profile.toArray())[0];
  let waiting = false;
  if (local?.dirty === 1) {
    const basic: ProfilePatch = {
      display_name: local.display_name,
      goal: local.goal,
      days_per_week: local.days_per_week,
      water_goal_ml: local.water_goal_ml,
      consent: local.consent,
    };
    try {
      await remote.pushProfile({ ...basic, ...goalPatch(local), ...planPatch(local) });
    } catch (e) {
      if (!serverLacks(e)) throw e;
      await remote.pushProfile(basic);
      waiting = true;
    }
    const current = await db.profile.get(local.id);
    if (!waiting && current && current.updated_at === local.updated_at) await db.profile.update(local.id, { dirty: 0 });
  }
  const server = await remote.pullProfile();
  if (!server) return waiting;
  if (server.role) await setMeta('role', server.role);
  if (typeof server.disabled === 'boolean') await setMeta('disabled', server.disabled);
  if ('avatar' in server) await setMeta('card', { avatar: server.avatar ?? null, bio: server.bio ?? null, cref: server.cref ?? null });
  const current = server.id ? await db.profile.get(server.id) : undefined;
  if (server.id && (!current || current.dirty === 0)) {
    await db.profile.put({
      id: server.id,
      display_name: server.display_name ?? null,
      goal: server.goal ?? null,
      days_per_week: server.days_per_week ?? 3,
      water_goal_ml: server.water_goal_ml ?? current?.water_goal_ml ?? 2500,
      kcal_goal: server.kcal_goal ?? current?.kcal_goal ?? null,
      protein_goal_g: server.protein_goal_g ?? current?.protein_goal_g ?? null,
      carbs_goal_g: server.carbs_goal_g ?? current?.carbs_goal_g ?? null,
      fat_goal_g: server.fat_goal_g ?? current?.fat_goal_g ?? null,
      height_cm: server.height_cm ?? current?.height_cm ?? null,
      body_type: server.body_type ?? current?.body_type ?? null,
      session_minutes: server.session_minutes ?? current?.session_minutes ?? null,
      train_place: server.train_place ?? current?.train_place ?? null,
      preferences: server.preferences ?? current?.preferences ?? null,
      sex: server.sex ?? current?.sex ?? null,
      birth_year: server.birth_year ?? current?.birth_year ?? null,
      fitness: server.fitness ?? current?.fitness ?? null,
      habits: server.habits ?? current?.habits ?? null,
      consent: server.consent ?? null,
      dirty: 0,
      updated_at: current?.updated_at ?? nowIso(),
    });
  }
  return waiting;
}

const GOAL_KEYS = ['kcal_goal', 'protein_goal_g', 'carbs_goal_g', 'fat_goal_g'] as const;

/** Metas só viajam depois que a pessoa mexeu nelas (um banco sem as colunas novas não trava o perfil). */
function goalPatch(p: Profile): ProfilePatch {
  const out: ProfilePatch = {};
  for (const k of GOAL_KEYS) if (p[k] !== undefined) out[k] = p[k] ?? null;
  return out;
}

/**
 * Campos de Montar meu treino e do corpo rápido: só viajam depois de preenchidos.
 * Altura e tipo de físico pertencem a Medidas: com ela desligada só viaja a limpeza (null).
 */
function planPatch(p: Profile): ProfilePatch {
  const out: ProfilePatch = {};
  if (p.session_minutes !== undefined) out.session_minutes = p.session_minutes ?? null;
  if (p.train_place !== undefined) out.train_place = p.train_place ?? null;
  if (p.preferences !== undefined) out.preferences = p.preferences ?? null;
  const body = isEnabled(p, 'body');
  if (p.height_cm !== undefined && (body || p.height_cm === null)) out.height_cm = p.height_cm;
  if (p.body_type !== undefined && (body || p.body_type === null)) out.body_type = p.body_type;
  if (p.sex !== undefined) out.sex = p.sex ?? null;
  if (p.birth_year !== undefined) out.birth_year = p.birth_year ?? null;
  if (p.fitness !== undefined) out.fitness = p.fitness ?? null;
  // Fumo e álcool são dado de saúde: só com Dados de saúde; apagar (null) sempre viaja.
  if (p.habits !== undefined && (isEnabled(p, 'health') || p.habits === null)) out.habits = p.habits;
  return out;
}

async function pullFoods(remote: Remote): Promise<number> {
  let cursor = (await getMeta<number>('cursor:foods')) ?? 0;
  let total = 0;
  for (;;) {
    const rows = await remote.pullFoods(cursor, PULL_BATCH);
    for (const r of rows) {
      await db.foods.put({ ...normalize(r), kcal: Number(r.kcal), protein_g: Number(r.protein_g), carbs_g: Number(r.carbs_g), fat_g: Number(r.fat_g) } as Food);
      cursor = Math.max(cursor, r.server_seq ?? 0);
    }
    total += rows.length;
    await setMeta('cursor:foods', cursor);
    if (rows.length < PULL_BATCH) return total;
  }
}

async function pullExercises(remote: Remote): Promise<number> {
  let cursor = (await getMeta<number>('cursor:exercises')) ?? 0;
  let total = 0;
  for (;;) {
    const rows = await remote.pullExercises(cursor, PULL_BATCH);
    for (const r of rows) {
      await db.exercises.put(normalize(r) as Exercise);
      cursor = Math.max(cursor, r.server_seq ?? 0);
    }
    total += rows.length;
    await setMeta('cursor:exercises', cursor);
    if (rows.length < PULL_BATCH) return total;
  }
}

async function pushTable(remote: Remote, table: SyncTable): Promise<number> {
  const store = db.table(table);
  const dirty = (await store.where('dirty').equals(1).toArray()) as Row[];
  for (let i = 0; i < dirty.length; i += PUSH_BATCH) {
    const chunk = dirty.slice(i, i + PUSH_BATCH);
    const payload = chunk.map(({ dirty: _d, server_seq: _s, ...rest }) => rest);
    await remote.push(table, payload);
    await db.transaction('rw', store, async () => {
      for (const sent of chunk) {
        const current = (await store.get(sent.id)) as Row | undefined;
        if (current && current.dirty === 1 && current.updated_at === sent.updated_at) {
          await store.update(sent.id, { dirty: 0 });
        }
      }
    });
  }
  return dirty.length;
}

async function pullTable(remote: Remote, table: SyncTable): Promise<number> {
  const store = db.table(table);
  const key = `cursor:${table}`;
  let cursor = (await getMeta<number>(key)) ?? 0;
  let total = 0;
  for (;;) {
    const rows = await remote.pull(table, cursor, PULL_BATCH);
    for (const raw of rows) {
      const remoteRow = normalize(raw);
      const local = (await store.get(remoteRow.id)) as Row | undefined;
      if (!local || local.dirty === 0 || remoteRow.updated_at >= local.updated_at) {
        await store.put({ ...remoteRow, dirty: 0 });
      }
      cursor = Math.max(cursor, remoteRow.server_seq ?? 0);
    }
    total += rows.length;
    await setMeta(key, cursor);
    if (rows.length < PULL_BATCH) return total;
  }
}
