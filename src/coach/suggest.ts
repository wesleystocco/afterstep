import { latestMeasurement } from '../body/body';
import { db } from '../db/local';
import { ageFrom, bodyEnabled, getProfile } from '../profile/profile';
import type { Exercise } from '../db/types';
import { exerciseHistory, recentPerformances } from '../session/session';
import type { RoutineItem } from '../train/routines';
import { applyReadiness, suggestNext, type PerfSet, type Suggestion } from './rules';
import { loadFactor, startingLoad } from './startLoad';
import { needsEasier, variationsOf, type Direction } from './variations';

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
 * Sem histórico no exercício: primeira carga pelo último peso registrado e pelo físico do corpo rápido.
 * Só com a permissão de medidas ligada; sem ela o peso não entra em nada.
 */
async function firstLoad(slug: string | null, equipment: string | null | undefined, reps: number): Promise<Suggestion | null> {
  if (!slug) return null;
  const profile = await getProfile();
  if (!bodyEnabled(profile)) return null;
  const body = await latestMeasurement();
  if (!body) return null;
  const muscle = (await bySlug(slug))?.muscle_group ?? '';
  const factor = loadFactor({ muscle, sex: profile?.sex, age: ageFrom(profile?.birth_year), fitness: profile?.fitness });
  const load = startingLoad(slug, equipment, body.weight_kg, profile?.body_type, factor);
  return load === null ? null : { load, reps, reason: 'start', bodyKg: body.weight_kg };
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
  const slug = item.exercise?.slug ?? null;
  const lastDate = last ? (await exerciseHistory(item.exercise_id, 1))[0]?.date : undefined;
  const daysSince = lastDate ? Math.floor((Date.now() - new Date(lastDate).getTime()) / 86_400_000) : undefined;
  const raw = suggestNext(last, target, { previous, equipment, daysSince }) ?? (await firstLoad(slug, equipment, target.repsMin));
  let offer: SwapOffer | null = null;
  const direction: Direction | null = raw?.reason === 'harder' ? 'harder' : needsEasier(recent, target, equipment) ? 'easier' : null;
  if (slug && direction) {
    let exercise: Exercise | null = null;
    for (const v of variationsOf(slug, direction)) { exercise = await bySlug(v); if (exercise) break; }
    if (exercise) offer = { direction, exercise };
  }
  return { perf: last, suggestion: applyReadiness(raw, last, flags), offer };
}
