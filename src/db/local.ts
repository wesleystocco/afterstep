import Dexie, { type Table } from 'dexie';
import type { BodyMeasurement, CheckIn, Exercise, Food, MealEntry, Profile, Routine, RoutineExercise, SetLog, WaterLog, WorkoutSession } from './types';

export interface MetaRow {
  key: string;
  value: unknown;
}

class AfterstepDB extends Dexie {
  routines!: Table<Routine, string>;
  routine_exercises!: Table<RoutineExercise, string>;
  workout_sessions!: Table<WorkoutSession, string>;
  set_logs!: Table<SetLog, string>;
  water_logs!: Table<WaterLog, string>;
  check_ins!: Table<CheckIn, string>;
  body_measurements!: Table<BodyMeasurement, string>;
  meal_entries!: Table<MealEntry, string>;
  foods!: Table<Food, string>;
  exercises!: Table<Exercise, string>;
  profile!: Table<Profile, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super('afterstep');
    this.version(1).stores({
      routines: 'id, dirty, day_of_week, deleted_at',
      routine_exercises: 'id, routine_id, dirty',
      workout_sessions: 'id, status, started_at, dirty',
      set_logs: 'id, session_id, exercise_id, dirty',
      exercises: 'id, &slug',
      profile: 'id, dirty',
      meta: 'key',
    });
    this.version(2).stores({
      water_logs: 'id, logged_at, dirty',
    });
    this.version(3).stores({
      check_ins: 'id, day, dirty',
    });
    this.version(4).stores({
      body_measurements: 'id, measured_on, dirty',
    });
    this.version(5).stores({
      meal_entries: 'id, day, dirty',
      foods: 'id, &slug',
    });
  }
}

export const db = new AfterstepDB();

export const newId = (): string => crypto.randomUUID();
export const nowIso = (): string => new Date().toISOString();

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

export async function resetLocalData(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
}
