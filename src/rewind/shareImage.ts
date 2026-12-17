import { DAY_LONG } from '../train/days';
import type { Focus, Rewind } from './rewind';

/**
 * Imagem do Rewind para baixar ou postar, desenhada no aparelho. Junta tudo o que importou no período,
 * como o último slide. Dois formatos: story (1080 × 1920) e quadrado para o feed (1080 × 1080).
 * Nada vem da internet: fundo, cores (as da academia, quando houver) e fontes são as do próprio app.
 */
export type ImageFormat = 'story' | 'post';
export const IMAGE_SIZE: Record<ImageFormat, { w: number; h: number }> = { story: { w: 1080, h: 1920 }, post: { w: 1080, h: 1080 } };

interface Colors { void: string; chalk: string; muted: string; main: string; accent: string; cyan: string }
const DEFAULT: Colors = { void: '#090a0c', chalk: '#f3f4f5', muted: '#a5a9b0', main: '#b7f34d', accent: '#c3b0ff', cyan: '#48c9de' };
const POSTER = "'Big Shoulders Display Variable', 'Arial Narrow', sans-serif";
const BODY = "'Inter Variable', system-ui, sans-serif";
const int = new Intl.NumberFormat('pt-BR');
const kg = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const monthName = (year: number, month: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, month, 1));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const FOCUS_VALUE: Record<Focus | 'balanced', string> = {
  upper: 'Membros superiores', lower: 'Pernas', core: 'Abdômen', balanced: 'Equilibrado',
};

export interface Stat { value: string; label: string }
export interface Highlight { label: string; value: string }

/** Os quatro números do card: recordes quando houve, senão os quilos. */
export function shareCardStats(d: Rewind): Stat[] {
  return [
    { value: int.format(d.workouts), label: d.workouts === 1 ? 'treino' : 'treinos' },
    { value: int.format(d.minutes), label: 'minutos' },
    { value: int.format(d.reps), label: 'repetições' },
    d.records > 0
      ? { value: int.format(d.records), label: d.records === 1 ? 'recorde' : 'recordes' }
      : { value: int.format(Math.round(d.volumeKg)), label: 'kg levantados' },
  ];
}

/** Os destaques do período numa lista só: o que cada slide mostrou, sem o que não aconteceu. */
export function recapHighlights(d: Rewind): Highlight[] {
  const unit = d.period === 'year' ? 'ano' : 'mês';
  const out: Highlight[] = [];
  if (d.favorite) out.push({ label: `Exercício do ${unit}`, value: d.favorite.name });
  if (d.biggestJump) out.push({ label: 'Maior salto', value: `${d.biggestJump.name}, ${kg.format(d.biggestJump.from)} → ${kg.format(d.biggestJump.to)} kg` });
  if (d.focus) out.push({ label: 'Foco', value: FOCUS_VALUE[d.focus] });
  if (d.topMuscle) out.push({ label: 'Mais trabalhado', value: d.topMuscle.name });
  if (d.bestDay !== null) out.push({ label: 'Seu dia', value: DAY_LONG[d.bestDay] });
  if (d.bestMonth) out.push({ label: 'Mês mais forte', value: cap(monthName(d.year, d.bestMonth.month)) });
  return out;
}

/** "3 a mais que novembro": a comparação com o período anterior. */
export function comparison(d: Rewind): string {
  const prev = d.period === 'year' ? String(d.year - 1) : monthName(d.year, d.month - 1);
  const diff = d.workouts - d.previousWorkouts;
  if (d.previousWorkouts === 0) return 'O começo de tudo.';
  if (diff > 0) return `${diff} a mais que ${prev}`;
  if (diff < 0) return `${-diff} a menos que ${prev}`;
  return `O mesmo que ${prev}`;
}

export const rewindFileName = (period: string, format: ImageFormat) =>
  `afterstep-rewind-${period}-${format === 'post' ? 'quadrado' : 'story'}.png`;

/** Números do quadro: minutos, repetições, quilos e (se houve) recordes. */
export function gridStats(d: Rewind): Stat[] {
  const s: Stat[] = [
    { value: int.format(d.minutes), label: 'minutos' },
    { value: int.format(d.reps), label: 'repetições' },
    { value: int.format(Math.round(d.volumeKg)), label: 'kg levantados' },
  ];
  if (d.records > 0) s.push({ value: int.format(d.records), label: d.records === 1 ? 'recorde' : 'recordes' });
  return s;
}

function glow(ctx: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
}

/** Texto que encolhe até caber na largura. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number): string {
  let s = size;
  ctx.font = font(s);
  while (s > 22 && ctx.measureText(text).width > max) ctx.font = font((s -= 2));
  let out = text;
  while (out.length > 1 && ctx.measureText(out).width > max) out = out.slice(0, -2).trimEnd() + '…';
  return out;
}

function splitBar(ctx: CanvasRenderingContext2D, d: Rewind, c: Colors, x: number, y: number, width: number, height: number) {
  const seg: Record<Focus, string> = { upper: c.main, lower: c.cyan, core: c.accent };
  const total = d.split.upper + d.split.lower + d.split.core || 1;
  let at = x;
  for (const k of ['upper', 'lower', 'core'] as const) {
    const w = (d.split[k] / total) * width;
    if (w <= 0) continue;
    ctx.fillStyle = seg[k];
    ctx.beginPath();
    ctx.roundRect(at, y, Math.max(w - 8, 4), height, height / 2);
    ctx.fill();
    at += w;
  }
}

function header(ctx: CanvasRenderingContext2D, c: Colors, period: string, d: Rewind, pad: number, top: number, width: number) {
  ctx.fillStyle = c.main;
  ctx.font = `800 40px ${POSTER}`;
  ctx.fillText('AFTERSTEP', pad, top);
  ctx.fillStyle = c.chalk;
  const title = d.period === 'year' ? `Rewind ${period}` : `Rewind de ${period}`;
  ctx.fillText(fit(ctx, title, (s) => `600 ${s}px ${BODY}`, 60, width), pad, top + 78);
}

function drawStory(ctx: CanvasRenderingContext2D, d: Rewind, period: string, c: Colors) {
  const { w: W, h: H } = IMAGE_SIZE.story;
  const pad = 96;
  const inner = W - pad * 2;
  header(ctx, c, period, d, pad, 170, inner);

  ctx.fillStyle = c.main;
  ctx.font = `900 360px ${POSTER}`;
  ctx.fillText(int.format(d.workouts), pad - 10, 640);
  ctx.fillStyle = c.chalk;
  ctx.font = `800 88px ${POSTER}`;
  ctx.fillText(d.workouts === 1 ? 'TREINO' : 'TREINOS', pad, 740);
  ctx.fillStyle = c.muted;
  ctx.font = `500 38px ${BODY}`;
  ctx.fillText(comparison(d), pad, 800);

  // Quadro 2 × 2 de números.
  const stats = gridStats(d);
  const colW = inner / 2;
  stats.forEach((s, i) => {
    const x = pad + (i % 2) * colW;
    const y = 960 + Math.floor(i / 2) * 170;
    ctx.fillStyle = c.chalk;
    ctx.fillText(fit(ctx, s.value, (size) => `900 ${size}px ${POSTER}`, 112, colW - 30), x, y);
    ctx.fillStyle = c.muted;
    ctx.font = `500 34px ${BODY}`;
    ctx.fillText(s.label, x, y + 48);
  });

  // Destaques: rótulo pequeno, valor grande, uma linha fina entre eles.
  let y = 1330;
  const list = recapHighlights(d).slice(0, d.focus ? 3 : 4);
  for (const h of list) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pad, y - 54, inner, 2);
    ctx.fillStyle = c.muted;
    ctx.font = `500 30px ${BODY}`;
    ctx.fillText(h.label, pad, y);
    ctx.fillStyle = c.chalk;
    ctx.fillText(fit(ctx, h.value, (s) => `700 ${s}px ${BODY}`, 48, inner), pad, y + 58);
    y += 124;
  }
  if (d.focus) splitBar(ctx, d, c, pad, y - 30, inner, 30);

  ctx.fillStyle = c.muted;
  ctx.font = `500 30px ${BODY}`;
  ctx.fillText('Treino que se adapta a você.', pad, H - 100);
}

function drawPost(ctx: CanvasRenderingContext2D, d: Rewind, period: string, c: Colors) {
  const { w: W, h: H } = IMAGE_SIZE.post;
  const pad = 80;
  const inner = W - pad * 2;
  header(ctx, c, period, d, pad, 128, inner);

  // Esquerda: o número grande. Direita: os números menores num quadro 2 × 2.
  ctx.fillStyle = c.main;
  ctx.font = `900 320px ${POSTER}`;
  ctx.fillText(int.format(d.workouts), pad - 8, 540);
  ctx.fillStyle = c.chalk;
  ctx.font = `800 72px ${POSTER}`;
  ctx.fillText(d.workouts === 1 ? 'TREINO' : 'TREINOS', pad, 620);
  ctx.fillStyle = c.muted;
  ctx.fillText(fit(ctx, comparison(d), (s) => `500 ${s}px ${BODY}`, 30, 460), pad, 670);

  const cellW = 210;
  gridStats(d).forEach((s, i) => {
    const x = 590 + (i % 2) * (cellW + 20);
    const y = 380 + Math.floor(i / 2) * 170;
    ctx.fillStyle = c.chalk;
    ctx.fillText(fit(ctx, s.value, (size) => `900 ${size}px ${POSTER}`, 84, cellW), x, y);
    ctx.fillStyle = c.muted;
    ctx.font = `500 26px ${BODY}`;
    ctx.fillText(s.label, x, y + 40);
  });

  // Embaixo: dois destaques lado a lado e a divisão do treino.
  const list = recapHighlights(d).slice(0, 2);
  const hw = inner / Math.max(1, list.length);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(pad, 742, inner, 2);
  list.forEach((h, i) => {
    const x = pad + i * hw;
    ctx.fillStyle = c.muted;
    ctx.font = `500 26px ${BODY}`;
    ctx.fillText(h.label, x, 800);
    ctx.fillStyle = c.chalk;
    ctx.fillText(fit(ctx, h.value, (s) => `700 ${s}px ${BODY}`, 40, hw - 32), x, 852);
  });
  if (d.focus) splitBar(ctx, d, c, pad, 910, inner, 24);

  ctx.fillStyle = c.muted;
  ctx.font = `500 26px ${BODY}`;
  ctx.fillText('Treino que se adapta a você.', pad, H - 60);
}

export function drawRewindCard(ctx: CanvasRenderingContext2D, d: Rewind, period: string, format: ImageFormat = 'story', colors: Partial<Colors> = {}): void {
  const c = { ...DEFAULT, ...colors };
  const { w, h } = IMAGE_SIZE[format];
  ctx.fillStyle = c.void;
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w, h, w * 0.15, h * 0.12, w * 0.85, c.main, 0.24);
  glow(ctx, w, h, w * 0.9, h * 0.92, w * 0.85, c.accent, 0.16);
  ctx.textBaseline = 'alphabetic';
  if (format === 'post') drawPost(ctx, d, period, c); else drawStory(ctx, d, period, c);
}

/** As cores do app agora (as da academia, quando houver). */
function liveColors(): Partial<Colors> {
  const css = getComputedStyle(document.documentElement);
  const out: Partial<Colors> = {};
  const main = css.getPropertyValue('--lime').trim();
  const accent = css.getPropertyValue('--violet-light').trim();
  if (main) out.main = main;
  if (accent) out.accent = accent;
  return out;
}

/** PNG do card no formato pedido, ou null quando o navegador não desenha (sem canvas). */
export async function rewindImage(d: Rewind, period: string, format: ImageFormat = 'story'): Promise<File | null> {
  const { w, h } = IMAGE_SIZE[format];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  await document.fonts?.ready;
  drawRewindCard(ctx, d, period, format, liveColors());
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return blob ? new File([blob], rewindFileName(period, format), { type: 'image/png' }) : null;
}
