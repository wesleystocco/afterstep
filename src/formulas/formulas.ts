import type { Sex } from '../db/types';

/**
 * Fórmulas conhecidas, para pessoas em geral. Todas dão estimativas: não servem para diagnóstico.
 * Fontes: IMC e faixas da OMS; TMB de Mifflin-St Jeor (1990); fatores de atividade de uso comum;
 * proteína 1,6 a 2,2 g/kg para quem treina (ISSN, 2017); água 35 ml/kg; % de gordura da Marinha dos EUA (Hodgdon e Beckett);
 * FC máxima de Tanaka (2001) e zonas do ACSM; 1RM de Epley; 7700 kcal por kg de peso.
 */

const round1 = (n: number) => Math.round(n * 10) / 10;

export const bmi = (kg: number, cm: number): number => round1(kg / (cm / 100) ** 2);

export interface Band { label: string; tone: 'ok' | 'atencao' }

/** Faixas de adulto. Abaixo de 18 anos o IMC usa curvas por idade e sexo, então não há faixa aqui. */
export function bmiBand(value: number, age: number | null): Band | null {
  if (age !== null && age < 18) return null;
  if (value < 18.5) return { label: 'Abaixo do peso', tone: 'atencao' };
  if (value < 25) return { label: 'Peso adequado', tone: 'ok' };
  if (value < 30) return { label: 'Sobrepeso', tone: 'atencao' };
  return { label: 'Obesidade', tone: 'atencao' };
}

/** Taxa metabólica basal (Mifflin-St Jeor), em kcal por dia. */
export function restingKcal(p: { sex: Sex; kg: number; cm: number; age: number }): number {
  return Math.round(10 * p.kg + 6.25 * p.cm - 5 * p.age + (p.sex === 'masculino' ? 5 : -161));
}

export type Activity = 'parado' | 'leve' | 'moderado' | 'alto' | 'muito_alto';
export const ACTIVITY: Record<Activity, { factor: number; label: string; hint: string }> = {
  parado: { factor: 1.2, label: 'Parado', hint: 'Pouco ou nenhum exercício' },
  leve: { factor: 1.375, label: 'Leve', hint: '1 a 3 dias por semana' },
  moderado: { factor: 1.55, label: 'Moderado', hint: '3 a 5 dias por semana' },
  alto: { factor: 1.725, label: 'Alto', hint: '6 a 7 dias por semana' },
  muito_alto: { factor: 1.9, label: 'Muito alto', hint: 'Treino pesado e trabalho físico' },
};

/** Nível de atividade pelo número de treinos por semana do perfil. */
export function activityFromDays(days: number | null | undefined): Activity {
  if (!days) return 'parado';
  if (days <= 2) return 'leve';
  if (days <= 5) return 'moderado';
  return 'alto';
}

export const totalKcal = (resting: number, activity: Activity): number => Math.round(resting * ACTIVITY[activity].factor);

/** Mínimo de calorias por dia sem acompanhamento (referência comum em nutrição). */
export const KCAL_FLOOR: Record<Sex, number> = { feminino: 1200, masculino: 1500 };
export const DEFICIT = 500;
export const SURPLUS = 300;

/** Emagrecer, manter e ganhar. O déficit nunca fica abaixo do gasto em repouso nem do mínimo. */
export function calorieTargets(p: { total: number; resting: number; sex: Sex }): { lose: number; keep: number; gain: number } {
  const lose = Math.max(p.total - DEFICIT, p.resting, KCAL_FLOOR[p.sex]);
  return { lose: Math.min(lose, p.total), keep: p.total, gain: p.total + SURPLUS };
}

export const proteinRange = (kg: number) => ({ min: Math.round(kg * 1.6), max: Math.round(kg * 2.2) });

export const waterMl = (kg: number): number => Math.round((kg * 35) / 50) * 50;

/** % de gordura pela fita (Marinha dos EUA). Mulheres precisam do quadril. Medidas fora do possível dão null. */
export function bodyFatNavy(p: { sex: Sex; cm: number; waist: number; neck: number; hip?: number | null }): number | null {
  let v: number;
  if (p.sex === 'masculino') {
    if (p.waist <= p.neck) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(p.waist - p.neck) + 0.15456 * Math.log10(p.cm)) - 450;
  } else {
    if (!p.hip || p.waist + p.hip <= p.neck) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(p.waist + p.hip - p.neck) + 0.221 * Math.log10(p.cm)) - 450;
  }
  return Number.isFinite(v) && v > 2 && v < 70 ? round1(v) : null;
}

export const maxHeartRate = (age: number): number => Math.round(208 - 0.7 * age);

/** Zonas do ACSM: moderada 64 a 76% e vigorosa 77 a 95% da frequência máxima. */
export function heartRate(age: number): { max: number; moderate: [number, number]; vigorous: [number, number] } {
  const max = maxHeartRate(age);
  const at = (pct: number) => Math.round(max * pct);
  return { max, moderate: [at(0.64), at(0.76)], vigorous: [at(0.77), at(0.95)] };
}

/** 1RM estimado (Epley). Acima de 12 repetições a estimativa perde precisão, então não calcula. */
export function oneRepMax(load: number, reps: number): number | null {
  if (reps < 1 || reps > 12 || load <= 0) return null;
  return reps === 1 ? Math.round(load) : Math.round(load * (1 + reps / 30));
}

export const KCAL_PER_KG = 7700;

/** Semanas até o peso alvo com uma diferença diária de calorias. */
export function weeksToGoal(p: { kg: number; targetKg: number; kcalPerDay: number }): number | null {
  const diff = Math.abs(p.kg - p.targetKg);
  if (diff === 0) return 0;
  if (p.kcalPerDay <= 0) return null;
  return Math.ceil((diff * KCAL_PER_KG) / (p.kcalPerDay * 7));
}
