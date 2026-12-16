import { db, resetLocalData, setMeta } from '../db/local';
import {
  addWater, getWaterGoalMl, listWater, localDay, parseMl, removeWater, setWaterGoalMl, sumMl,
} from './water';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('parseMl', () => {
  it('accepts whole numbers from 1 to 3000, ignoring spaces', () => {
    expect(parseMl('250')).toBe(250);
    expect(parseMl(' 250 ')).toBe(250);
    expect(parseMl('1')).toBe(1);
    expect(parseMl('3000')).toBe(3000);
  });
  it('rejects empty, zero, negative, decimals, text and values above 3000', () => {
    for (const bad of ['', '0', '-5', '250,5', '250.5', 'abc', '3001', '2 50']) {
      expect(parseMl(bad), bad).toBeNull();
    }
  });
});

describe('localDay', () => {
  it('uses the device local date', () => {
    expect(localDay(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05');
    expect(localDay(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
  });
});

describe('addWater', () => {
  it('stores a pending row', async () => {
    const res = await addWater(250);
    expect(res.ok).toBe(true);
    const rows = await db.water_logs.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ml: 250, dirty: 1, deleted_at: null, user_id: 'u1' });
  });
  it('refuses 0 and values above 3000 without writing', async () => {
    expect(await addWater(0)).toEqual({ ok: false, error: 'ml' });
    expect(await addWater(3001)).toEqual({ ok: false, error: 'ml' });
    expect(await addWater(250.5)).toEqual({ ok: false, error: 'ml' });
    expect(await db.water_logs.count()).toBe(0);
  });
});

describe('listWater and the day boundary', () => {
  it('counts 23:59 on the earlier day and 00:00 on the next', async () => {
    await addWater(250, new Date(2026, 11, 15, 23, 59));
    await addWater(500, new Date(2026, 11, 16, 0, 0));
    expect((await listWater('2026-12-15')).map((l) => l.ml)).toEqual([250]);
    expect((await listWater('2026-12-16')).map((l) => l.ml)).toEqual([500]);
  });
  it('is ordered by time and defaults to today', async () => {
    const now = new Date();
    const early = new Date(now); early.setHours(8, 5, 0, 0);
    const late = new Date(now); late.setHours(13, 10, 0, 0);
    await addWater(500, late);
    await addWater(250, early);
    expect((await listWater()).map((l) => l.ml)).toEqual([250, 500]);
  });
  it('sums the day', async () => {
    await addWater(250, new Date(2026, 11, 15, 8, 0));
    await addWater(500, new Date(2026, 11, 15, 10, 0));
    expect(sumMl(await listWater('2026-12-15'))).toBe(750);
    expect(sumMl([])).toBe(0);
  });
});

describe('removeWater', () => {
  it('removes from the list and the sum and leaves a pending tombstone', async () => {
    const res = await addWater(250, new Date(2026, 11, 15, 8, 0));
    if (!res.ok) throw new Error('setup');
    await removeWater(res.log.id);
    expect(await listWater('2026-12-15')).toEqual([]);
    const row = (await db.water_logs.get(res.log.id))!;
    expect(row.deleted_at).not.toBeNull();
    expect(row.dirty).toBe(1);
  });
});

describe('water goal', () => {
  it('defaults to 2500 without a profile and returns the saved goal', async () => {
    expect(await getWaterGoalMl()).toBe(2500);
    expect(await setWaterGoalMl(3000)).toEqual({ ok: true });
    expect(await getWaterGoalMl()).toBe(3000);
  });
  it('refuses goals outside 500 to 10000 or not whole', async () => {
    expect(await setWaterGoalMl(100)).toEqual({ ok: false, error: 'goal' });
    expect(await setWaterGoalMl(10001)).toEqual({ ok: false, error: 'goal' });
    expect(await setWaterGoalMl(2500.5)).toEqual({ ok: false, error: 'goal' });
    expect(await getWaterGoalMl()).toBe(2500);
  });
});
