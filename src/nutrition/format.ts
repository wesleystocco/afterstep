import { parseDecimal } from '../body/body';

const int = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const one = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const fmtKcal = (n: number): string => int.format(Math.round(n));
export const fmtG = (n: number): string => one.format(Math.round(n * 10) / 10);

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

/** Porção digitada em gramas (aceita vírgula), de 1 a 5000. */
export const parseGrams = (t: string): number | null => parseDecimal(t, 1, 5000);

/** "Hoje", "Ontem", "Amanhã" ou "qua., 16 de dez." */
export function dayTitle(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const [ty, tm, td] = today.split('-').map(Number);
  const diff = Math.round((date.getTime() - new Date(ty, tm - 1, td).getTime()) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === -1) return 'Ontem';
  if (diff === 1) return 'Amanhã';
  return date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
}
