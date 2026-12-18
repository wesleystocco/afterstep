import type { Sex } from '../db/types';
import { suggestGoals } from '../nutrition/nutrition';

/** Contas dos desenhos da tela Fórmulas: só posição, faixa e divisão; as fórmulas ficam em formulas.ts. */

/** Ângulo do ponteiro de um velocímetro de meia-volta: -90 (esquerda) a 90 graus (direita). */
export function gaugeAngle(value: number, min: number, max: number): number {
  const t = Math.min(Math.max((value - min) / (max - min), 0), 1);
  return Math.round((t * 180 - 90) * 10) / 10;
}

/** Posição de um valor numa régua, de 0 a 100%. */
export function scalePct(value: number, min: number, max: number): number {
  return Math.round(Math.min(Math.max((value - min) / (max - min), 0), 1) * 1000) / 10;
}

export type Tone = 'baixo' | 'ok' | 'acima' | 'alto';
export interface Range { from: number; to: number; label: string; tone: Tone }

/** Faixas de IMC de adulto da OMS, no trecho de 15 a 40 que o velocímetro mostra. */
export const BMI_BANDS: Range[] = [
  { from: 15, to: 18.5, label: 'Abaixo', tone: 'baixo' },
  { from: 18.5, to: 25, label: 'Adequado', tone: 'ok' },
  { from: 25, to: 30, label: 'Sobrepeso', tone: 'acima' },
  { from: 30, to: 40, label: 'Obesidade', tone: 'alto' },
];

/** Faixas de referência de % de gordura (American Council on Exercise), sem a faixa de gordura essencial. */
export const FAT_BANDS: Record<Sex, Range[]> = {
  feminino: [
    { from: 10, to: 14, label: 'Mínima', tone: 'baixo' },
    { from: 14, to: 21, label: 'Atleta', tone: 'ok' },
    { from: 21, to: 25, label: 'Boa forma', tone: 'ok' },
    { from: 25, to: 32, label: 'Média', tone: 'acima' },
    { from: 32, to: 45, label: 'Acima', tone: 'alto' },
  ],
  masculino: [
    { from: 2, to: 6, label: 'Mínima', tone: 'baixo' },
    { from: 6, to: 14, label: 'Atleta', tone: 'ok' },
    { from: 14, to: 18, label: 'Boa forma', tone: 'ok' },
    { from: 18, to: 25, label: 'Média', tone: 'acima' },
    { from: 25, to: 40, label: 'Acima', tone: 'alto' },
  ],
};

export interface MacroPart { key: 'protein' | 'carbs' | 'fat'; label: string; grams: number; pct: number }

/** Proteína, carboidrato e gordura de um dia de calorias, pela mesma conta de "Usar como meta". */
export function macroSplit(kcal: number, kg: number | null): MacroPart[] {
  const g = suggestGoals(kcal, kg);
  const protein = Math.round((g.protein * 4 * 100) / kcal);
  const fat = Math.round((g.fat * 9 * 100) / kcal);
  return [
    { key: 'protein', label: 'Proteína', grams: g.protein, pct: protein },
    { key: 'carbs', label: 'Carboidrato', grams: g.carbs, pct: Math.max(0, 100 - protein - fat) },
    { key: 'fat', label: 'Gordura', grams: g.fat, pct: fat },
  ];
}

export const GLASS_ML = 250;
export const glasses = (ml: number): number => Math.ceil(ml / GLASS_ML);

/** Porcentagem da carga máxima e repetições típicas que ela permite. */
export const LOAD_TABLE: ReadonlyArray<readonly [number, string]> = [[100, '1'], [90, '4'], [80, '8'], [70, '12'], [60, '15']];
const half = (n: number) => Math.round(n * 2) / 2; // anilhas: meio quilo

export const loadsFor = (oneRm: number) => LOAD_TABLE.map(([pct, reps]) => ({ pct, reps, kg: half((oneRm * pct) / 100) }));

export function goalDate(today: Date, weeks: number): Date {
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + weeks * 7);
}
