import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { WaterLog } from '../db/types';
import { DEFAULT_WATER_GOAL_ML, getProfile, saveProfile } from '../profile/profile';

const MAX_ML = 3000;

export function localDay(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseMl(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= MAX_ML ? n : null;
}

export async function addWater(
  ml: number, at: Date = new Date(),
): Promise<{ ok: true; log: WaterLog } | { ok: false; error: 'ml' }> {
  if (!Number.isInteger(ml) || ml < 1 || ml > MAX_ML) return { ok: false, error: 'ml' };
  const log = await saveRow('water_logs', { id: newId(), ml, logged_at: at.toISOString() });
  return { ok: true, log };
}

export const removeWater = (id: string): Promise<void> => softDelete('water_logs', id);

export async function listWater(day: string = localDay()): Promise<WaterLog[]> {
  const [y, m, d] = day.split('-').map(Number);
  const start = new Date(y, m - 1, d).toISOString();
  const end = new Date(y, m - 1, d + 1).toISOString();
  const rows = await db.water_logs.where('logged_at').between(start, end, true, false).toArray();
  return rows.filter((r) => r.deleted_at === null).sort((a, b) => a.logged_at.localeCompare(b.logged_at));
}

export const sumMl = (logs: WaterLog[]): number => logs.reduce((n, l) => n + l.ml, 0);

export async function getWaterGoalMl(): Promise<number> {
  return (await getProfile())?.water_goal_ml ?? DEFAULT_WATER_GOAL_ML;
}

export async function setWaterGoalMl(ml: number): Promise<{ ok: true } | { ok: false; error: 'goal' }> {
  if (!Number.isInteger(ml) || ml < 500 || ml > 10000) return { ok: false, error: 'goal' };
  await saveProfile({ water_goal_ml: ml });
  return { ok: true };
}

