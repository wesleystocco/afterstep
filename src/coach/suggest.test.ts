import { db, resetLocalData, setMeta } from '../db/local';
import { finishSession, logSet, startSession } from '../session/session';
import { createRoutine, getRoutineWithExercises, type RoutineItem } from '../train/routines';
import { suggestionFor } from './suggest';

const exercise = { id: 'x1', slug: 'x1', name: 'Supino', muscle_group: 'Peito', equipment: 'Barra', updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 1 };

let routineId: string;
let item: RoutineItem;
beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await db.exercises.put(exercise);
  routineId = await createRoutine({ name: 'A', dayOfWeek: 1, items: [{ exerciseId: 'x1', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
  item = (await getRoutineWithExercises(routineId))!.items[0];
});

async function session(day: string, sets: Array<[string, string, number | null]>) {
  const id = await startSession(routineId);
  for (const [i, [load, reps, rir]] of sets.entries()) await logSet({ sessionId: id, exerciseId: 'x1', setIndex: i, loadText: load, repsText: reps, rir });
  await finishSession(id, null);
  await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
}

describe('suggestionFor', () => {
  it('has nothing to say before the first session', async () => {
    expect(await suggestionFor(item, [])).toEqual({ perf: null, suggestion: null });
  });
  it('looks at the last two sessions to lower the load', async () => {
    await session('2026-01-01', [['60', '6', 0], ['60', '6', 0]]);
    await session('2026-01-03', [['60', '7', 0], ['60', '6', 0]]);
    const { perf, suggestion } = await suggestionFor(item, []);
    expect(perf).toEqual([{ load: 60, reps: 7, rir: 0 }, { load: 60, reps: 6, rir: 0 }]);
    expect(suggestion).toEqual({ load: 55, reps: 8, reason: 'reduce' });
  });
  it('applies the check-in to the suggestion', async () => {
    await session('2026-01-01', [['60', '10', 2], ['60', '10', 2]]);
    expect((await suggestionFor(item, ['sono ruim'])).suggestion?.reason).toBe('readiness');
  });
});

describe('suggestionFor by equipment', () => {
  it('uses the exercise equipment for the step', async () => {
    await db.exercises.update('x1', { equipment: 'Halteres' });
    item = (await getRoutineWithExercises(routineId))!.items[0];
    await session('2026-01-01', [['20', '10', 2], ['20', '10', 2]]);
    expect((await suggestionFor(item, [])).suggestion).toEqual({ load: 21, reps: 8, reason: 'progress' });
  });
});
