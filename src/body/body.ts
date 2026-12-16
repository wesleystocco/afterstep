import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { BodyMeasurement, BodySource } from '../db/types';
import { bodyEnabled, getProfile } from '../profile/profile';
import { localDay } from '../water/water';

export { bodyEnabled, setBodyConsent } from '../profile/profile';

export const SOURCE_LABEL: Record<BodySource, string> = { scale: 'Balança', bia: 'BIA', manual: 'Manual' };

const RANGES = {
  weight: [20, 400], bodyFat: [2, 75], waist: [30, 250], arm: [10, 100], thigh: [20, 150],
} as const;

/** "72,4" ou "72.4" → 72.4; vazio → null; inválido ou com mais de uma casa → NaN. */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d+(\.\d)?$/.test(t)) return Number.NaN;
  return Number(t);
}

export function stepWeight(kg: number, dir: 1 | -1): number {
  const next = Math.round(kg * 10 + dir) / 10;
  return Math.min(RANGES.weight[1], Math.max(RANGES.weight[0], next));
}

export interface MeasurementInput {
  weight: number;
  source: BodySource;
  bodyFat?: number | null;
  waist?: number | null;
  arm?: number | null;
  thigh?: number | null;
}

export type MeasurementField = keyof typeof RANGES;
type SaveResult = { ok: true; row: BodyMeasurement } | { ok: false; error: MeasurementField | 'consent' };

const inRange = (v: number | null | undefined, [lo, hi]: readonly [number, number]) =>
  v === null || v === undefined || (Number.isFinite(v) && v >= lo && v <= hi);

export async function saveMeasurement(input: MeasurementInput, at: Date = new Date(), id?: string): Promise<SaveResult> {
  if (!bodyEnabled(await getProfile())) return { ok: false, error: 'consent' };
  const bodyFat = input.source === 'bia' ? input.bodyFat ?? null : null;
  const values: Record<MeasurementField, number | null | undefined> = {
    weight: input.weight, bodyFat, waist: input.waist, arm: input.arm, thigh: input.thigh,
  };
  if (input.weight === null || input.weight === undefined) return { ok: false, error: 'weight' };
  for (const f of Object.keys(RANGES) as MeasurementField[]) {
    if (!inRange(values[f], RANGES[f])) return { ok: false, error: f };
  }
  const existing = id ? await db.body_measurements.get(id) : undefined;
  const row = await saveRow('body_measurements', {
    id: existing?.id ?? newId(),
    measured_on: existing?.measured_on ?? localDay(at),
    weight_kg: input.weight,
    source: input.source,
    body_fat_pct: bodyFat,
    waist_cm: input.waist ?? null,
    arm_cm: input.arm ?? null,
    thigh_cm: input.thigh ?? null,
  });
  return { ok: true, row };
}

export const removeMeasurement = (id: string): Promise<void> => softDelete('body_measurements', id);

/** Mais nova primeiro (por dia; no mesmo dia, a última editada). */
export async function listMeasurements(): Promise<BodyMeasurement[]> {
  const rows = (await db.body_measurements.toArray()).filter((r) => r.deleted_at === null);
  return rows.sort((a, b) => b.measured_on.localeCompare(a.measured_on) || b.updated_at.localeCompare(a.updated_at));
}

export async function latestMeasurement(): Promise<BodyMeasurement | undefined> {
  return (await listMeasurements())[0];
}

/** Diferença para a medida anterior (lista da mais nova para a mais antiga). */
export function weightChange(rows: Array<Pick<BodyMeasurement, 'weight_kg'>>): number | null {
  if (rows.length < 2) return null;
  return Math.round((rows[0].weight_kg - rows[1].weight_kg) * 10) / 10;
}

export function leanMass(weight: number, bodyFat: number | null): number | null {
  if (bodyFat === null) return null;
  return Math.round(weight * (1 - bodyFat / 100) * 10) / 10;
}
