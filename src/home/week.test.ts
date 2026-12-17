import { db, resetLocalData, setMeta } from '../db/local';
import type { Routine, WorkoutSession } from '../db/types';
import { recentSessions, weekOverview, weekStreak } from './week';

const routine = (id: string, name: string, day: number | null): Routine => ({
  id, user_id: 'u1', name, day_of_week: day, origin: 'manual', updated_at: '', deleted_at: null, server_seq: null, dirty: 0,
} as Routine);
const session = (id: string, start: Date, minutes: number, status: WorkoutSession['status'] = 'finished'): WorkoutSession => ({
  id, user_id: 'u1', routine_id: 'r1', routine_name: 'Upper A', status, started_at: start.toISOString(),
  ended_at: new Date(start.getTime() + minutes * 60000).toISOString(), rating: null, updated_at: '', deleted_at: null, server_seq: null, dirty: 0,
} as WorkoutSession);

describe('weekOverview', () => {
  // Quarta, 16 de dezembro de 2026
  const now = new Date(2026, 11, 16, 10, 0);

  it('runs Monday to Sunday and marks today', () => {
    const week = weekOverview([], [], now);
    expect(week.map((d) => d.label)).toEqual(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']);
    expect(week.map((d) => d.date.getDate())).toEqual([14, 15, 16, 17, 18, 19, 20]);
    expect(week.filter((d) => d.isToday).map((d) => d.label)).toEqual(['Qua']);
  });

  it('shows the planned routine of each weekday and which days were trained', () => {
    const week = weekOverview(
      [routine('r1', 'Upper A', 1), routine('r2', 'Lower A', 3), routine('r3', 'Sem dia', null)],
      [session('s1', new Date(2026, 11, 14, 19, 0), 50), session('s2', new Date(2026, 11, 15, 7, 0), 40, 'discarded')],
      now,
    );
    expect(week[0]).toMatchObject({ routineName: 'Upper A', done: true });
    expect(week[1]).toMatchObject({ routineName: null, done: false });
    expect(week[2]).toMatchObject({ routineName: 'Lower A', done: false });
  });

  it('ignores sessions from other weeks', () => {
    const week = weekOverview([], [session('old', new Date(2026, 11, 7, 19, 0), 30)], now);
    expect(week.some((d) => d.done)).toBe(false);
  });
});

describe('recentSessions', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
  });

  it('lists finished sessions, newest first, with volume, sets and minutes', async () => {
    await db.workout_sessions.bulkPut([
      session('a', new Date(2026, 11, 10, 18, 0), 45),
      session('b', new Date(2026, 11, 12, 18, 0), 30),
      session('c', new Date(2026, 11, 13, 18, 0), 20, 'active'),
    ]);
    await db.set_logs.bulkPut([
      { id: 'l1', session_id: 'b', exercise_id: 'x', set_index: 0, load_kg: 60, reps: 10, rir: null, logged_at: '', updated_at: '', deleted_at: null, server_seq: null, dirty: 0, user_id: 'u1' },
      { id: 'l2', session_id: 'b', exercise_id: 'x', set_index: 1, load_kg: 60, reps: 8, rir: null, logged_at: '', updated_at: '', deleted_at: null, server_seq: null, dirty: 0, user_id: 'u1' },
      { id: 'l3', session_id: 'b', exercise_id: 'x', set_index: 2, load_kg: 100, reps: 5, rir: null, logged_at: '', updated_at: '', deleted_at: '2026-12-12T19:00:00.000Z', server_seq: null, dirty: 0, user_id: 'u1' },
    ] as never);
    const list = await recentSessions(5);
    expect(list.map((s) => s.id)).toEqual(['b', 'a']);
    expect(list[0]).toMatchObject({ volume: 1080, sets: 2, minutes: 30 });
    expect(list[1]).toMatchObject({ volume: 0, sets: 0, minutes: 45 });
  });

  it('counts body weight in push-ups when the body permission is on', async () => {
    const { saveProfile, defaultConsent, setOptional } = await import('../profile/profile');
    const { saveMeasurement } = await import('../body/body');
    await saveProfile({ consent: defaultConsent() });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 70, source: 'Manual' });
    await db.exercises.put({ id: 'fx', slug: 'flexao', name: 'Flexão', muscle_group: 'Peito', equipment: 'Peso do corpo', updated_at: '', deleted_at: null, server_seq: 1 });
    await db.workout_sessions.put(session('f', new Date(2026, 11, 14, 18, 0), 20));
    await db.set_logs.put({ id: 'lf', session_id: 'f', exercise_id: 'fx', set_index: 0, load_kg: 0, reps: 10, rir: null, logged_at: '', updated_at: '', deleted_at: null, server_seq: null, dirty: 0, user_id: 'u1' } as never);
    expect((await recentSessions(1))[0].volume).toBeCloseTo(448);
  });

  it('respects the limit', async () => {
    await db.workout_sessions.bulkPut([1, 2, 3].map((d) => session(`s${d}`, new Date(2026, 11, d, 18, 0), 30)));
    expect(await recentSessions(2)).toHaveLength(2);
  });
});

describe('weekStreak', () => {
  // Quarta, 16 de dezembro de 2026; a semana começa na segunda, 14.
  const now = new Date(2026, 11, 16, 10, 0);
  const on = (...days: Array<[number, number]>) => days.map(([m, d], i) => session(`s${i}`, new Date(2026, m, d, 18, 0), 40));

  it('counts the weeks in a row that hit the target, with the running week not breaking it', () => {
    const list = on([10, 30], [11, 2], [11, 7], [11, 9], [11, 11], [11, 14]);
    expect(weekStreak(list, 2, now)).toBe(2);
    expect(weekStreak([...list, ...on([11, 15]).map((s) => ({ ...s, id: 'extra' }))], 2, now)).toBe(3);
  });
  it('stops at a week below the target and counts each day once', () => {
    expect(weekStreak(on([10, 23], [10, 25], [11, 7], [11, 9]), 2, now)).toBe(1);
    expect(weekStreak(on([11, 7], [11, 7]), 2, now)).toBe(0);
    expect(weekStreak([], 3, now)).toBe(0);
  });
});
