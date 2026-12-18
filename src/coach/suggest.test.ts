import { db, resetLocalData, setMeta } from '../db/local';
import { finishSession, logSet, startSession } from '../session/session';
import { createRoutine, getRoutineWithExercises, type RoutineItem } from '../train/routines';
import { saveMeasurement } from '../body/body';
import { setOptional } from '../profile/profile';
import { suggestionFor } from './suggest';

const exercise = { id: 'x1', slug: 'x1', name: 'Supino', muscle_group: 'Peito', equipment: 'Barra', updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 1 };

let routineId: string;
let item: RoutineItem;
afterEach(() => { vi.useRealTimers(); });
beforeEach(async () => {
  // Hoje fixo, perto das datas dos treinos de teste (a volta depois de pausa depende dos dias).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-05T12:00:00.000Z'));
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
    expect(await suggestionFor(item, [])).toEqual({ perf: null, suggestion: null, offer: null });
  });
  it('suggests a first load from the latest body weight', async () => {
    await db.exercises.put({ ...exercise, slug: 'supino-reto' });
    item = (await getRoutineWithExercises(routineId))!.items[0];
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await setOptional('body', true);
    const { perf, suggestion } = await suggestionFor(item, []);
    expect(perf).toBeNull();
    expect(suggestion).toEqual({ load: 25, reps: 8, reason: 'start', bodyKg: 67 });
  });
  it('starts a woman lighter on the first time, by the same rule as the plan', async () => {
    await db.exercises.put({ ...exercise, slug: 'supino-reto' });
    item = (await getRoutineWithExercises(routineId))!.items[0];
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await setOptional('body', true);
    const { saveProfile } = await import('../profile/profile');
    await saveProfile({ sex: 'feminino' });
    const { suggestion } = await suggestionFor(item, []);
    expect(suggestion?.load).toBeLessThan(25);
  });
  it('leaves body weight out while the body data permission is off', async () => {
    await db.exercises.put({ ...exercise, slug: 'supino-reto' });
    item = (await getRoutineWithExercises(routineId))!.items[0];
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await setOptional('body', false);
    expect((await suggestionFor(item, [])).suggestion).toBeNull();
  });
  it('looks at the last two sessions to lower the load', async () => {
    await session('2026-01-01', [['60', '6', 0], ['60', '6', 0]]);
    await session('2026-01-03', [['60', '7', 0], ['60', '6', 0]]);
    const { perf, suggestion } = await suggestionFor(item, []);
    expect(perf).toEqual([{ load: 60, reps: 7, rir: 0 }, { load: 60, reps: 6, rir: 0 }]);
    expect(suggestion).toEqual({ load: 55, reps: 8, reason: 'reduce' });
  });
  it('comes back lighter after two weeks away from the exercise', async () => {
    await session('2026-01-01', [['60', '10', 2], ['60', '10', 2]]);
    vi.setSystemTime(new Date('2026-01-16T12:00:00.000Z'));
    expect((await suggestionFor(item, [])).suggestion).toMatchObject({ load: 55, reps: 8, reason: 'return', daysAway: 15 });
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

describe('suggestionFor: swap offer', () => {
  const ex = (slug: string, name: string, equipment: string) => ({ id: `id-${slug}`, slug, name, muscle_group: 'Costas', equipment, updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 2 });
  let pull: RoutineItem;
  beforeEach(async () => {
    await db.exercises.bulkPut([ex('barra-fixa', 'Barra fixa', 'Peso do corpo'), ex('puxada-frontal', 'Puxada frontal', 'Máquina')]);
    const rid = await createRoutine({ name: 'P', dayOfWeek: 2, items: [{ exerciseId: 'id-barra-fixa', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    pull = (await getRoutineWithExercises(rid))!.items[0];
    routineId = rid;
  });
  async function pullSession(day: string, reps: string, rir: number) {
    const id = await startSession(routineId);
    await logSet({ sessionId: id, exerciseId: 'id-barra-fixa', setIndex: 0, loadText: '0', repsText: reps, rir });
    await finishSession(id, null);
    await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
  }
  it('offers the easier version after two bad bodyweight sessions', async () => {
    await pullSession('2026-01-01', '4', 0);
    expect((await suggestionFor(pull, [])).offer).toBeNull();
    await pullSession('2026-01-03', '5', 0);
    const { offer } = await suggestionFor(pull, []);
    expect(offer).toMatchObject({ direction: 'easier', exercise: { name: 'Puxada frontal' } });
  });
  it('offers nothing harder when the library has no harder version', async () => {
    await pullSession('2026-01-01', '15', 3);
    const r = await suggestionFor(pull, []);
    expect(r.suggestion?.reason).toBe('harder');
    expect(r.offer).toBeNull();
  });
});
