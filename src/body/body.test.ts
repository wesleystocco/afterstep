import { db, resetLocalData, setMeta } from '../db/local';
import { SYNC_TABLES } from '../db/types';
import { defaultConsent, getProfile, saveProfile } from '../profile/profile';
import {
  bodyEnabled, latestMeasurement, leanMass, listMeasurements, parseDecimal, removeMeasurement, saveMeasurement,
  setBodyConsent, stepWeight, weightChange,
} from './body';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('parseDecimal', () => {
  it('accepts comma or dot with one decimal and treats blank as empty', () => {
    expect(parseDecimal('72,4')).toBe(72.4);
    expect(parseDecimal(' 72.4 ')).toBe(72.4);
    expect(parseDecimal('80')).toBe(80);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('  ')).toBeNull();
    expect(parseDecimal('7,25')).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal('-3')).toBeNaN();
  });
});

describe('stepWeight', () => {
  it('moves 0,1 kg without floating point noise and stays in 20–400', () => {
    expect(stepWeight(72.4, 1)).toBe(72.5);
    expect(stepWeight(72.4, -1)).toBe(72.3);
    expect(stepWeight(0.3 + 0.6 + 70, 1)).toBe(71);
    expect(stepWeight(20, -1)).toBe(20);
    expect(stepWeight(400, 1)).toBe(400);
  });
});

describe('saving measurements', () => {
  it('needs the Medidas corporais permission', async () => {
    const res = await saveMeasurement({ weight: 72.4, source: 'manual' });
    expect(res).toEqual({ ok: false, error: 'consent' });
    expect(await db.body_measurements.count()).toBe(0);
  });

  it('saves weight, method and optional measures under the local day', async () => {
    await setBodyConsent(true);
    const res = await saveMeasurement(
      { weight: 72.4, source: 'bia', bodyFat: 19.2, waist: 82, arm: 35.5, thigh: null }, new Date(2026, 11, 15, 23, 30),
    );
    expect(res.ok).toBe(true);
    const [row] = await db.body_measurements.toArray();
    expect(row).toMatchObject({
      measured_on: '2026-12-15', weight_kg: 72.4, source: 'bia', body_fat_pct: 19.2, waist_cm: 82, arm_cm: 35.5, thigh_cm: null, dirty: 1,
    });
  });

  it('drops body fat when the method is not BIA', async () => {
    await setBodyConsent(true);
    await saveMeasurement({ weight: 72.4, source: 'scale', bodyFat: 19.2 });
    expect((await db.body_measurements.toArray())[0].body_fat_pct).toBeNull();
  });

  it('rejects values outside the ranges, naming the field', async () => {
    await setBodyConsent(true);
    expect(await saveMeasurement({ weight: 19.9, source: 'manual' })).toEqual({ ok: false, error: 'weight' });
    expect(await saveMeasurement({ weight: 72, source: 'bia', bodyFat: 80 })).toEqual({ ok: false, error: 'bodyFat' });
    expect(await saveMeasurement({ weight: 72, source: 'manual', waist: 20 })).toEqual({ ok: false, error: 'waist' });
    expect(await saveMeasurement({ weight: 72, source: 'manual', arm: 101 })).toEqual({ ok: false, error: 'arm' });
    expect(await saveMeasurement({ weight: 72, source: 'manual', thigh: Number.NaN })).toEqual({ ok: false, error: 'thigh' });
    expect(await db.body_measurements.count()).toBe(0);
  });

  it('edits an existing measurement keeping its day, and deletes softly', async () => {
    await setBodyConsent(true);
    const first = await saveMeasurement({ weight: 72.4, source: 'manual' }, new Date(2026, 11, 10, 8));
    if (!first.ok) throw new Error('save');
    await saveMeasurement({ weight: 71.9, source: 'manual', waist: 81 }, new Date(2026, 11, 16, 8), first.row.id);
    const rows = await db.body_measurements.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ measured_on: '2026-12-10', weight_kg: 71.9, waist_cm: 81 });
    await removeMeasurement(first.row.id);
    expect(await listMeasurements()).toEqual([]);
    expect((await db.body_measurements.get(first.row.id))!.deleted_at).not.toBeNull();
  });

  it('lists newest first and gives the latest', async () => {
    await setBodyConsent(true);
    await saveMeasurement({ weight: 73, source: 'manual' }, new Date(2026, 11, 1, 8));
    await saveMeasurement({ weight: 72.4, source: 'manual' }, new Date(2026, 11, 12, 8));
    await saveMeasurement({ weight: 72.8, source: 'manual' }, new Date(2026, 11, 5, 8));
    expect((await listMeasurements()).map((r) => r.weight_kg)).toEqual([72.4, 72.8, 73]);
    expect((await latestMeasurement())?.weight_kg).toBe(72.4);
  });
});

describe('helpers', () => {
  it('weightChange compares with the previous measurement', () => {
    expect(weightChange([{ weight_kg: 72.4 }, { weight_kg: 71.6 }])).toBe(0.8);
    expect(weightChange([{ weight_kg: 71 }, { weight_kg: 71.6 }])).toBe(-0.6);
    expect(weightChange([{ weight_kg: 71 }])).toBeNull();
  });
  it('leanMass is weight minus fat mass, one decimal', () => {
    expect(leanMass(72.4, 19.2)).toBe(58.5);
    expect(leanMass(72.4, null)).toBeNull();
  });
  it('the permission switch keeps the rest of the consent', async () => {
    const before = (await getProfile())!.consent!;
    await setBodyConsent(true);
    const after = (await getProfile())!.consent!;
    expect(bodyEnabled(await getProfile())).toBe(true);
    expect(after.accepted_at).toBe(before.accepted_at);
    expect(after.optional.nutrition).toBe(before.optional.nutrition);
  });
  it('body measurements sync after the other tables', () => {
    expect(SYNC_TABLES.at(-1)).toBe('body_measurements');
  });
});
