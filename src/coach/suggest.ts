import { db } from '../db/local';
import type { Exercise } from '../db/types';
import { recentPerformances } from '../session/session';
import type { RoutineItem } from '../train/routines';
import { applyReadiness, suggestNext, type PerfSet, type Suggestion } from './rules';
import { needsEasier, variationOf, type Direction } from './variations';

type SuggestItem = Pick<RoutineItem, 'exercise_id' | 'sets' | 'reps_min' | 'reps_max'> & {
  exercise?: Pick<Exercise, 'equipment' | 'slug'>;
};

export interface SwapOffer { direction: Direction; exercise: Exercise }

async function bySlug(slug: string | null): Promise<Exercise | null> {
  if (!slug) return null;
  const e = await db.exercises.where('slug').equals(slug).first();
  return e && e.deleted_at === null ? e : null;
}

/**
 * Sugestão para um exercício da ficha: olha as últimas vezes, o equipamento e o check-in de hoje.
 * Também diz quando vale trocar por uma versão mais fácil ou mais difícil que exista na biblioteca.
 */
export async function suggestionFor(
  item: SuggestItem,
  flags: string[],
): Promise<{ perf: PerfSet[] | null; suggestion: Suggestion | null; offer: SwapOffer | null }> {
  const recent = await recentPerformances(item.exercise_id, 3);
  const [last = null, previous = null] = recent;
  const target = { sets: item.sets, repsMin: item.reps_min, repsMax: item.reps_max };
  const equipment = item.exercise?.equipment;
  const raw = suggestNext(last, target, { previous, equipment });
  const slug = item.exercise?.slug ?? null;
  let offer: SwapOffer | null = null;
  const direction: Direction | null = raw?.reason === 'harder' ? 'harder' : needsEasier(recent, target, equipment) ? 'easier' : null;
  if (slug && direction) {
    const exercise = await bySlug(variationOf(slug, direction));
    if (exercise) offer = { direction, exercise };
  }
  return { perf: last, suggestion: applyReadiness(raw, last, flags), offer };
}
