import { volumeContext, volumeKg } from '../coach/bodyweight';
import { db } from '../db/local';
import type { Exercise, SetLog, WorkoutSession } from '../db/types';

/**
 * Rewind do mês: os números do mês contados a partir dos treinos finalizados.
 * Tudo é calculado no aparelho, a partir do que já está guardado. Nada novo é coletado.
 */
export type Focus = 'upper' | 'lower' | 'core';

export interface Rewind {
  year: number;
  /** 0 = janeiro. */
  month: number;
  workouts: number;
  previousWorkouts: number;
  minutes: number;
  reps: number;
  volumeKg: number;
  favorite: { name: string; sets: number } | null;
  split: Record<Focus, number>;
  /** Região que liderou com 10 pontos de folga, 'balanced' quando ninguém liderou, null sem séries. */
  focus: Focus | 'balanced' | null;
  topMuscle: { name: string; sets: number } | null;
  /** Dia da semana mais treinado (0 = domingo), ou null. */
  bestDay: number | null;
  /** Treinos-exercício do mês em que a carga passou da melhor de antes (a primeira vez não conta). */
  records: number;
  /** Maior subida de carga: da melhor antes do mês (ou da primeira do mês) até a maior do mês. */
  biggestJump: { name: string; from: number; to: number } | null;
  /** 'year' soma o ano inteiro (month fica 0); sem o campo, é o mês. */
  period?: 'month' | 'year';
  /** Só no ano: o mês com mais treinos. */
  bestMonth?: { month: number; workouts: number } | null;
}

const UPPER = new Set(['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Trapézio']);
const LOWER = new Set(['Pernas', 'Posterior', 'Glúteos', 'Panturrilha', 'Quadríceps', 'Adutores', 'Abdutores']);
const regionOf = (muscle: string): Focus => (UPPER.has(muscle) ? 'upper' : LOWER.has(muscle) ? 'lower' : 'core');

const inMonth = (iso: string, year: number, month?: number) => {
  const d = new Date(iso);
  return d.getFullYear() === year && (month === undefined || d.getMonth() === month);
};

/** Maior valor de um mapa, com o primeiro a chegar ganhando o empate. */
function top<K>(counts: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null;
  for (const entry of counts) if (!best || entry[1] > best[1]) best = entry;
  return best;
}
const bump = <K,>(m: Map<K, number>, k: K, by = 1) => m.set(k, (m.get(k) ?? 0) + by);

export function buildRewind(input: {
  sessions: WorkoutSession[]; sets: SetLog[]; exercises: Exercise[]; year: number;
  /** 0 = janeiro. Sem o mês, soma o ano inteiro. */
  month?: number;
  /** Peso do corpo, para flexão e barra fixa contarem nos quilos (só com a permissão de medidas). */
  bodyKg?: number | null;
}): Rewind {
  const { year, month } = input;
  const finished = input.sessions.filter((s) => s.status === 'finished' && s.deleted_at === null);
  const mine = finished.filter((s) => inMonth(s.started_at, year, month));
  const isYear = month === undefined;
  const prev = isYear ? null : new Date(year, month - 1, 1);
  const ids = new Set(mine.map((s) => s.id));
  const sets = input.sets.filter((l) => l.deleted_at === null && ids.has(l.session_id));
  const byId = new Map(input.exercises.map((e) => [e.id, e]));

  const perExercise = new Map<string, number>();
  const perMuscle = new Map<string, number>();
  const split: Record<Focus, number> = { upper: 0, lower: 0, core: 0 };
  for (const l of sets) {
    const e = byId.get(l.exercise_id);
    bump(perExercise, l.exercise_id);
    if (!e) continue;
    bump(perMuscle, e.muscle_group);
    split[regionOf(e.muscle_group)] += 1;
  }
  const perDay = new Map<number, number>();
  for (const s of mine) bump(perDay, new Date(s.started_at).getDay());

  const fav = top(perExercise);
  const muscle = top(perMuscle);
  const total = split.upper + split.lower + split.core;
  const ranked = (Object.entries(split) as Array<[Focus, number]>).sort((a, b) => b[1] - a[1]);
  const focus = total === 0 ? null : (ranked[0][1] - ranked[1][1]) / total >= 0.1 ? ranked[0][0] : 'balanced' as const;
  const day = top(perDay);
  const perMonth = new Map<number, number>();
  if (isYear) for (const s of mine) bump(perMonth, new Date(s.started_at).getMonth());
  const strongest = top(perMonth);
  const { records, biggestJump } = loadRecords(finished, input.sets, byId, year, month);
  return {
    year, month: month ?? 0,
    period: isYear ? 'year' : 'month',
    workouts: mine.length,
    previousWorkouts: finished.filter((s) => (prev ? inMonth(s.started_at, prev.getFullYear(), prev.getMonth()) : inMonth(s.started_at, year - 1))).length,
    minutes: mine.reduce((m, s) => m + (s.ended_at ? Math.round((Date.parse(s.ended_at) - Date.parse(s.started_at)) / 60000) : 0), 0),
    reps: sets.reduce((r, l) => r + l.reps, 0),
    volumeKg: Math.round(volumeKg(sets, (id) => byId.get(id)?.slug, input.bodyKg ?? null)),
    favorite: fav ? { name: byId.get(fav[0])?.name ?? 'Exercício', sets: fav[1] } : null,
    split,
    focus,
    topMuscle: muscle ? { name: muscle[0], sets: muscle[1] } : null,
    bestDay: day?.[0] ?? null,
    records,
    biggestJump,
    ...(isYear ? { bestMonth: strongest ? { month: strongest[0], workouts: strongest[1] } : null } : {}),
  };
}

/** Percorre os treinos em ordem e compara a maior carga de cada exercício com a melhor até ali. */
function loadRecords(
  finished: WorkoutSession[], allSets: SetLog[], byId: Map<string, Exercise>, year: number, month?: number,
): Pick<Rewind, 'records' | 'biggestJump'> {
  const bySession = new Map<string, Map<string, number>>();
  for (const l of allSets) {
    if (l.deleted_at !== null) continue;
    const m = bySession.get(l.session_id) ?? new Map<string, number>();
    m.set(l.exercise_id, Math.max(m.get(l.exercise_id) ?? 0, l.load_kg));
    bySession.set(l.session_id, m);
  }
  const best = new Map<string, number>();
  const start = new Map<string, number>();
  const peak = new Map<string, number>();
  let records = 0;
  for (const s of [...finished].sort((a, b) => a.started_at.localeCompare(b.started_at))) {
    const here = inMonth(s.started_at, year, month);
    for (const [exercise, load] of bySession.get(s.id) ?? []) {
      const before = best.get(exercise);
      if (here) {
        if (before !== undefined && load > before) records += 1;
        if (!start.has(exercise)) start.set(exercise, before ?? load);
        peak.set(exercise, Math.max(peak.get(exercise) ?? 0, load));
      }
      best.set(exercise, Math.max(before ?? 0, load));
    }
  }
  let biggestJump: Rewind['biggestJump'] = null;
  for (const [exercise, to] of peak) {
    const from = start.get(exercise)!;
    if (to > from && (!biggestJump || to - from > biggestJump.to - biggestJump.from)) {
      biggestJump = { name: byId.get(exercise)?.name ?? 'Exercício', from, to };
    }
  }
  return { records, biggestJump };
}

/** Na primeira semana do mês mostra o mês que fechou; depois, o mês até agora. */
export function rewindMonth(now: Date): { year: number; month: number; closed: boolean } {
  if (now.getDate() <= 7) {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { year: prev.getFullYear(), month: prev.getMonth(), closed: true };
  }
  return { year: now.getFullYear(), month: now.getMonth(), closed: false };
}

export async function loadRewind(now = new Date()): Promise<Rewind & { closed: boolean }> {
  const { year, month, closed } = rewindMonth(now);
  const [sessions, sets, exercises, ctx] = await Promise.all([db.workout_sessions.toArray(), db.set_logs.toArray(), db.exercises.toArray(), volumeContext()]);
  return { ...buildRewind({ sessions, sets, exercises, year, month, bodyKg: ctx.bodyKg }), closed };
}

/** Rewind do ano: de 15 de dezembro (o ano até agora) até a primeira semana de janeiro (o ano que fechou). */
export function rewindYear(now: Date): { year: number; closed: boolean } | null {
  if (now.getMonth() === 11 && now.getDate() >= 15) return { year: now.getFullYear(), closed: false };
  if (now.getMonth() === 0 && now.getDate() <= 7) return { year: now.getFullYear() - 1, closed: true };
  return null;
}

export async function loadYearRewind(now = new Date()): Promise<Rewind & { closed: boolean }> {
  const { year, closed } = rewindYear(now) ?? { year: now.getFullYear(), closed: false };
  const [sessions, sets, exercises, ctx] = await Promise.all([db.workout_sessions.toArray(), db.set_logs.toArray(), db.exercises.toArray(), volumeContext()]);
  return { ...buildRewind({ sessions, sets, exercises, year, bodyKg: ctx.bodyKg }), closed };
}

/** Para o card da HOME: o ano só aparece na janela de 15/12 a 7/1. */
export const openYearRewind = async (now = new Date()) => (rewindYear(now) ? loadYearRewind(now) : null);
