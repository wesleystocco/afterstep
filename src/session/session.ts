import type { PerfSet } from '../coach/rules';
import { db, newId, nowIso } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { SetLog, WorkoutSession } from '../db/types';
import { parseLoad } from '../lib/format';
import { better } from './summary';

type SessionFields = Omit<WorkoutSession, 'user_id' | 'updated_at' | 'dirty' | 'server_seq' | 'deleted_at'>;

function fields(s: WorkoutSession): SessionFields {
  const { user_id: _u, updated_at: _a, dirty: _d, server_seq: _s, deleted_at: _x, ...rest } = s;
  return rest;
}

export async function getActiveSession(): Promise<WorkoutSession | undefined> {
  const active = await db.workout_sessions.where('status').equals('active').filter((s) => s.deleted_at === null).toArray();
  return active.sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
}

export async function startSession(routineId: string): Promise<string> {
  const existing = await getActiveSession();
  if (existing) return existing.id;
  const routine = await db.routines.get(routineId);
  if (!routine) throw new Error('Ficha não encontrada');
  const id = newId();
  await saveRow('workout_sessions', {
    id, routine_id: routineId, routine_name: routine.name, status: 'active',
    started_at: nowIso(), ended_at: null, rating: null,
  });
  return id;
}

export interface LogSetInput {
  sessionId: string;
  exerciseId: string;
  setIndex: number;
  loadText: string;
  repsText: string;
  rir: number | null;
}

export async function logSet(
  input: LogSetInput,
): Promise<{ ok: true; log: SetLog } | { ok: false; error: 'load' | 'reps' }> {
  const load = parseLoad(input.loadText);
  if (load === null) return { ok: false, error: 'load' };
  const repsText = input.repsText.trim();
  const reps = /^\d+$/.test(repsText) ? Number(repsText) : 0;
  if (reps < 1) return { ok: false, error: 'reps' };
  const existing = await db.set_logs
    .where('session_id').equals(input.sessionId)
    .filter((s) => s.exercise_id === input.exerciseId && s.set_index === input.setIndex && s.deleted_at === null)
    .first();
  const log = await saveRow('set_logs', {
    id: existing?.id ?? newId(), session_id: input.sessionId, exercise_id: input.exerciseId,
    set_index: input.setIndex, load_kg: load, reps, rir: input.rir, done_at: nowIso(),
  });
  return { ok: true, log };
}

/**
 * A série acabou de bater o melhor que a pessoa já fez neste exercício (mais carga, ou mais repetições com a mesma carga)?
 * Compara com treinos encerrados e com as séries anteriores deste mesmo treino, para comemorar uma vez só.
 * Na primeira vez no exercício não há com o que comparar: não é recorde.
 */
export async function isNewRecord(log: SetLog): Promise<boolean> {
  const finished = new Set((await db.workout_sessions.where('status').equals('finished').toArray()).map((s) => s.id));
  const others = await db.set_logs.where('exercise_id').equals(log.exercise_id)
    .filter((s) => s.deleted_at === null && s.id !== log.id).toArray();
  const history = others.filter((s) => s.session_id !== log.session_id && finished.has(s.session_id));
  if (history.length === 0) return false;
  const earlier = others.filter((s) => s.session_id === log.session_id && s.done_at <= log.done_at);
  return [...history, ...earlier].every((s) => better(log, s));
}

export async function finishSession(id: string, rating: number | null): Promise<void> {
  const s = await db.workout_sessions.get(id);
  if (!s) throw new Error('Treino não encontrado');
  await saveRow('workout_sessions', {
    ...fields(s), status: 'finished', ended_at: s.ended_at ?? nowIso(), rating: rating ?? s.rating,
  });
}

export async function discardSession(id: string): Promise<void> {
  const s = await db.workout_sessions.get(id);
  if (!s) return;
  const sets = await db.set_logs.where('session_id').equals(id).filter((x) => x.deleted_at === null).toArray();
  for (const row of sets) await softDelete('set_logs', row.id);
  await saveRow('workout_sessions', { ...fields(s), status: 'discarded' });
}

/** Treinos encerrados com este exercício, do mais novo para o mais antigo, com as séries em ordem. */
async function finishedWith(exerciseId: string): Promise<Array<{ startedAt: string; sets: SetLog[] }>> {
  const sets = await db.set_logs.where('exercise_id').equals(exerciseId).filter((s) => s.deleted_at === null).toArray();
  const bySession = new Map<string, SetLog[]>();
  for (const s of sets) bySession.set(s.session_id, [...(bySession.get(s.session_id) ?? []), s]);
  const done: Array<{ startedAt: string; sets: SetLog[] }> = [];
  for (const [sessionId, rows] of bySession) {
    const session = await db.workout_sessions.get(sessionId);
    if (!session || session.status !== 'finished' || session.deleted_at !== null) continue;
    done.push({ startedAt: session.started_at, sets: rows.sort((a, b) => a.set_index - b.set_index) });
  }
  return done.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** As últimas sessões terminadas com este exercício, da mais recente para a mais antiga. */
export async function recentPerformances(exerciseId: string, count: number): Promise<PerfSet[][]> {
  return (await finishedWith(exerciseId)).slice(0, count)
    .map((d) => d.sets.map((s) => ({ load: s.load_kg, reps: s.reps, rir: s.rir })));
}

export interface HistoryEntry { date: string; best: { load: number; reps: number }; sets: number }

/** As últimas vezes do exercício (para a ficha): data, melhor série e quantas séries. */
export async function exerciseHistory(exerciseId: string, count: number): Promise<HistoryEntry[]> {
  return (await finishedWith(exerciseId)).slice(0, count).map((d) => {
    const top = d.sets.reduce((a, b) => (better(b, a) ? b : a));
    return { date: d.startedAt, best: { load: top.load_kg, reps: top.reps }, sets: d.sets.length };
  });
}

export async function lastPerformance(exerciseId: string): Promise<PerfSet[] | null> {
  return (await recentPerformances(exerciseId, 1))[0] ?? null;
}

export function nextSlot(
  plan: Array<{ sets: number }>,
  logged: Array<{ exerciseIndex: number; setIndex: number }>,
): { exerciseIndex: number; setIndex: number } | null {
  for (let e = 0; e < plan.length; e++) {
    for (let s = 0; s < plan[e].sets; s++) {
      if (!logged.some((l) => l.exerciseIndex === e && l.setIndex === s)) return { exerciseIndex: e, setIndex: s };
    }
  }
  return null;
}
