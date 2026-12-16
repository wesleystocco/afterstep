import { formatKg } from '../lib/format';

export interface PerfSet { load: number; reps: number; rir: number | null }
export interface Target { sets: number; repsMin: number; repsMax: number }
export interface Suggestion { load: number; reps: number; reason: 'progress' | 'keep' | 'readiness'; flags?: string[] }

/** Provisional value, not reviewed by a fitness professional yet. */
export const INCREMENT_KG = 2.5;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

export function suggestNext(last: PerfSet[] | null, target: Target): Suggestion | null {
  if (!last || last.length === 0) return null;
  const load = last[last.length - 1].load;
  const ready =
    last.length >= target.sets &&
    last.every((s) => s.reps >= target.repsMax && (s.rir === null || s.rir >= 2));
  if (ready) return { load: load + INCREMENT_KG, reps: target.repsMin, reason: 'progress' };
  const minReps = Math.min(...last.map((s) => s.reps));
  return { load, reps: clamp(minReps + 1, target.repsMin, target.repsMax), reason: 'keep' };
}

export function explain(s: Suggestion, last: PerfSet[]): string {
  if (s.reason === 'readiness') {
    return `Check-in de hoje: ${(s.flags ?? []).join(', ')}. Mantenha a carga de hoje (${formatKg(s.load)}). Isto não é avaliação de saúde.`;
  }
  if (s.reason === 'keep') return `Mantenha ${formatKg(s.load)} e busque ${s.reps} repetições.`;
  const final = last[last.length - 1];
  const known = last.map((x) => x.rir).filter((r): r is number => r !== null);
  const reserve = known.length > 0 ? ` com ${Math.min(...known)} de sobra` : '';
  return `Você fez ${formatKg(final.load)} × ${final.reps}${reserve}. Que tal subir para ${formatKg(s.load)} × ${s.reps}?`;
}

/**
 * Check-in com sinal (sono ruim, energia baixa ou dor forte): a sugestão vira manter a carga da última vez.
 * Nunca reduz carga; sem sinal, devolve a sugestão como veio.
 */
export function applyReadiness(s: Suggestion | null, last: PerfSet[] | null, flags: string[]): Suggestion | null {
  if (!s || flags.length === 0 || !last || last.length === 0) return s;
  const load = last[last.length - 1].load;
  const reps = Math.min(...last.map((x) => x.reps));
  return { load, reps, reason: 'readiness', flags };
}

/** Valores iniciais da série: o que a pessoa aceitou na HOME, a não ser que o check-in de hoje peça manter a carga. */
export function startValues(
  accepted: { load: number; reps: number } | undefined, s: Suggestion | null,
): { load: number; reps: number } | undefined {
  if (s?.reason === 'readiness') return { load: s.load, reps: s.reps };
  if (accepted) return accepted;
  return s ? { load: s.load, reps: s.reps } : undefined;
}
