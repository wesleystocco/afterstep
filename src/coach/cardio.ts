import type { Activity, Goal, Preferences, Profile } from '../db/types';
import { WEEKDAYS } from './plan';

/**
 * Aeróbico da semana, cruzando objetivo, objetivo secundário, atividades de que a pessoa gosta e impacto.
 * Base: docs/BASE_TREINADOR.md (matriz objetivo × tipo de treino; impacto, não peso, como filtro;
 * OMS: 150 a 300 min por semana de aeróbico moderado para adultos). Todos os números ficam aqui.
 */
export interface CardioSession { day: number; minutes: number; afterStrength: boolean }
export interface CardioPlan { activity: Activity; minutesPerWeek: number; sessions: CardioSession[]; reasons: string[] }

const BASE_MINUTES: Record<Goal, number> = { emagrecimento: 150, saude: 150, condicionamento: 180, hipertrofia: 60, forca: 60 };
/** Objetivos que pedem mais aeróbico quando aparecem como secundários. */
const AEROBIC_GOALS = new Set<Goal>(['emagrecimento', 'saude', 'condicionamento']);
const SECONDARY_MINUTES = 120;
/** Atividades com impacto (saltos, corrida, mudança de direção). */
export const IMPACT = new Set<Activity>(['corrida', 'esporte', 'danca_luta']);
const MINUTES_PER_SESSION = 40;

export const ACTIVITY_LABEL: Record<Activity, string> = {
  caminhada: 'Caminhada', corrida: 'Corrida', bicicleta: 'Bicicleta', natacao: 'Natação',
  eliptico: 'Elíptico', danca_luta: 'Dança ou luta', esporte: 'Esporte com bola',
};
const GOAL_LABEL: Record<Goal, string> = {
  emagrecimento: 'Reduzir gordura', saude: 'Saúde geral', condicionamento: 'Condicionamento', hipertrofia: 'Hipertrofia', forca: 'Força',
};
/** Segunda primeiro, domingo por último. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const roundTo5 = (n: number) => Math.round(n / 5) * 5;
const spread = <T,>(items: T[], n: number): T[] =>
  n >= items.length ? items : Array.from({ length: n }, (_, i) => items[Math.floor((i * items.length) / n)]);

/** strengthDays: os dias que já têm ficha; sem eles, os dias padrão do plano para essa quantidade de treinos. */
export function cardioPlan(input: { goal: Goal; days: number; preferences?: Preferences | null; strengthDays?: number[] }): CardioPlan {
  const prefs = input.preferences ?? {};
  const secondary = prefs.secondary_goal ?? null;
  let minutes = BASE_MINUTES[input.goal];
  if (secondary && AEROBIC_GOALS.has(secondary) && minutes < SECONDARY_MINUTES) minutes = SECONDARY_MINUTES;

  const likes = prefs.likes ?? [];
  const allowed = likes.filter((a) => !(prefs.avoid_impact && IMPACT.has(a)));
  const activity: Activity = allowed[0] ?? 'caminhada';

  const days = Math.min(6, Math.max(2, Math.round(input.days)));
  const strength = input.strengthDays?.length ? input.strengthDays : WEEKDAYS[days];
  const free = WEEK_ORDER.filter((d) => !strength.includes(d));
  const count = Math.min(5, Math.max(2, Math.round(minutes / MINUTES_PER_SESSION)));
  const each = roundTo5(minutes / count);
  const onFree = spread(free, count).map((day) => ({ day, minutes: each, afterStrength: false }));
  const after = spread(WEEK_ORDER.filter((d) => strength.includes(d)), count - onFree.length)
    .map((day) => ({ day, minutes: each, afterStrength: true }));

  const reasons = [
    `${GOAL_LABEL[input.goal]}: cerca de ${minutes} minutos de aeróbico por semana (a OMS recomenda 150 a 300 para adultos).`,
  ];
  if (minutes === SECONDARY_MINUTES && secondary) reasons.push(`${GOAL_LABEL[secondary]} como segundo objetivo: o aeróbico sobe para ${SECONDARY_MINUTES} minutos.`);
  reasons.push(allowed[0] ? `${ACTIVITY_LABEL[activity]} porque você gosta: o melhor treino é o que dá para manter.` : 'Caminhada: fácil de encaixar e de baixo impacto.');
  for (const a of likes) {
    if (prefs.avoid_impact && IMPACT.has(a)) reasons.push(`${ACTIVITY_LABEL[a]} fica de fora porque você prefere evitar impacto.`);
  }
  reasons.push('Ritmo moderado: dá para conversar, mas não para cantar.');
  const sessions = [...onFree, ...after].sort((x, y) => WEEK_ORDER.indexOf(x.day) - WEEK_ORDER.indexOf(y.day));
  return { activity, minutesPerWeek: minutes, sessions, reasons };
}

/** O aeróbico de hoje (0 = domingo) para quem tem objetivo, ou null. routineDays: dias com ficha marcada. */
export function cardioToday(
  profile: Pick<Profile, 'goal' | 'days_per_week' | 'preferences'> | undefined | null,
  day: number,
  routineDays: number[],
): { activity: Activity; minutes: number; afterStrength: boolean } | null {
  if (!profile?.goal) return null;
  const plan = cardioPlan({ goal: profile.goal, days: profile.days_per_week ?? 3, preferences: profile.preferences, strengthDays: routineDays });
  const s = plan.sessions.find((x) => x.day === day);
  return s ? { activity: plan.activity, minutes: s.minutes, afterStrength: s.afterStrength } : null;
}
