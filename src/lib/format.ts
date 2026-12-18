const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const fixed = [0, 1, 2].map((d) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));

/** 2759 -> "2.759"; com digits, sempre essa quantidade de casas: (80, 1) -> "80,0". */
export const formatNumber = (n: number, digits: 0 | 1 | 2 = 0): string => fixed[digits].format(n);

/** Arredonda e põe ponto de milhar: 12345,6 -> "12.346". */
export const formatInt = (n: number): string => whole.format(Math.round(n));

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

/** Adds delta to a text field value; used by the − / + buttons. Comma decimal in the output. */
export function stepText(text: string, delta: number, min = 0): string {
  const current = parseLoad(text) ?? 0;
  const next = Math.max(min, Math.round((current + delta) * 100) / 100);
  return String(next).replace('.', ',');
}

/** "1 série", "3 séries": o singular só vale para exatamente um. */
export const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** 1250 -> "1,25 L". Até duas casas, sem zeros à direita. */
export const formatLiters = (ml: number): string => `${decimal.format(ml / 1000)} L`;
