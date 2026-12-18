import type { PerfSet, Target } from './rules';
import { stepFor, struggled } from './rules';

export type Direction = 'easier' | 'harder';

/**
 * Versão mais fácil de cada exercício, em ordem de preferência: o app usa a primeira que a pessoa já tem
 * (quem ainda não recebeu os exercícios de 0014 cai na segunda).
 */
const EASIER: Record<string, string | string[]> = {
  'barra-fixa': ['barra-fixa-assistida', 'puxada-frontal'],
  'remada-curvada': 'remada-baixa',
  flexao: ['flexao-joelhos', 'supino-maquina'],
  'flexao-joelhos': 'flexao-inclinada',
  'ponte-unilateral': 'ponte-gluteo',
  'mergulho-paralelas': 'mergulho-banco',
  'agachamento-frontal': 'agachamento-goblet',
  'levantamento-terra': 'terra-romeno',
  'remada-invertida': 'remada-halteres-banco',
  'supino-reto': 'supino-maquina',
  'agachamento-livre': 'leg-press',
  'agachamento-bulgaro': 'afundo',
  stiff: 'mesa-flexora',
  'mergulho-banco': 'triceps-corda',
  'triceps-testa': 'triceps-corda',
};

/** Versão mais difícil: o caminho de volta, mais a saída do peso do corpo para a carga. */
const HARDER: Record<string, string | string[]> = {
  'barra-fixa-assistida': 'barra-fixa',
  'flexao-inclinada': 'flexao-joelhos',
  'flexao-joelhos': 'flexao',
  'ponte-gluteo': 'ponte-unilateral',
  'agachamento-sem-peso': 'agachamento-goblet',
  'mergulho-banco': ['mergulho-paralelas', 'triceps-testa'],
  'remada-invertida': 'barra-fixa',
  'puxada-frontal': 'barra-fixa',
  'remada-baixa': 'remada-curvada',
  'supino-maquina': 'supino-reto',
  flexao: 'supino-reto',
  'leg-press': 'agachamento-livre',
  afundo: 'agachamento-bulgaro',
  'mesa-flexora': 'stiff',
};

/** Todas as versões, em ordem de preferência. */
export function variationsOf(slug: string, direction: Direction): string[] {
  const v = (direction === 'easier' ? EASIER : HARDER)[slug];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
}

export function variationOf(slug: string, direction: Direction): string | null {
  return variationsOf(slug, direction)[0] ?? null;
}

/**
 * Hora de oferecer uma versão mais fácil: com carga, três vezes seguidas abaixo do mínimo sem sobra
 * (a carga já foi baixada uma vez e não resolveu); no peso do corpo, duas, porque lá não há carga para baixar.
 */
export function needsEasier(recent: PerfSet[][], target: Target, equipment: string | null | undefined): boolean {
  const n = stepFor(equipment) === 0 ? 2 : 3;
  return recent.length >= n && recent.slice(0, n).every((p) => struggled(p, target));
}
