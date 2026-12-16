import { db, getMeta, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import type { CheckIn, CheckInAnswers } from '../db/types';
import { getProfile, isEnabled } from '../profile/profile';
import { localDay } from '../water/water';

const RANGES: Record<keyof CheckInAnswers, [number, number]> = { sleep: [1, 4], energy: [1, 3], soreness: [0, 2], mood: [1, 3] };

/** Mesmo id em qualquer aparelho para a mesma pessoa e dia: dois aparelhos nunca criam duas linhas. */
export async function checkInId(userId: string, day: string): Promise<string> {
  const data = new TextEncoder().encode(`afterstep:checkin:${userId}:${day}`);
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', data)).slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x80; // versão 8 (formato próprio)
  b[8] = (b[8] & 0x3f) | 0x80; // variante RFC 4122
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function saveCheckIn(answers: CheckInAnswers, at: Date = new Date()): Promise<CheckIn> {
  if (!isEnabled(await getProfile(), 'health')) throw new Error('consent');
  for (const [key, [lo, hi]] of Object.entries(RANGES) as Array<[keyof CheckInAnswers, [number, number]]>) {
    const v = answers[key];
    if (v !== null && (!Number.isInteger(v) || v < lo || v > hi)) throw new Error(`Resposta inválida: ${key}`);
  }
  const userId = await getMeta<string>('user_id');
  if (!userId) throw new Error('Nenhum usuário conectado');
  const day = localDay(at);
  const { sleep, energy, soreness, mood } = answers;
  return saveRow('check_ins', { id: await checkInId(userId, day), day, sleep, energy, soreness, mood });
}

export async function getCheckIn(day: string = localDay()): Promise<CheckIn | undefined> {
  const rows = await db.check_ins.where('day').equals(day).toArray();
  return rows.find((r) => r.deleted_at === null);
}

/** O check-in de hoje só vale (Coach, HOME) com a permissão Dados de saúde ligada. */
export async function activeCheckIn(day: string = localDay()): Promise<CheckIn | undefined> {
  return isEnabled(await getProfile(), 'health') ? getCheckIn(day) : undefined;
}

/** "Pular hoje": fica só neste aparelho e não grava nenhum dado de saúde. */
export const skipToday = (at: Date = new Date()): Promise<void> => setMeta('checkin:skipped', localDay(at));
export async function isSkipped(day: string = localDay()): Promise<boolean> {
  return (await getMeta<string>('checkin:skipped')) === day;
}

export function readinessFlags(c: CheckInAnswers | undefined): string[] {
  if (!c) return [];
  const flags: string[] = [];
  if (c.sleep === 1) flags.push('sono ruim');
  if (c.energy === 1) flags.push('energia baixa');
  if (c.soreness === 2) flags.push('dor forte');
  return flags;
}
