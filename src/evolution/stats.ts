import { db } from '../db/local';
import type { BodyMeasurement } from '../db/types';

/** Tudo é calculado no aparelho, a partir dos treinos já salvos. */
export type Period = '4w' | '3m' | '1y' | 'all';
export const PERIOD_LABEL: Record<Period, string> = { '4w': '4 sem', '3m': '3 meses', '1y': '1 ano', all: 'Tudo' };
export const PERIOD_TEXT: Record<Period, string> = { '4w': '4 semanas', '3m': '3 meses', '1y': '1 ano', all: 'todo o período' };

export interface SessionData {
  id: string;
  startedAt: Date;
  sets: Array<{ exerciseId: string; load: number; reps: number }>;
}

export interface WeightPoint {
  measuredOn: string;
  weightKg: number;
}

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

export function periodStart(p: Period, now: Date = new Date()): Date | null {
  const t = startOfDay(now);
  if (p === '4w') return new Date(t.getFullYear(), t.getMonth(), t.getDate() - 27);
  if (p === '3m') return new Date(t.getFullYear(), t.getMonth() - 3, t.getDate());
  if (p === '1y') return new Date(t.getFullYear() - 1, t.getMonth(), t.getDate());
  return null;
}

const inPeriod = (s: SessionData, since: Date | null) => !since || s.startedAt >= since;
const byDate = (a: SessionData, b: SessionData) => a.startedAt.getTime() - b.startedAt.getTime();

export function weightSeries(measurements: BodyMeasurement[], since: Date | null): WeightPoint[] {
  const start = since ? `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}` : null;
  return measurements
    .filter((m) => m.deleted_at === null && (!start || m.measured_on >= start))
    .sort((a, b) => a.measured_on.localeCompare(b.measured_on) || a.updated_at.localeCompare(b.updated_at))
    .map((m) => ({ measuredOn: m.measured_on, weightKg: m.weight_kg }));
}

export function exerciseOptions(sessions: SessionData[], names: Record<string, string>) {
  const count = new Map<string, number>();
  for (const s of sessions) for (const id of new Set(s.sets.map((x) => x.exerciseId))) count.set(id, (count.get(id) ?? 0) + 1);
  return [...count.entries()]
    .map(([id, n]) => ({ id, name: names[id] ?? 'Exercício', sessions: n }))
    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

export function maxLoadSeries(sessions: SessionData[], exerciseId: string, since: Date | null) {
  return [...sessions].sort(byDate).filter((s) => inPeriod(s, since)).flatMap((s) => {
    const loads = s.sets.filter((x) => x.exerciseId === exerciseId).map((x) => x.load);
    return loads.length ? [{ date: s.startedAt, load: Math.max(...loads) }] : [];
  });
}

export function loadSummary(series: Array<{ date: Date; load: number }>) {
  if (series.length === 0) return null;
  const first = series[0];
  const last = series[series.length - 1];
  return {
    current: last.load,
    delta: Math.round((last.load - first.load) * 10) / 10,
    days: Math.round((startOfDay(last.date).getTime() - startOfDay(first.date).getTime()) / DAY),
    points: series.length,
  };
}

export type LoadSummary = NonNullable<ReturnType<typeof loadSummary>>;
const kg = (n: number) => String(n).replace('.', ',');

const spanText = (days: number): string =>
  days === 0 ? 'no mesmo dia' : days < 14 ? `em ${days} ${days === 1 ? 'dia' : 'dias'}` : `em ${Math.round(days / 7)} semanas`;

export function deltaText(s: LoadSummary): string {
  if (s.points === 1) return 'primeiro registro';
  if (s.delta === 0) return `mesma carga ${spanText(s.days)}`;
  return `${s.delta > 0 ? '+' : '−'}${kg(Math.abs(s.delta))} kg ${spanText(s.days)}`;
}

/** Carga como múltiplo do peso do corpo ("0,9× o seu peso"). Abaixo de 0,3× não diz nada: halter leve não compara bem. */
export function relativeText(load: number, bodyKg: number | null | undefined): string | null {
  if (!bodyKg || bodyKg <= 0) return null;
  const ratio = Math.round((load / bodyKg) * 10) / 10;
  return ratio >= 0.3 ? `${kg(ratio)}× o seu peso` : null;
}

/** Quanto o peso mudou do primeiro ao último registro do período. Só o número: sem dizer se é bom ou ruim. */
export function weightDeltaText(points: WeightPoint[]): string {
  if (points.length < 2) return 'primeiro registro';
  const first = points[0];
  const last = points[points.length - 1];
  const days = Math.round((Date.parse(last.measuredOn) - Date.parse(first.measuredOn)) / 86400000);
  const delta = Math.round((last.weightKg - first.weightKg) * 10) / 10;
  if (delta === 0) return `mesmo peso ${spanText(days)}`;
  return `${delta > 0 ? '+' : '−'}${kg(Math.abs(delta))} kg ${spanText(days)}`;
}

const LIST = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });
/** Junta nomes em português. Com max, mostra só os primeiros e conta o resto ("A, B, C e mais 2"). */
export function listText(items: string[], max = Infinity): string {
  if (items.length <= max) return LIST.format(items);
  return `${items.slice(0, max).join(', ')} e mais ${items.length - max}`;
}

/** Séries por semana (segunda a domingo), da mais antiga até esta semana. */
export function weeklySets(sessions: SessionData[], now: Date, weeks = 6): number[] {
  const thisMonday = monday(now);
  const out = new Array<number>(weeks).fill(0);
  for (const s of sessions) {
    const diff = Math.round((thisMonday.getTime() - monday(s.startedAt).getTime()) / (7 * DAY));
    if (diff >= 0 && diff < weeks) out[weeks - 1 - diff] += s.sets.length;
  }
  return out;
}

/** Exercícios que passaram do melhor anterior em algum treino desta semana (a primeira vez não conta). */
export function records(sessions: SessionData[], now: Date, names: Record<string, string>) {
  const since = monday(now);
  const best = new Map<string, number>();
  const found: string[] = [];
  for (const s of [...sessions].sort(byDate)) {
    const maxima = new Map<string, number>();
    for (const x of s.sets) maxima.set(x.exerciseId, Math.max(maxima.get(x.exerciseId) ?? 0, x.load));
    for (const [id, load] of maxima) {
      const prev = best.get(id);
      if (s.startedAt >= since && prev !== undefined && load > prev && !found.includes(id)) found.push(id);
      best.set(id, Math.max(prev ?? 0, load));
    }
  }
  return { count: found.length, names: found.map((id) => names[id] ?? 'Exercício') };
}

/** Treinos no período e, para o desenho de pontos, os dias treinados dos últimos 28 dias (o último é hoje). */
export function consistency(sessions: SessionData[], since: Date | null, now: Date) {
  const today = startOfDay(now).getTime();
  const days = new Array<boolean>(28).fill(false);
  for (const s of sessions) {
    const ago = Math.round((today - startOfDay(s.startedAt).getTime()) / DAY);
    if (ago >= 0 && ago < 28) days[27 - ago] = true;
  }
  return { count: sessions.filter((s) => inPeriod(s, since)).length, days };
}

export async function loadEvolutionData(): Promise<SessionData[]> {
  const sessions = (await db.workout_sessions.toArray()).filter((s) => s.status === 'finished' && s.deleted_at === null);
  const out: SessionData[] = [];
  for (const s of sessions) {
    const logs = (await db.set_logs.where('session_id').equals(s.id).toArray()).filter((l) => l.deleted_at === null);
    out.push({ id: s.id, startedAt: new Date(s.started_at), sets: logs.map((l) => ({ exerciseId: l.exercise_id, load: l.load_kg, reps: l.reps })) });
  }
  return out.sort(byDate);
}
