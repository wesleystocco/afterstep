import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { applyReadiness, explain, suggestNext, type Suggestion } from '../coach/rules';
import type { Routine } from '../db/types';
import { lastPerformance } from '../session/session';
import type { RoutineItem } from '../train/routines';

export function pickToday(routines: Routine[], weekday: number): Routine | undefined {
  return routines.find((r) => r.day_of_week === weekday);
}

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export interface CoachCard {
  exerciseId: string;
  exerciseName: string;
  suggestion: Suggestion;
  text: string;
}

export async function coachCard(items: RoutineItem[]): Promise<CoachCard | null> {
  const flags = readinessFlags(await activeCheckIn());
  for (const item of items) {
    const perf = await lastPerformance(item.exercise_id);
    const suggestion = applyReadiness(suggestNext(perf, { sets: item.sets, repsMin: item.reps_min, repsMax: item.reps_max }), perf, flags);
    if (perf && suggestion) {
      return { exerciseId: item.exercise_id, exerciseName: item.exercise.name, suggestion, text: explain(suggestion, perf) };
    }
  }
  return null;
}
