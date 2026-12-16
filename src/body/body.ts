import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { BodyMeasurement } from '../db/types';
import { localDay } from '../water/water';

export function parseDecimal(text: string, min: number, max: number): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^(\d+([.]\d+)?)$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

export async function listMeasurements(): Promise<BodyMeasurement[]> {
  return (await db.body_measurements.toArray())
    .filter((row) => row.deleted_at === null)
    .sort((a, b) => b.measured_on.localeCompare(a.measured_on));
}

export async function latestMeasurement(): Promise<BodyMeasurement | undefined> {
  return (await listMeasurements())[0];
}

export async function saveMeasurement(input: {
  weightKg: number;
  source: 'Manual' | 'BIA';
  bodyFatPct?: number | null;
  waistCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  measuredOn?: string;
  id?: string;
}): Promise<BodyMeasurement> {
  if (!Number.isFinite(input.weightKg) || input.weightKg < 20 || input.weightKg > 500) {
    throw new Error('Peso inválido');
  }
  if (!['Manual', 'BIA'].includes(input.source)) throw new Error('Origem inválida');
  if (input.source !== 'BIA' && input.bodyFatPct != null) throw new Error('Gordura corporal exige origem BIA');
  const optionalValues = [input.bodyFatPct, input.waistCm, input.armCm, input.thighCm];
  if (optionalValues.some((value, i) => value != null && (!Number.isFinite(value) || value < 0 || value > (i === 0 ? 70 : 300)))) {
    throw new Error('Medida opcional inválida');
  }
  const measuredOn = input.measuredOn ?? localDay();
  const [year, month, day] = measuredOn.split('-').map(Number);
  const calendarDate = new Date(year, month - 1, day);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(measuredOn)
    || calendarDate.getFullYear() !== year
    || calendarDate.getMonth() !== month - 1
    || calendarDate.getDate() !== day
  ) {
    throw new Error('Data inválida');
  }
  return saveRow('body_measurements', {
    id: input.id ?? newId(),
    measured_on: measuredOn,
    weight_kg: Math.round(input.weightKg * 10) / 10,
    source: input.source,
    body_fat_pct: input.bodyFatPct ?? null,
    waist_cm: input.waistCm ?? null,
    arm_cm: input.armCm ?? null,
    thigh_cm: input.thighCm ?? null,
  });
}

export const removeMeasurement = (id: string): Promise<void> => softDelete('body_measurements', id);

export const SOURCES = ['BIA', 'Manual'] as const;

export function stepWeight(kg: number, dir: 1 | -1): number {
  return Math.min(500, Math.max(20, Math.round(kg * 10 + dir) / 10));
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

const DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
/** "2026-12-05" → "5 dez" */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return DATE.format(new Date(y, m - 1, d)).replace(' de ', ' ').replace('.', '');
}
export const dec = (n: number) => String(n).replace('.', ',');
