import { db, resetLocalData, setMeta } from '../db/local';
import { createRoutine } from '../train/routines';
import {
  discardSession, exerciseHistory, finishSession, getActiveSession, isNewRecord, lastPerformance, logSet, nextSlot, recentPerformances, startSession,
} from './session';

const exercise = (id: string) => ({
  id, slug: id, name: id, muscle_group: 'T', equipment: null,
  updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 1,
});
const item = (exerciseId: string, sets = 2) => ({ exerciseId, sets, repsMin: 8, repsMax: 10, restSeconds: 90 });

let routineId: string;
beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await db.exercises.bulkPut([exercise('x1'), exercise('x2')]);
  routineId = await createRoutine({ name: 'Upper A', dayOfWeek: 2, items: [item('x1'), item('x2')] });
});

const log = (sessionId: string, exerciseId: string, setIndex: number, loadText: string, repsText: string, rir: number | null = null) =>
  logSet({ sessionId, exerciseId, setIndex, loadText, repsText, rir });

describe('startSession', () => {
  it('creates an active session named after the routine and reuses it', async () => {
    const id = await startSession(routineId);
    const s = (await getActiveSession())!;
    expect(s).toMatchObject({ id, status: 'active', routine_name: 'Upper A', routine_id: routineId, dirty: 1 });
    expect(await startSession(routineId)).toBe(id);
    expect(await db.workout_sessions.count()).toBe(1);
  });
});

describe('logSet validation', () => {
  it('accepts a comma decimal load', async () => {
    const id = await startSession(routineId);
    const res = await log(id, 'x1', 0, '62,5', '8', 2);
    expect(res).toMatchObject({ ok: true });
    expect((await db.set_logs.toArray())[0]).toMatchObject({ load_kg: 62.5, reps: 8, rir: 2, dirty: 1 });
  });
  it('rejects empty and negative loads', async () => {
    const id = await startSession(routineId);
    expect(await log(id, 'x1', 0, '', '8')).toEqual({ ok: false, error: 'load' });
    expect(await log(id, 'x1', 0, '-5', '8')).toEqual({ ok: false, error: 'load' });
    expect(await log(id, 'x1', 0, 'abc', '8')).toEqual({ ok: false, error: 'load' });
  });
  it('rejects zero, empty and fractional reps', async () => {
    const id = await startSession(routineId);
    expect(await log(id, 'x1', 0, '60', '0')).toEqual({ ok: false, error: 'reps' });
    expect(await log(id, 'x1', 0, '60', '')).toEqual({ ok: false, error: 'reps' });
    expect(await log(id, 'x1', 0, '60', '8,5')).toEqual({ ok: false, error: 'reps' });
    expect(await db.set_logs.count()).toBe(0);
  });
  it('accepts a zero load for body weight exercises', async () => {
    const id = await startSession(routineId);
    expect(await log(id, 'x1', 0, '0', '12')).toMatchObject({ ok: true });
  });
  it('logging the same set twice updates one row with the original id', async () => {
    const id = await startSession(routineId);
    const first = await log(id, 'x1', 0, '60', '8');
    const second = await log(id, 'x1', 0, '62,5', '9');
    expect(second.ok && first.ok && second.log.id === first.log.id).toBe(true);
    const rows = await db.set_logs.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ load_kg: 62.5, reps: 9 });
  });
});

describe('resuming', () => {
  it('keeps the active session and its sets after the page is reloaded', async () => {
    const id = await startSession(routineId);
    await log(id, 'x1', 0, '60', '8');
    await log(id, 'x1', 1, '60', '8');
    db.close();
    await db.open();
    const s = await getActiveSession();
    expect(s?.id).toBe(id);
    expect(await db.set_logs.where('session_id').equals(id).count()).toBe(2);
  });
});

describe('finish and discard', () => {
  it('finishSession stores status, end time and rating, and is repeatable', async () => {
    const id = await startSession(routineId);
    await finishSession(id, null);
    const ended = (await db.workout_sessions.get(id))!.ended_at;
    expect(ended).not.toBeNull();
    await finishSession(id, 4);
    const s = (await db.workout_sessions.get(id))!;
    expect(s).toMatchObject({ status: 'finished', rating: 4, ended_at: ended });
    expect(await getActiveSession()).toBeUndefined();
  });
  it('discardSession marks the session and soft-deletes its sets', async () => {
    const id = await startSession(routineId);
    await log(id, 'x1', 0, '60', '8');
    await discardSession(id);
    expect((await db.workout_sessions.get(id))!.status).toBe('discarded');
    expect((await db.set_logs.toArray())[0].deleted_at).not.toBeNull();
    expect(await getActiveSession()).toBeUndefined();
  });
});

describe('lastPerformance', () => {
  it('returns the sets of the most recent finished session in set order', async () => {
    const old = await startSession(routineId);
    await log(old, 'x1', 0, '50', '10');
    await finishSession(old, null);
    await db.workout_sessions.update(old, { started_at: '2026-01-01T10:00:00.000Z' });
    const recent = await startSession(routineId);
    await log(recent, 'x1', 1, '60', '9', 1);
    await log(recent, 'x1', 0, '60', '10', 2);
    await finishSession(recent, null);
    expect(await lastPerformance('x1')).toEqual([
      { load: 60, reps: 10, rir: 2 },
      { load: 60, reps: 9, rir: 1 },
    ]);
  });
  it('ignores active and discarded sessions and unknown exercises', async () => {
    const a = await startSession(routineId);
    await log(a, 'x1', 0, '60', '10');
    expect(await lastPerformance('x1')).toBeNull();
    await discardSession(a);
    expect(await lastPerformance('x1')).toBeNull();
    expect(await lastPerformance('zzz')).toBeNull();
  });
});

describe('recentPerformances', () => {
  it('returns the last finished sessions, newest first', async () => {
    const old = await startSession(routineId);
    await log(old, 'x1', 0, '50', '10');
    await finishSession(old, null);
    await db.workout_sessions.update(old, { started_at: '2026-01-01T10:00:00.000Z' });
    const mid = await startSession(routineId);
    await log(mid, 'x1', 0, '55', '9', 1);
    await finishSession(mid, null);
    await db.workout_sessions.update(mid, { started_at: '2026-01-02T10:00:00.000Z' });
    const recent = await startSession(routineId);
    await log(recent, 'x1', 0, '60', '6', 0);
    await finishSession(recent, null);
    expect(await recentPerformances('x1', 2)).toEqual([[{ load: 60, reps: 6, rir: 0 }], [{ load: 55, reps: 9, rir: 1 }]]);
    expect(await recentPerformances('zzz', 2)).toEqual([]);
  });
});

describe('nextSlot', () => {
  const plan = [{ sets: 2 }, { sets: 2 }];
  it('finds the first exercise/set not logged yet', () => {
    expect(nextSlot(plan, [])).toEqual({ exerciseIndex: 0, setIndex: 0 });
    expect(nextSlot(plan, [{ exerciseIndex: 0, setIndex: 0 }])).toEqual({ exerciseIndex: 0, setIndex: 1 });
    expect(nextSlot(plan, [{ exerciseIndex: 0, setIndex: 0 }, { exerciseIndex: 0, setIndex: 1 }]))
      .toEqual({ exerciseIndex: 1, setIndex: 0 });
  });
  it('returns null when every planned set is logged', () => {
    const all = [0, 1].flatMap((e) => [0, 1].map((s) => ({ exerciseIndex: e, setIndex: s })));
    expect(nextSlot(plan, all)).toBeNull();
  });
});

describe('isNewRecord', () => {
  async function history(load: string, reps: string) {
    const old = await startSession(routineId);
    await log(old, 'x1', 0, load, reps);
    await finishSession(old, null);
  }
  const saved = async (sessionId: string, setIndex: number, load: string, reps: string) => {
    const r = await log(sessionId, 'x1', setIndex, load, reps);
    if (!r.ok) throw new Error('not saved');
    return r.log;
  };

  it('is a record when the set beats every finished session', async () => {
    await history('60', '8');
    const now = await startSession(routineId);
    expect(await isNewRecord(await saved(now, 0, '62,5', '6'))).toBe(true);
  });

  it('counts more reps at the same load as a record', async () => {
    await history('60', '8');
    const now = await startSession(routineId);
    expect(await isNewRecord(await saved(now, 0, '60', '9'))).toBe(true);
    expect(await isNewRecord(await saved(now, 1, '60', '8'))).toBe(false);
  });

  it('is never a record the first time the exercise is done', async () => {
    const now = await startSession(routineId);
    expect(await isNewRecord(await saved(now, 0, '80', '10'))).toBe(false);
  });

  it('celebrates once per session: repeating the same best set is not a new record', async () => {
    await history('60', '8');
    const now = await startSession(routineId);
    expect(await isNewRecord(await saved(now, 0, '62,5', '8'))).toBe(true);
    expect(await isNewRecord(await saved(now, 1, '62,5', '8'))).toBe(false);
  });
});

describe('exerciseHistory', () => {
  it('lists finished sessions newest first with the best set and the set count', async () => {
    for (const [day, sets] of [['2026-01-01', [['50', '10'], ['55', '8']]], ['2026-01-05', [['57,5', '8'], ['57,5', '7']]]] as const) {
      const id = await startSession(routineId);
      for (const [k, [load, reps]] of sets.entries()) await log(id, 'x1', k, load, reps);
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
    }
    const open = await startSession(routineId);
    await log(open, 'x1', 0, '99', '9');
    expect(await exerciseHistory('x1', 5)).toEqual([
      { date: '2026-01-05T10:00:00.000Z', best: { load: 57.5, reps: 8 }, sets: 2 },
      { date: '2026-01-01T10:00:00.000Z', best: { load: 55, reps: 8 }, sets: 2 },
    ]);
    expect(await exerciseHistory('x1', 1)).toHaveLength(1);
    expect(await exerciseHistory('x2', 5)).toEqual([]);
  });
});
