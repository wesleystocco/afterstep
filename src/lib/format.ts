const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function parseLoad(input: string): number | null {
  const text = input.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

export const formatKg = (n: number): string => `${decimal.format(n)} kg`;

export const formatVolume = (n: number): string => `${decimal.format(Math.round(n))} kg`;

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
