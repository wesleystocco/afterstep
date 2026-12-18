export type SyncTable = 'routines' | 'routine_exercises' | 'workout_sessions' | 'set_logs' | 'water_logs' | 'check_ins' | 'body_measurements' | 'meal_entries';

/** Dependency order: parents before children. */
export const SYNC_TABLES: SyncTable[] = ['routines', 'routine_exercises', 'workout_sessions', 'set_logs', 'water_logs', 'check_ins', 'body_measurements', 'meal_entries'];

export type Goal = 'hipertrofia' | 'forca' | 'condicionamento' | 'saude' | 'emagrecimento';
/** Atividades aeróbicas que a pessoa gosta (base do treinador: aderência vem antes da teoria). */
export type Activity = 'caminhada' | 'corrida' | 'bicicleta' | 'natacao' | 'eliptico' | 'danca_luta' | 'esporte';
/** Preferências do treino: objetivo secundário, atividades de que gosta e se prefere evitar impacto. Não é dado de saúde. */
export interface Preferences {
  secondary_goal?: Goal | null;
  likes?: Activity[];
  avoid_impact?: boolean;
  focus?: TrainFocus;
}
/** Como a pessoa descreve o próprio físico no corpo rápido. */
export type BodyType = 'gordura' | 'normal' | 'definido' | 'atletico';
export type TrainPlace = 'academia' | 'casa';
export type Sex = 'feminino' | 'masculino';
/** Condicionamento físico pelas três perguntas de "Sobre você" (só o nível é guardado). */
export type Fitness = 'baixo' | 'medio' | 'alto';
/** Onde o treino põe mais volume. Começa pelo sexo e a pessoa troca quando quiser. */
export type TrainFocus = 'inferiores' | 'superiores' | 'equilibrado';
export type Alcohol = 'nao' | 'as_vezes' | 'frequente';
/** Hábitos (dado de saúde): só com a permissão Dados de saúde. null em cada campo = prefiro não dizer. */
export interface Habits {
  smoker?: boolean | null;
  alcohol?: Alcohol | null;
}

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
  origin: 'regras' | 'manual' | 'professor';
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

export type Meal = 'cafe' | 'almoco' | 'lanche' | 'jantar';

/** Alimento da base global (TACO), valores por 100 g. */
export interface Food {
  id: string;
  slug: string;
  name: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: string;
  updated_at: string;
  deleted_at: string | null;
  server_seq: number | null;
}

/** Cópia dos valores da porção comida: mudar a base nunca altera o histórico. */
export interface MealEntry extends SyncRow {
  day: string;
  meal: Meal;
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  food_id: string | null;
  /** Só existe para líquidos: a porção está em ml. Ausente quer dizer gramas. */
  unit?: 'g' | 'ml';
}

export interface TableRows {
  routines: Routine;
  routine_exercises: RoutineExercise;
  workout_sessions: WorkoutSession;
  set_logs: SetLog;
  water_logs: WaterLog;
  check_ins: CheckIn;
  body_measurements: BodyMeasurement;
  meal_entries: MealEntry;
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
  /** Metas de nutrição digitadas pela pessoa; null enquanto não preenchidas. */
  kcal_goal?: number | null;
  protein_goal_g?: number | null;
  carbs_goal_g?: number | null;
  fat_goal_g?: number | null;
  /** Corpo rápido (permissão Medidas). */
  height_cm?: number | null;
  body_type?: BodyType | null;
  /** Respostas de Montar meu treino. */
  session_minutes?: number | null;
  train_place?: TrainPlace | null;
  /** Objetivo secundário e preferências (cadastro e Perfil). */
  preferences?: Preferences | null;
  /** Sobre você: perguntado a todos, também a quem tinha conta antes. */
  sex?: Sex | null;
  birth_year?: number | null;
  fitness?: Fitness | null;
  habits?: Habits | null;
  consent: Consent | null;
  dirty: 0 | 1;
  updated_at: string;
}
