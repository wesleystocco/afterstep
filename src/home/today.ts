import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { explain, type Suggestion } from '../coach/rules';
import { suggestionFor } from '../coach/suggest';
import type { Routine } from '../db/types';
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
  // Prefere um exercício com histórico; sem nenhum, mostra a primeira carga pelo peso do corpo.
  let first: CoachCard | null = null;
  for (const item of items) {
    const { perf, suggestion } = await suggestionFor(item, flags);
    if (!suggestion) continue;
    const card = { exerciseId: item.exercise_id, exerciseName: item.exercise.name, suggestion, text: explain(suggestion, perf ?? []) };
    if (perf) return card;
    first ??= card;
  }
  return first;
}
