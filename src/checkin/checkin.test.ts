import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { setOptional } from '../profile/profile';
import { applyReadiness, explain } from '../coach/rules';
import { checkInId, getCheckIn, isSkipped, readinessFlags, saveCheckIn, skipToday } from './checkin';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('checkInId', () => {
  it('is the same uuid for the same person and day, on any device', async () => {
    const a = await checkInId('u1', '2026-12-16');
    expect(a).toMatch(UUID);
    expect(await checkInId('u1', '2026-12-16')).toBe(a);
  });
  it('differs between days and between people', async () => {
    const a = await checkInId('u1', '2026-12-16');
    expect(await checkInId('u1', '2026-12-17')).not.toBe(a);
    expect(await checkInId('u2', '2026-12-16')).not.toBe(a);
  });
});

describe('saving the check-in', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await setOptional('health', true);
  });

  it('keeps one row per day and redoing it updates that row', async () => {
    await saveCheckIn({ sleep: 1, energy: null, soreness: null, mood: 2 }, new Date(2026, 11, 16, 8, 0));
    await saveCheckIn({ sleep: 3, energy: 2, soreness: 0, mood: 2 }, new Date(2026, 11, 16, 21, 0));
    const rows = await db.check_ins.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ day: '2026-12-16', sleep: 3, energy: 2, soreness: 0, mood: 2, dirty: 1 });
    expect(rows[0].id).toBe(await checkInId('u1', '2026-12-16'));
    expect(await getCheckIn('2026-12-16')).toMatchObject({ sleep: 3 });
    expect(await getCheckIn('2026-12-15')).toBeUndefined();
  });

  it('files the answer under the local day it was completed (after midnight → next day)', async () => {
    await saveCheckIn({ sleep: 2, energy: 2, soreness: 1, mood: 2 }, new Date(2026, 11, 17, 0, 5));
    expect((await db.check_ins.toArray())[0].day).toBe('2026-12-17');
  });

  it('rejects answers outside the scale', async () => {
    await expect(saveCheckIn({ sleep: 5, energy: null, soreness: null, mood: null })).rejects.toThrow();
    await expect(saveCheckIn({ sleep: null, energy: null, soreness: 3, mood: null })).rejects.toThrow();
    expect(await db.check_ins.count()).toBe(0);
  });

  it('skipping today stores no health data and lasts only today', async () => {
    await skipToday(new Date(2026, 11, 16, 9, 0));
    expect(await isSkipped('2026-12-16')).toBe(true);
    expect(await isSkipped('2026-12-17')).toBe(false);
    expect(await db.check_ins.count()).toBe(0);
    expect(await getMeta('checkin:skipped')).toBe('2026-12-16');
  });
});

describe('readiness for the Coach', () => {
  const none = { sleep: null, energy: null, soreness: null, mood: null };
  it('flags bad sleep, low energy or strong soreness, any of them', () => {
    expect(readinessFlags(undefined)).toEqual([]);
    expect(readinessFlags({ ...none, sleep: 2, energy: 2, soreness: 1, mood: 1 })).toEqual([]);
    expect(readinessFlags({ ...none, sleep: 1 })).toEqual(['sono ruim']);
    expect(readinessFlags({ ...none, sleep: 1, energy: 1, soreness: 2 })).toEqual(['sono ruim', 'energia baixa', 'dor forte']);
  });

  it("turns a progress suggestion into keeping today's load, never lower", () => {
    const last = [{ load: 60, reps: 12, rir: 2 }, { load: 60, reps: 12, rir: 2 }];
    const s = applyReadiness({ load: 62.5, reps: 8, reason: 'progress' }, last, ['energia baixa']);
    expect(s).toEqual({ load: 60, reps: 12, reason: 'readiness', flags: ['energia baixa'] });
    expect(explain(s!, last)).toBe('Check-in de hoje: energia baixa. Mantenha a carga de hoje (60 kg). Isto não é avaliação de saúde.');
  });

  it('leaves the suggestion alone without flags', () => {
    const s = { load: 62.5, reps: 8, reason: 'progress' as const };
    expect(applyReadiness(s, [{ load: 60, reps: 12, rir: 2 }], [])).toBe(s);
    expect(applyReadiness(null, [], ['sono ruim'])).toBeNull();
  });
});

describe('starting values in the session', () => {
  it('uses the accepted suggestion normally, but the check-in wins on a hard day', async () => {
    const { startValues } = await import('../coach/rules');
    const accepted = { load: 62.5, reps: 8 };
    expect(startValues(accepted, { load: 62.5, reps: 8, reason: 'progress' })).toEqual(accepted);
    expect(startValues(undefined, { load: 60, reps: 10, reason: 'keep' })).toEqual({ load: 60, reps: 10 });
    expect(startValues(accepted, { load: 60, reps: 10, reason: 'readiness', flags: ['sono ruim'] })).toEqual({ load: 60, reps: 10 });
    expect(startValues(undefined, null)).toBeUndefined();
  });
});

describe('applyReadiness with a reduce suggestion', () => {
  it('never raises a reduced load back up', () => {
    const s = { load: 55, reps: 8, reason: 'reduce' as const };
    expect(applyReadiness(s, [{ load: 60, reps: 6, rir: 0 }], ['sono ruim'])).toBe(s);
  });
});

describe('starting values: stale acceptance', () => {
  it('ignores an old acceptance when the suggestion has changed since', async () => {
    const { startValues } = await import('../coach/rules');
    const old = { load: 62.5, reps: 8 };
    expect(startValues(old, { load: 55, reps: 8, reason: 'reduce' })).toEqual({ load: 55, reps: 8 });
    expect(startValues(old, { load: 65, reps: 8, reason: 'progress' })).toEqual({ load: 65, reps: 8 });
  });
});
