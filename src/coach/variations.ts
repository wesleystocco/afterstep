import type { PerfSet, Target } from './rules';
import { stepFor, struggled } from './rules';

export type Direction = 'easier' | 'harder';

/** Versão mais fácil de cada exercício, só com exercícios que existem na biblioteca. */
const EASIER: Record<string, string> = {
  'barra-fixa': 'puxada-frontal',
  'remada-curvada': 'remada-baixa',
  flexao: 'supino-maquina',
  'supino-reto': 'supino-maquina',
  'agachamento-livre': 'leg-press',
  'agachamento-bulgaro': 'afundo',
  stiff: 'mesa-flexora',
  'mergulho-banco': 'triceps-corda',
  'triceps-testa': 'triceps-corda',
};

/** Versão mais difícil: o caminho de volta, mais a saída do peso do corpo para a carga. */
const HARDER: Record<string, string> = {
  'puxada-frontal': 'barra-fixa',
  'remada-baixa': 'remada-curvada',
  'supino-maquina': 'supino-reto',
  flexao: 'supino-reto',
  'leg-press': 'agachamento-livre',
  afundo: 'agachamento-bulgaro',
  'mesa-flexora': 'stiff',
  'mergulho-banco': 'triceps-testa',
};

export function variationOf(slug: string, direction: Direction): string | null {
  return (direction === 'easier' ? EASIER : HARDER)[slug] ?? null;
}

/**
 * Hora de oferecer uma versão mais fácil: com carga, três vezes seguidas abaixo do mínimo sem sobra
 * (a carga já foi baixada uma vez e não resolveu); no peso do corpo, duas, porque lá não há carga para baixar.
 */
export function needsEasier(recent: PerfSet[][], target: Target, equipment: string | null | undefined): boolean {
  const n = stepFor(equipment) === 0 ? 2 : 3;
  return recent.length >= n && recent.slice(0, n).every((p) => struggled(p, target));
}
