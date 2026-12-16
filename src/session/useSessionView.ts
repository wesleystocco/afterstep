import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/local';
import type { SetLog, WorkoutSession } from '../db/types';
import { getRoutineWithExercises, type RoutineItem } from '../train/routines';

export interface SessionView {
  session: WorkoutSession;
  items: RoutineItem[];
  sets: SetLog[];
}

/** undefined while loading, null when the session does not exist. */
export function useSessionView(id: string): SessionView | null | undefined {
  return useLiveQuery(async () => {
    const session = await db.workout_sessions.get(id);
    if (!session) return null;
    const plan = session.routine_id ? await getRoutineWithExercises(session.routine_id) : undefined;
    const sets = await db.set_logs.where('session_id').equals(id).filter((s) => s.deleted_at === null).toArray();
    return { session, items: plan?.items ?? [], sets };
  }, [id]);
}
