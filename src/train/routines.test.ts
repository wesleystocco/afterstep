import { db, resetLocalData, setMeta } from '../db/local';
import {
  createRoutine, deleteRoutine, estimateMinutes, getRoutineWithExercises, listRoutines, swapExercise, totalSets, updateRoutine,
} from './routines';

const exercise = (id: string, name: string) => ({
  id, slug: id, name, muscle_group: 'T', equipment: null,
  updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 1,
});
const item = (exerciseId: string, sets = 3) => ({ exerciseId, sets, repsMin: 8, repsMax: 10, restSeconds: 90 });

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await db.exercises.bulkPut([exercise('x1', 'Supino'), exercise('x2', 'Remada'), exercise('x3', 'Rosca')]);
});

describe('createRoutine', () => {
  it('creates a manual routine with dirty items in order', async () => {
    const id = await createRoutine({ name: 'Teste', dayOfWeek: 1, items: [item('x1'), item('x2')] });
    const { routine, items } = (await getRoutineWithExercises(id))!;
    expect(routine).toMatchObject({ name: 'Teste', day_of_week: 1, origin: 'manual', dirty: 1 });
    expect(items.map((i) => [i.exercise.name, i.position, i.dirty])).toEqual([['Supino', 0, 1], ['Remada', 1, 1]]);
  });
});

describe('updateRoutine', () => {
  it('replaces the items and soft-deletes the old ones', async () => {
    const id = await createRoutine({ name: 'Teste', dayOfWeek: null, items: [item('x1'), item('x2')] });
    await updateRoutine(id, { name: 'Novo nome', dayOfWeek: 4, items: [item('x3'), item('x1')] });
    const { routine, items } = (await getRoutineWithExercises(id))!;
    expect(routine.name).toBe('Novo nome');
    expect(routine.day_of_week).toBe(4);
    expect(items.map((i) => i.exercise.name)).toEqual(['Rosca', 'Supino']);
    const all = await db.routine_exercises.where('routine_id').equals(id).toArray();
    expect(all.filter((r) => r.deleted_at !== null)).toHaveLength(2);
  });
});

describe('deleteRoutine / listRoutines', () => {
  it('hides deleted routines and their items', async () => {
    const a = await createRoutine({ name: 'A', dayOfWeek: null, items: [item('x1')] });
    await createRoutine({ name: 'B', dayOfWeek: null, items: [item('x2')] });
    await deleteRoutine(a);
    expect((await listRoutines()).map((r) => r.name)).toEqual(['B']);
    expect(await getRoutineWithExercises(a)).toBeUndefined();
    expect((await db.routine_exercises.where('routine_id').equals(a).toArray()).every((r) => r.deleted_at)).toBe(true);
  });
  it('orders by position', async () => {
    await createRoutine({ name: 'Primeira', dayOfWeek: null, items: [] });
    await createRoutine({ name: 'Segunda', dayOfWeek: null, items: [] });
    expect((await listRoutines()).map((r) => r.name)).toEqual(['Primeira', 'Segunda']);
  });
});

describe('estimates', () => {
  const upperA = [
    { sets: 4, restSeconds: 90 }, { sets: 4, restSeconds: 90 }, { sets: 3, restSeconds: 90 },
    { sets: 4, restSeconds: 90 }, { sets: 3, restSeconds: 60 },
  ];
  it('sums sets', () => expect(totalSets(upperA)).toBe(18));
  it('estimates minutes as 45 s per set plus rest, rounded to 5', () => {
    expect(estimateMinutes(upperA)).toBe(40);
    expect(estimateMinutes([])).toBe(5);
  });
});

describe('swapExercise', () => {
  it('changes only the exercise of that item and keeps the targets', async () => {

    const id = await createRoutine({ name: 'S', dayOfWeek: null, items: [{ exerciseId: 'e1', sets: 3, repsMin: 6, repsMax: 8, restSeconds: 120 }] });
    const before = (await db.routine_exercises.where('routine_id').equals(id).toArray())[0];
    await swapExercise(before.id, 'e2');
    const after = await db.routine_exercises.get(before.id);
    expect(after).toMatchObject({ exercise_id: 'e2', sets: 3, reps_min: 6, reps_max: 8, rest_seconds: 120, position: before.position, dirty: 1 });
  });
});
