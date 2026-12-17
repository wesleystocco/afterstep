import { latestMeasurement } from '../body/body';
import { db } from '../db/local';
import { bodyEnabled, getProfile } from '../profile/profile';

/**
 * Quanto do peso do corpo cada exercício sem carga levanta, para o volume não zerar quem treina em casa.
 * Valores aproximados da literatura (flexão ~64%), provisórios até revisão de um profissional.
 * Prancha e abdominal ficam de fora: repetição ali não mede peso levantado.
 */
export const BODYWEIGHT_SHARE: Readonly<Record<string, number>> = { flexao: 0.64, 'barra-fixa': 1, 'mergulho-banco': 0.5 };

export interface VolumeSet { exercise_id: string; load_kg: number; reps: number }

/** Volume (kg × repetições), somando a parte do peso do corpo nos exercícios sem carga. */
export function volumeKg(sets: VolumeSet[], slugOf: (exerciseId: string) => string | undefined, bodyKg: number | null): number {
  return sets.reduce((total, s) => {
    const share = bodyKg ? BODYWEIGHT_SHARE[slugOf(s.exercise_id) ?? ''] ?? 0 : 0;
    return total + (s.load_kg + share * (bodyKg ?? 0)) * s.reps;
  }, 0);
}

/** O que o volume precisa: o slug de cada exercício e o peso mais recente (só com a permissão de medidas). */
export async function volumeContext(): Promise<{ slugOf: (exerciseId: string) => string | undefined; bodyKg: number | null }> {
  const slugs = new Map((await db.exercises.toArray()).map((e) => [e.id, e.slug]));
  const bodyKg = bodyEnabled(await getProfile()) ? (await latestMeasurement())?.weight_kg ?? null : null;
  return { slugOf: (id) => slugs.get(id), bodyKg };
}
