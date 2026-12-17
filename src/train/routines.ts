import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { Exercise, Routine, RoutineExercise } from '../db/types';

export interface RoutineItemInput {
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
}
export interface RoutineInput {
  name: string;
  dayOfWeek: number | null;
  items: RoutineItemInput[];
}
export type RoutineItem = RoutineExercise & { exercise: Exercise };

export async function listRoutines(): Promise<Routine[]> {
  const rows = await db.routines.filter((r) => r.deleted_at === null).toArray();
  return rows.sort((a, b) => a.position - b.position);
}

export async function getRoutineWithExercises(id: string): Promise<{ routine: Routine; items: RoutineItem[] } | undefined> {
  const routine = await db.routines.get(id);
  if (!routine || routine.deleted_at !== null) return undefined;
  const rows = await db.routine_exercises.where('routine_id').equals(id).filter((r) => r.deleted_at === null).toArray();
  const items: RoutineItem[] = [];
  for (const row of rows.sort((a, b) => a.position - b.position)) {
    const exercise = await db.exercises.get(row.exercise_id);
    if (exercise) items.push({ ...row, exercise });
  }
  return { routine, items };
}

async function writeItems(routineId: string, items: RoutineItemInput[]): Promise<void> {
  let position = 0;
  for (const it of items) {
    await saveRow('routine_exercises', {
      id: newId(), routine_id: routineId, exercise_id: it.exerciseId, position: position++,
      sets: it.sets, reps_min: it.repsMin, reps_max: it.repsMax, rest_seconds: it.restSeconds,
    });
  }
}

export async function createRoutine(input: RoutineInput): Promise<string> {
  const id = newId();
  const last = (await listRoutines()).at(-1);
  await saveRow('routines', {
    id, name: input.name, day_of_week: input.dayOfWeek, origin: 'manual', position: last ? last.position + 1 : 0,
  });
  await writeItems(id, input.items);
  return id;
}

export async function updateRoutine(id: string, input: RoutineInput): Promise<void> {
  const current = await db.routines.get(id);
  if (!current) throw new Error('Ficha não encontrada');
  await saveRow('routines', {
    id, name: input.name, day_of_week: input.dayOfWeek, origin: current.origin, position: current.position,
  });
  const old = await db.routine_exercises.where('routine_id').equals(id).filter((r) => r.deleted_at === null).toArray();
  for (const row of old) await softDelete('routine_exercises', row.id);
  await writeItems(id, input.items);
}

export async function deleteRoutine(id: string): Promise<void> {
  const items = await db.routine_exercises.where('routine_id').equals(id).filter((r) => r.deleted_at === null).toArray();
  for (const row of items) await softDelete('routine_exercises', row.id);
  await softDelete('routines', id);
}

export const totalSets = (items: Array<{ sets: number }>): number => items.reduce((n, i) => n + i.sets, 0);

export function estimateMinutes(items: Array<{ sets: number; restSeconds: number }>): number {
  const seconds = items.reduce((n, i) => n + i.sets * (45 + i.restSeconds), 0);
  return Math.max(5, Math.round(seconds / 60 / 5) * 5);
}

/** Troca o exercício de um item da ficha e mantém séries, repetições, descanso e posição. */
export async function swapExercise(routineExerciseId: string, exerciseId: string): Promise<void> {
  const row = await db.routine_exercises.get(routineExerciseId);
  if (!row || row.deleted_at !== null) throw new Error('Exercício da ficha não encontrado');
  await saveRow('routine_exercises', {
    id: row.id, routine_id: row.routine_id, exercise_id: exerciseId, position: row.position,
    sets: row.sets, reps_min: row.reps_min, reps_max: row.reps_max, rest_seconds: row.rest_seconds,
  });
}
