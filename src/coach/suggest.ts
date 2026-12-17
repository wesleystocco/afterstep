import { recentPerformances } from '../session/session';
import type { RoutineItem } from '../train/routines';
import { applyReadiness, suggestNext, type PerfSet, type Suggestion } from './rules';

type SuggestItem = Pick<RoutineItem, 'exercise_id' | 'sets' | 'reps_min' | 'reps_max'> & { exercise?: { equipment: string | null } };

/** Sugestão para um exercício da ficha: olha as duas últimas vezes, o equipamento e o check-in de hoje. */
export async function suggestionFor(
  item: SuggestItem,
  flags: string[],
): Promise<{ perf: PerfSet[] | null; suggestion: Suggestion | null }> {
  const [last = null, previous = null] = await recentPerformances(item.exercise_id, 2);
  const target = { sets: item.sets, repsMin: item.reps_min, repsMax: item.reps_max };
  const suggestion = suggestNext(last, target, { previous, equipment: item.exercise?.equipment });
  return { perf: last, suggestion: applyReadiness(suggestion, last, flags) };
}
