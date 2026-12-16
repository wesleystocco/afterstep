export type HapticKind = 'tap' | 'success' | 'warn';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [12, 40, 18],
  warn: [30, 30, 30],
};

/** Vibração curta onde existe (Android). No iPhone/Safari a API não existe: devolve false e segue. */
export function haptic(kind: HapticKind = 'tap'): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  return navigator.vibrate(PATTERNS[kind]);
}
