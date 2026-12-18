import type { Fitness, Sex, TrainFocus } from '../db/types';

/** Respostas de condicionamento: [há quanto tempo treina (0–3), escada (0–2), dias ativos por semana (0–2)]. */
export type FitnessAnswers = [number, number, number];

export const TRAINING_TIME = ['Não treino ou parei', 'Menos de 6 meses', '6 meses a 2 anos', 'Mais de 2 anos'];
export const STAIRS = ['Fico muito ofegante', 'Canso um pouco', 'Subo tranquilo'];
export const ACTIVE_DAYS = ['0 ou 1 dia', '2 ou 3 dias', '4 dias ou mais'];

/**
 * Nível pelo que a pessoa faz hoje, não pela idade: alguém de 20 anos parado
 * pode estar abaixo de um adulto de 35 que treina. Soma de 0 a 7.
 */
export function fitnessLevel([time, stairs, days]: FitnessAnswers): Fitness {
  const total = time + stairs + days;
  if (total <= 2) return 'baixo';
  if (total <= 4) return 'medio';
  return 'alto';
}

export const FITNESS_LABEL: Record<Fitness, string> = { baixo: 'Começando', medio: 'Intermediário', alto: 'Bom' };

export function defaultFocus(sex: Sex | null | undefined): TrainFocus {
  if (sex === 'feminino') return 'inferiores';
  if (sex === 'masculino') return 'superiores';
  return 'equilibrado';
}

export const FOCUS_OPTIONS: Array<{ value: TrainFocus; title: string; text: string }> = [
  { value: 'inferiores', title: 'Inferiores', text: 'Mais pernas e glúteos' },
  { value: 'superiores', title: 'Superiores', text: 'Mais peito, costas e braços' },
  { value: 'equilibrado', title: 'Equilibrado', text: 'O corpo todo por igual' },
];

export const SEX_LABEL: Record<Sex, string> = { feminino: 'Mulher', masculino: 'Homem' };

/** De 1920 até quem faz 12 anos neste ano. */
export function validBirthYear(year: number, today = new Date()): boolean {
  return Number.isInteger(year) && year >= 1920 && year <= today.getFullYear() - 12;
}
