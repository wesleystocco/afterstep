import { formatKg } from '../lib/format';

export interface PerfSet { load: number; reps: number; rir: number | null }
export interface Target { sets: number; repsMin: number; repsMax: number }
export interface Suggestion {
  load: number;
  reps: number;
  reason: 'progress' | 'keep' | 'readiness' | 'reduce' | 'harder' | 'start' | 'return';
  flags?: string[];
  /** Peso do corpo usado na primeira carga (motivo start). */
  bodyKg?: number;
  /** Dias desde a última vez no exercício (motivo return). */
  daysAway?: number;
}

/** A partir de quantos dias sem o exercício a volta começa mais leve. Valor provisório. */
export const BREAK_DAYS = 14;

/** Provisional value, not reviewed by a fitness professional yet. */
export const INCREMENT_KG = 2.5;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export interface SuggestContext {
  /** A vez anterior à última, para saber se a dificuldade se repetiu. */
  previous?: PerfSet[] | null;
  /** Equipamento do exercício, para o tamanho do passo (ver `stepFor`). */
  equipment?: string | null;
  /** Dias desde a última vez; com BREAK_DAYS ou mais, a volta é mais leve. */
  daysSince?: number;
}

/** Alguma série ficou abaixo do mínimo sem nada de sobra (RIR 0 ou não anotado). */
export function struggled(perf: PerfSet[] | null | undefined, target: Target): boolean {
  return !!perf && perf.some((s) => s.reps < target.repsMin && (s.rir === null || s.rir === 0));
}

/** Cerca de 10% a menos, no passo do equipamento; sempre abaixo da carga atual e nunca negativa. */
export function reducedLoad(load: number, step = INCREMENT_KG): number {
  const near = Math.round((load * 0.9) / step) * step;
  return Math.max(0, near < load ? near : load - step);
}

/** Quanto a carga sobe ou desce de uma vez. Peso do corpo devolve 0: lá se progride em repetições. Valores provisórios. */
export function stepFor(equipment: string | null | undefined): number {
  const e = (equipment ?? '').toLowerCase();
  if (e.startsWith('peso do corpo')) return 0;
  if (e.startsWith('halter')) return 1;
  return INCREMENT_KG;
}

/** Até quantas repetições acima do topo da faixa o peso do corpo vai antes de pedir uma versão mais difícil. */
export const BODYWEIGHT_EXTRA_REPS = 4;

const hasReserve = (s: PerfSet): boolean => s.rir === null || s.rir >= 2;

export function suggestNext(last: PerfSet[] | null, target: Target, ctx: SuggestContext = {}): Suggestion | null {
  if (!last || last.length === 0) return null;
  const load = last[last.length - 1].load;
  const step = stepFor(ctx.equipment);
  const minReps = Math.min(...last.map((s) => s.reps));
  if ((ctx.daysSince ?? 0) >= BREAK_DAYS) {
    return { load: step > 0 && load > 0 ? reducedLoad(load, step) : load, reps: target.repsMin, reason: 'return', daysAway: ctx.daysSince };
  }
  if (step === 0) {
    const cap = target.repsMax + BODYWEIGHT_EXTRA_REPS;
    if (minReps >= cap && last.every(hasReserve)) return { load, reps: cap, reason: 'harder' };
    if (minReps >= target.repsMin && last.every(hasReserve)) return { load, reps: Math.min(minReps + 1, cap), reason: 'progress' };
    return { load, reps: clamp(minReps + 1, target.repsMin, cap), reason: 'keep' };
  }
  // As duas vezes ruins precisam ter sido com esta carga (ou mais leve): depois de baixar, a carga nova ganha duas chances.
  const previousLoad = ctx.previous?.length ? ctx.previous[ctx.previous.length - 1].load : null;
  if (load > 0 && previousLoad !== null && previousLoad <= load && struggled(last, target) && struggled(ctx.previous, target)) {
    return { load: reducedLoad(load, step), reps: target.repsMin, reason: 'reduce' };
  }
  const ready = last.length >= target.sets && last.every((s) => s.reps >= target.repsMax && hasReserve(s));
  if (ready) return { load: load + step, reps: target.repsMin, reason: 'progress' };
  return { load, reps: clamp(minReps + 1, target.repsMin, target.repsMax), reason: 'keep' };
}

/** "62,5 kg × 8", ou só "11 repetições" quando não há carga. */
export function formatSuggestion(s: Suggestion): string {
  return s.load > 0 ? `${formatKg(s.load)} × ${s.reps}` : `${s.reps} repetições`;
}

export function explain(s: Suggestion, last: PerfSet[]): string {
  if (s.reason === 'start') {
    return `Primeira vez: comece com ${formatSuggestion(s)}, um ponto de partida pelo seu peso (${formatKg(s.bodyKg ?? 0)}). Se sobrar fôlego, a próxima sugestão sobe.`;
  }
  if (s.reason === 'return') {
    const days = s.daysAway ?? BREAK_DAYS;
    const ago = days >= 14 ? `${Math.round(days / 7)} semanas` : `${days} dias`;
    return `Faz ${ago} desde a última vez. Volte com ${formatSuggestion(s)} e suba de novo nas próximas.`;
  }
  if (s.reason === 'readiness') {
    return `Check-in de hoje: ${(s.flags ?? []).join(', ')}. Mantenha a carga de hoje (${formatKg(s.load)}). Isto não é avaliação de saúde.`;
  }
  if (s.reason === 'reduce') {
    return `Nas duas últimas vezes ficou abaixo de ${s.reps} repetições. Baixe para ${formatKg(s.load)} e capriche na técnica.`;
  }
  if (s.reason === 'keep') return s.load > 0 ? `Mantenha ${formatKg(s.load)} e busque ${s.reps} repetições.` : `Busque ${s.reps} repetições.`;
  const minReps = Math.min(...last.map((x) => x.reps));
  if (s.reason === 'harder') return `Você já faz ${minReps} repetições com folga. Hora de uma versão mais difícil.`;
  const final = last[last.length - 1];
  const known = last.map((x) => x.rir).filter((r): r is number => r !== null);
  const reserve = known.length > 0 ? ` com ${Math.min(...known)} de sobra` : '';
  if (s.load === final.load) return `Você fez ${minReps} repetições${reserve}. Que tal ${s.reps} na próxima?`;
  return `Você fez ${formatKg(final.load)} × ${final.reps}${reserve}. Que tal subir para ${formatKg(s.load)} × ${s.reps}?`;
}

/**
 * Check-in com sinal (sono ruim, energia baixa ou dor forte): a sugestão vira manter a carga da última vez.
 * Nunca sobe carga: uma sugestão de baixar fica como está. Sem sinal, devolve a sugestão como veio.
 */
export function applyReadiness(s: Suggestion | null, last: PerfSet[] | null, flags: string[]): Suggestion | null {
  if (!s || s.reason === 'reduce' || flags.length === 0 || !last || last.length === 0) return s;
  const load = last[last.length - 1].load;
  const reps = Math.min(...last.map((x) => x.reps));
  return { load, reps, reason: 'readiness', flags };
}

/**
 * Valores iniciais da série: o que a pessoa aceitou na HOME, a não ser que o check-in de hoje peça manter a carga
 * ou que a sugestão tenha mudado desde o aceite (treinos novos, por exemplo uma sugestão de baixar).
 */
export function startValues(
  accepted: { load: number; reps: number } | undefined, s: Suggestion | null,
): { load: number; reps: number } | undefined {
  if (s?.reason === 'readiness') return { load: s.load, reps: s.reps };
  if (accepted && (!s || (accepted.load === s.load && accepted.reps === s.reps))) return accepted;
  return s ? { load: s.load, reps: s.reps } : undefined;
}
