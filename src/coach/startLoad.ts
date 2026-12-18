import type { BodyType, Fitness, Sex } from '../db/types';
import { stepFor } from './rules';

/**
 * Carga da primeira vez como fração do peso do corpo, para quem está começando no exercício.
 * Halteres: peso de cada halter. Valores provisórios e conservadores, ainda sem revisão de um profissional.
 */
export const START_RATIO: Readonly<Record<string, number>> = {
  'supino-reto': 0.4, 'supino-inclinado': 0.12, 'supino-maquina': 0.35, crucifixo: 0.07, crossover: 0.1,
  'remada-curvada': 0.35, 'puxada-frontal': 0.5, 'remada-baixa': 0.45, 'remada-unilateral': 0.15,
  desenvolvimento: 0.1, 'elevacao-lateral': 0.05, 'elevacao-frontal': 0.05, 'face-pull': 0.15,
  'rosca-direta': 0.2, 'rosca-martelo': 0.08, 'triceps-corda': 0.2, 'triceps-testa': 0.15,
  'agachamento-livre': 0.5, 'agachamento-bulgaro': 0.08, 'leg-press': 1, stiff: 0.4,
  'cadeira-extensora': 0.35, 'mesa-flexora': 0.3, 'cadeira-abdutora': 0.5, afundo: 0.08,
  'elevacao-pelvica': 0.5, 'panturrilha-em-pe': 0.6, 'panturrilha-sentado': 0.4,
};

/** O mesmo peso rende força diferente: mais gordura começa mais leve, físico atlético um pouco mais pesado. */
export const BODY_FACTOR: Readonly<Record<BodyType, number>> = { gordura: 0.85, normal: 1, definido: 1.1, atletico: 1.2 };

const UPPER_MUSCLES = new Set(['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps']);

/**
 * Ajuste da carga inicial pela pessoa. Mulheres têm, em média, bem menos força relativa nos membros superiores
 * que nos inferiores; idade e quem está começando partem mais leve. Conservador de propósito.
 */
export function loadFactor(p: { muscle: string; sex?: Sex | null; age?: number | null; fitness?: Fitness | null }): number {
  let f = 1;
  if (p.sex === 'feminino') f *= UPPER_MUSCLES.has(p.muscle) ? 0.6 : 0.85;
  if (p.age != null) {
    if (p.age < 18) f *= 0.7;
    else if (p.age >= 60) f *= 0.75;
    else if (p.age >= 50) f *= 0.9;
  }
  if (p.fitness === 'baixo') f *= 0.9;
  return f;
}

/** O exercício tem carga inicial pelo peso, se o peso for conhecido. */
export const couldStartFromWeight = (slug: string | undefined, equipment: string | null | undefined): boolean =>
  !!slug && !!START_RATIO[slug] && stepFor(equipment) > 0;

/** Primeira carga pelo peso do corpo, arredondada para baixo no passo do equipamento. Null quando não dá para calcular. */
export function startingLoad(
  slug: string, equipment: string | null | undefined, bodyKg: number | null | undefined, bodyType?: BodyType | null, factor = 1,
): number | null {
  const ratio = START_RATIO[slug];
  const step = stepFor(equipment);
  if (!ratio || step === 0 || !bodyKg || bodyKg <= 0) return null;
  const raw = bodyKg * ratio * BODY_FACTOR[bodyType ?? 'normal'] * factor;
  return Math.max(step, Math.floor(raw / step + 1e-9) * step);
}
