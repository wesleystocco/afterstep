export type SyncTable = 'routines' | 'routine_exercises' | 'workout_sessions' | 'set_logs' | 'water_logs' | 'check_ins' | 'body_measurements';

/** Dependency order: parents before children. */
export const SYNC_TABLES: SyncTable[] = ['routines', 'routine_exercises', 'workout_sessions', 'set_logs', 'water_logs', 'check_ins', 'body_measurements'];

export type Goal = 'hipertrofia' | 'forca' | 'condicionamento' | 'saude';

export interface SyncRow {
  id: string;
  user_id: string;
  updated_at: string;
  deleted_at: string | null;
  server_seq: number | null;
  dirty: 0 | 1;
}

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
  updated_at: string;
  deleted_at: string | null;
  server_seq: number | null;
}

export interface Routine extends SyncRow {
  name: string;
  day_of_week: number | null;
  origin: 'regras' | 'manual';
  position: number;
}

export interface RoutineExercise extends SyncRow {
  routine_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
}

export interface WorkoutSession extends SyncRow {
  routine_id: string | null;
  routine_name: string;
  status: 'active' | 'finished' | 'discarded';
  started_at: string;
  ended_at: string | null;
  rating: number | null;
}

export interface SetLog extends SyncRow {
  session_id: string;
  exercise_id: string;
  set_index: number;
  load_kg: number;
  reps: number;
  rir: number | null;
  done_at: string;
}

export interface WaterLog extends SyncRow {
  ml: number;
  logged_at: string;
}

/** Respostas puláveis (null). Sono 1–4, energia 1–3, dor 0–2, humor 1–3. */
export interface CheckInAnswers {
  sleep: number | null;
  energy: number | null;
  soreness: number | null;
  mood: number | null;
}

export interface CheckIn extends SyncRow, CheckInAnswers {
  /** data local YYYY-MM-DD */
  day: string;
}

export interface BodyMeasurement extends SyncRow {
  measured_on: string;
  weight_kg: number;
  source: 'Manual' | 'BIA';
  body_fat_pct: number | null;
  waist_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
}

export interface TableRows {
  routines: Routine;
  routine_exercises: RoutineExercise;
  workout_sessions: WorkoutSession;
  set_logs: SetLog;
  water_logs: WaterLog;
  check_ins: CheckIn;
  body_measurements: BodyMeasurement;
}

export interface Consent {
  accepted_at: string;
  terms_version: string;
  /** health e stats chegaram depois: em consentimentos antigos faltam e valem como desligados. */
  optional: { body: boolean; nutrition: boolean; photos: boolean; learning: boolean; health?: boolean; stats?: boolean };
}

export interface Profile {
  id: string;
  display_name: string | null;
  goal: Goal | null;
  days_per_week: number;
  water_goal_ml: number;
  consent: Consent | null;
  dirty: 0 | 1;
  updated_at: string;
}
