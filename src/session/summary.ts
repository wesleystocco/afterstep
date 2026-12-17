import { volumeKg as liftedKg } from '../coach/bodyweight';
import type { SetLog } from '../db/types';

/** ctx: slug de cada exercício e peso do corpo, para a flexão e a barra fixa contarem no volume. */
export function computeSummary(
  sets: SetLog[], startedAt: string, endedAt: string,
  ctx?: { slugOf: (exerciseId: string) => string | undefined; bodyKg: number | null },
) {
  const volumeKg = liftedKg(sets, ctx?.slugOf ?? (() => undefined), ctx?.bodyKg ?? null);
  const durationMin = Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 60000);
  return { volumeKg, setsDone: sets.length, durationMin };
}

export interface PR { exerciseId: string; load: number; reps: number }

export const better = (a: { load_kg: number; reps: number }, b: { load_kg: number; reps: number }): boolean =>
  a.load_kg > b.load_kg || (a.load_kg === b.load_kg && a.reps > b.reps);

export function detectPRs(current: SetLog[], history: SetLog[]): PR[] {
  const prs: PR[] = [];
  for (const exerciseId of new Set(current.map((s) => s.exercise_id))) {
    const past = history.filter((s) => s.exercise_id === exerciseId);
    if (past.length === 0) continue;
    const bestNow = current.filter((s) => s.exercise_id === exerciseId).reduce((a, b) => (better(b, a) ? b : a));
    const bestBefore = past.reduce((a, b) => (better(b, a) ? b : a));
    if (better(bestNow, bestBefore)) prs.push({ exerciseId, load: bestNow.load_kg, reps: bestNow.reps });
  }
  return prs;
}
