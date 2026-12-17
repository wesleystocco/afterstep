import { volumeContext, volumeKg } from '../coach/bodyweight';
import { db } from '../db/local';
import type { Routine, WorkoutSession } from '../db/types';

const LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export interface WeekDay {
  date: Date;
  label: string;
  isToday: boolean;
  routineName: string | null;
  done: boolean;
}

/** Semana atual (segunda a domingo, data local): ficha planejada de cada dia e se houve treino concluído. */
export function weekOverview(routines: Routine[], sessions: WorkoutSession[], now: Date = new Date()): WeekDay[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const finished = sessions.filter((s) => s.status === 'finished' && s.deleted_at === null).map((s) => new Date(s.started_at));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const planned = routines.find((r) => r.day_of_week === date.getDay() && r.deleted_at === null);
    return {
      date,
      label: LABELS[date.getDay()],
      isToday: sameDay(date, now),
      routineName: planned?.name ?? null,
      done: finished.some((d) => sameDay(d, date)),
    };
  });
}

export interface RecentSession {
  id: string;
  routineName: string;
  startedAt: string;
  minutes: number;
  sets: number;
  volume: number;
}

/** Últimos treinos concluídos, do mais novo ao mais antigo, com volume (kg × reps), séries e duração. */
export async function recentSessions(limit = 5): Promise<RecentSession[]> {
  const all = await db.workout_sessions.toArray();
  const done = all
    .filter((s) => s.status === 'finished' && s.deleted_at === null)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
    .slice(0, limit);
  const ctx = await volumeContext();
  return Promise.all(done.map(async (s) => {
    const logs = (await db.set_logs.where('session_id').equals(s.id).toArray()).filter((l) => l.deleted_at === null);
    const end = s.ended_at ? new Date(s.ended_at).getTime() : new Date(s.started_at).getTime();
    return {
      id: s.id,
      routineName: s.routine_name,
      startedAt: s.started_at,
      minutes: Math.max(0, Math.round((end - new Date(s.started_at).getTime()) / 60000)),
      sets: logs.length,
      volume: volumeKg(logs, ctx.slugOf, ctx.bodyKg),
    };
  }));
}
