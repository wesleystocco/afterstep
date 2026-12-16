import { beforeEach, describe, expect, it } from 'vitest';
import { db, resetLocalData, setMeta } from '../db/local';
import { latestMeasurement, listMeasurements, parseDecimal, removeMeasurement, saveMeasurement, leanMass, stepWeight, weightChange } from './body';

describe('body measurements', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
  });

  it('accepts comma or dot and validates the range', () => {
    expect(parseDecimal('72,4', 20, 500)).toBe(72.4);
    expect(parseDecimal('72.4', 20, 500)).toBe(72.4);
    expect(parseDecimal('x', 20, 500)).toBeNull();
    expect(parseDecimal('501', 20, 500)).toBeNull();
  });

  it('saves locally first and lists the newest measurement', async () => {
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-15' });
    await saveMeasurement({ weightKg: 71.8, source: 'BIA', bodyFatPct: 18.2, measuredOn: '2026-12-16' });
    const latest = await latestMeasurement();
    expect(latest).toMatchObject({ weight_kg: 71.8, source: 'BIA', body_fat_pct: 18.2, dirty: 1 });
    expect(await listMeasurements()).toHaveLength(2);
  });

  it('soft deletes a measurement', async () => {
    const saved = await saveMeasurement({ weightKg: 72, source: 'Manual' });
    await removeMeasurement(saved.id);
    expect(await listMeasurements()).toHaveLength(0);
    expect((await db.body_measurements.get(saved.id))?.deleted_at).not.toBeNull();
  });

  it('validates measurement source, BIA fat percentage, and optional measurements', async () => {
    await expect(saveMeasurement({ weightKg: 72, source: 'Manual', bodyFatPct: 20 })).rejects.toThrow();
    await expect(saveMeasurement({ weightKg: 72, source: 'BIA', bodyFatPct: 71 })).rejects.toThrow();
    await expect(saveMeasurement({ weightKg: 72, source: 'Manual', waistCm: -1 })).rejects.toThrow();
    expect(await db.body_measurements.count()).toBe(0);
  });

  it('updates an existing record without creating a duplicate', async () => {
    const created = await saveMeasurement({ weightKg: 72, source: 'Manual', measuredOn: '2026-12-15' });
    const updated = await saveMeasurement({ id: created.id, weightKg: 71.5, source: 'BIA', bodyFatPct: 19, measuredOn: '2026-12-15' });
    expect(updated.id).toBe(created.id);
    expect((await listMeasurements())).toHaveLength(1);
    expect((await latestMeasurement())?.weight_kg).toBe(71.5);
  });
});

describe('helpers for the Corpo screen', () => {
  it('stepWeight moves 0,1 kg without floating point noise and stays in 20–500', () => {
    expect(stepWeight(72.4, 1)).toBe(72.5);
    expect(stepWeight(0.3 + 0.6 + 70, 1)).toBe(71);
    expect(stepWeight(20, -1)).toBe(20);
    expect(stepWeight(500, 1)).toBe(500);
  });
  it('weightChange compares with the previous measurement', () => {
    expect(weightChange([{ weight_kg: 72.4 }, { weight_kg: 71.6 }])).toBe(0.8);
    expect(weightChange([{ weight_kg: 71 }])).toBeNull();
  });
  it('leanMass is weight minus fat mass, one decimal', () => {
    expect(leanMass(72.4, 19.2)).toBe(58.5);
    expect(leanMass(72.4, null)).toBeNull();
  });
});
