import { beforeEach, describe, expect, it } from 'vitest';
import { resetLocalData, setMeta } from '../db/local';
import { listMeasurements, saveMeasurement } from './body';
import { askDailyWeight, saveTodayWeight, setAskDailyWeight, trendText, weightTrend } from './daily';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('peso do dia', () => {
  it('creates today\'s weight, then corrects it the same day without a second row', async () => {
    await saveTodayWeight(80.4, '2026-12-18');
    await saveTodayWeight(80.1, '2026-12-18');
    const rows = await listMeasurements();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ measured_on: '2026-12-18', weight_kg: 80.1, source: 'Manual' });
  });

  it('keeps the waist and arm already measured today', async () => {
    await saveMeasurement({ weightKg: 81, source: 'Manual', waistCm: 88, armCm: 35, measuredOn: '2026-12-18' });
    await saveTodayWeight(80.6, '2026-12-18');
    const [row] = await listMeasurements();
    expect(row).toMatchObject({ weight_kg: 80.6, waist_cm: 88, arm_cm: 35 });
  });

  it('asks every day until the person turns it off', async () => {
    expect(await askDailyWeight()).toBe(true);
    await setAskDailyWeight(false);
    expect(await askDailyWeight()).toBe(false);
  });
});

describe('weightTrend', () => {
  const rows = [
    { measured_on: '2026-12-18', weight_kg: 79.2 },
    { measured_on: '2026-12-10', weight_kg: 80.0 },
    { measured_on: '2026-11-25', weight_kg: 80.9 },
    { measured_on: '2026-08-01', weight_kg: 84.0 },
  ];
  it('keeps the period asked, oldest first, and the change from first to last', () => {
    const t = weightTrend(rows, 30, '2026-12-18');
    expect(t.points.map((p) => p.day)).toEqual(['2026-11-25', '2026-12-10', '2026-12-18']);
    expect(t.delta).toBe(-1.7);
    expect(weightTrend(rows, null, '2026-12-18').delta).toBe(-4.8);
  });
  it('has no change with a single weighing', () => {
    expect(weightTrend(rows, 7, '2026-12-18').delta).toBeNull();
  });
  it('says gain and loss in plain words, without judging', () => {
    expect(trendText(-1.7, 30)).toBe('1,7 kg a menos em 30 dias');
    expect(trendText(0.4, 7)).toBe('0,4 kg a mais em 7 dias');
    expect(trendText(0, 90)).toBe('Mesmo peso em 90 dias');
    expect(trendText(-4.8, null)).toBe('4,8 kg a menos desde a primeira medida');
    expect(trendText(null, 7)).toBeNull();
  });
});
