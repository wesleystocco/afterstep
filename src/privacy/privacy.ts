import { db, getMeta, resetLocalData } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import { SYNC_TABLES } from '../db/types';
import { getProfile, saveProfile } from '../profile/profile';

export { consentOptional, isEnabled, setOptional, OPTIONAL_KEYS, type OptionalKey } from '../profile/profile';

/** Sugestões aceitas do Coach ficam em meta "accepted:<exercício>". Devolve quantas foram apagadas. */
export async function forgetLearned(): Promise<number> {
  const keys = (await db.meta.toArray()).map((m) => m.key).filter((k) => k.startsWith('accepted:'));
  await db.meta.bulkDelete(keys);
  return keys.length;
}

/** Apaga todos os registros de uma categoria (sem mexer no interruptor). Devolve quantos. */
export async function deleteCategory(cat: 'health' | 'nutrition' | 'body'): Promise<number> {
  if (cat === 'body') {
    const rows = (await db.body_measurements.toArray()).filter((r) => r.deleted_at === null);
    for (const r of rows) {
      // Medidas corporais: os valores opcionais são limpos antes de marcar como apagado (o peso é obrigatório no banco).
      await saveRow('body_measurements', { ...r, body_fat_pct: null, waist_cm: null, arm_cm: null, thigh_cm: null });
      await softDelete('body_measurements', r.id);
    }
    // Corpo rápido: altura e tipo de físico também são Medidas.
    const p = await getProfile();
    if (p && (p.height_cm != null || p.body_type != null)) await saveProfile({ height_cm: null, body_type: null });
    return rows.length;
  }
  if (cat === 'nutrition') {
    const rows = (await db.water_logs.toArray()).filter((r) => r.deleted_at === null);
    for (const r of rows) await softDelete('water_logs', r.id);
    const meals = (await db.meal_entries.toArray()).filter((r) => r.deleted_at === null);
    for (const r of meals) await softDelete('meal_entries', r.id);
    return rows.length + meals.length;
  }
  const rows = (await db.check_ins.toArray()).filter((r) => r.deleted_at === null);
  for (const r of rows) {
    // Dado de saúde: as respostas são limpas antes de marcar como apagado.
    await saveRow('check_ins', { ...r, sleep: null, energy: null, soreness: null, mood: null });
    await softDelete('check_ins', r.id);
  }
  // Fumo e álcool (Sobre você) também são dado de saúde.
  const p = await getProfile();
  if (p?.habits != null) await saveProfile({ habits: null });
  return rows.length;
}

const strip = <T extends object>(row: T) => {
  const { dirty: _d, server_seq: _s, ...rest } = row as T & { dirty?: unknown; server_seq?: unknown };
  return rest;
};

export async function exportData(at: Date = new Date()) {
  const profile = await getProfile();
  const tables: Record<string, object[]> = {};
  for (const t of SYNC_TABLES) {
    tables[t] = ((await db.table(t).toArray()) as Array<{ deleted_at: string | null }>).filter((r) => r.deleted_at === null).map(strip);
  }
  const learned: Record<string, unknown> = {};
  for (const m of await db.meta.toArray()) if (m.key.startsWith('accepted:')) learned[m.key.slice(9)] = m.value;
  return { app: 'AFTERSTEP', exported_at: at.toISOString(), profile: profile ? strip(profile) as typeof profile : undefined, tables, learned };
}

export function exportFileName(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `afterstep-meus-dados-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

type Rpc = () => Promise<{ error: unknown }>;

/** Exclui a conta só se o e-mail digitado bater. Dados do aparelho só somem depois que o servidor confirmar. */
export async function deleteAccount(typed: string, email: string, rpc: Rpc): Promise<'mismatch' | 'failed' | 'done'> {
  if (typed.trim().toLowerCase() !== email.trim().toLowerCase()) return 'mismatch';
  const { error } = await rpc();
  if (error) return 'failed';
  await resetLocalData();
  return (await getMeta('user_id')) === undefined ? 'done' : 'failed';
}
