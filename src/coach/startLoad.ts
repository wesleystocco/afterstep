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
  // Exercícios de 0014.
  'supino-declinado': 0.4, 'supino-reto-halteres': 0.12, 'supino-inclinado-barra': 0.35, 'supino-inclinado-maquina': 0.3, 'voador': 0.25,
  'crossover-baixo': 0.08, 'pullover': 0.12, 'puxada-supinada': 0.45, 'puxada-triangulo': 0.45, 'remada-cavalinho': 0.35,
  'remada-maquina': 0.4, 'pulldown-braco-reto': 0.2, 'remada-halteres-banco': 0.12, 'desenvolvimento-maquina': 0.25, 'desenvolvimento-barra': 0.25,
  'desenvolvimento-arnold': 0.08, 'elevacao-lateral-cabo': 0.04, 'elevacao-lateral-maquina': 0.15, 'crucifixo-inverso': 0.04, 'voador-inverso': 0.15,
  'remada-alta': 0.2, 'rosca-alternada': 0.08, 'rosca-scott': 0.15, 'rosca-concentrada': 0.07, 'rosca-cabo': 0.15,
  'rosca-inclinada': 0.06, 'rosca-inversa': 0.12, 'rosca-martelo-corda': 0.15, 'triceps-barra': 0.2, 'triceps-frances': 0.1,
  'triceps-coice': 0.05, 'triceps-unilateral-cabo': 0.08, 'triceps-maquina': 0.25, 'supino-fechado': 0.3, 'agachamento-smith': 0.4,
  'agachamento-goblet': 0.15, 'agachamento-sumo': 0.2, 'agachamento-hack': 0.6, 'agachamento-frontal': 0.35, 'afundo-caminhando': 0.06,
  'afundo-reverso': 0.07, 'subida-banco': 0.06, 'cadeira-adutora': 0.4, 'stiff-halteres': 0.15, 'stiff-unilateral': 0.12,
  'levantamento-terra': 0.6, 'terra-romeno': 0.45, 'cadeira-flexora': 0.3, 'flexora-em-pe': 0.12, 'bom-dia': 0.25,
  'elevacao-pelvica-maquina': 0.5, 'elevacao-pelvica-halter': 0.25, 'coice-cabo': 0.06, 'gluteo-maquina': 0.25, 'abducao-cabo': 0.05,
  'afundo-cruzado': 0.06, 'pull-through': 0.25, 'panturrilha-leg-press': 0.8, 'panturrilha-unilateral': 0.1, 'abdominal-polia': 0.3,
  'abdominal-maquina': 0.3, 'giro-russo': 0.06, 'pallof': 0.08,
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
