import { getMeta, setMeta } from '../db/local';
import type { BodyMeasurement } from '../db/types';
import { localDay } from '../water/water';
import { dec, listMeasurements, saveMeasurement } from './body';

const ASK_KEY = 'ask_daily_weight';

/** O app pergunta o peso todo dia (só com Medidas corporais ligadas) até a pessoa desligar. */
export async function askDailyWeight(): Promise<boolean> {
  return (await getMeta<boolean>(ASK_KEY)) !== false;
}
export const setAskDailyWeight = (on: boolean): Promise<void> => setMeta(ASK_KEY, on);

/** Peso de hoje: corrige a medida do dia se já existir (sem perder cintura, braço…), senão cria uma. */
export async function saveTodayWeight(kg: number, today = localDay()): Promise<BodyMeasurement> {
  const same = (await listMeasurements()).find((r) => r.measured_on === today);
  if (!same) return saveMeasurement({ weightKg: kg, source: 'Manual', measuredOn: today });
  return saveMeasurement({
    id: same.id, weightKg: kg, source: same.source, measuredOn: today,
    bodyFatPct: same.body_fat_pct, waistCm: same.waist_cm, armCm: same.arm_cm, thighCm: same.thigh_cm,
  });
}

export interface WeightTrend {
  points: Array<{ day: string; kg: number }>;
  /** Do primeiro ao último ponto do período; null com menos de 2 pesagens. */
  delta: number | null;
}

const dayMs = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

/** Pesagens dos últimos `days` dias (null: todas), da mais antiga para a mais nova. */
export function weightTrend(rows: Array<Pick<BodyMeasurement, 'measured_on' | 'weight_kg'>>, days: number | null, today = localDay()): WeightTrend {
  const from = days === null ? -Infinity : dayMs(today) - (days - 1) * 86_400_000;
  const points = rows
    .filter((r) => dayMs(r.measured_on) >= from)
    .map((r) => ({ day: r.measured_on, kg: r.weight_kg }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const delta = points.length < 2 ? null : Math.round((points[points.length - 1].kg - points[0].kg) * 10) / 10;
  return { points, delta };
}

/** "1,7 kg a menos em 30 dias": só o fato, sem dizer se é bom ou ruim (cada um tem seu objetivo). */
export function trendText(delta: number | null, days: number | null): string | null {
  if (delta === null) return null;
  const when = days === null ? 'desde a primeira medida' : `em ${days} dias`;
  if (delta === 0) return `Mesmo peso ${when}`;
  return `${dec(Math.abs(delta))} kg a ${delta > 0 ? 'mais' : 'menos'} ${when}`;
}
