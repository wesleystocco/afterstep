import type { Focus, Rewind } from './rewind';

/**
 * Imagem do Rewind para compartilhar (formato de story, 1080 × 1920), desenhada no aparelho.
 * Nada vem da internet: fundo, cores e fontes são os do próprio app.
 */
const W = 1080;
const H = 1920;
const C = { void: '#090a0c', chalk: '#f3f4f5', muted: '#a5a9b0', lime: '#b7f34d', cyan: '#48c9de', orange: '#ff9c55', violet: '#c3b0ff' };
const POSTER = "'Big Shoulders Display Variable', 'Arial Narrow', sans-serif";
const BODY = "'Inter Variable', system-ui, sans-serif";
const int = new Intl.NumberFormat('pt-BR');

const FOCUS_TITLE: Record<Focus | 'balanced', string> = {
  upper: 'Mês de membros superiores', lower: 'Mês de pernas', core: 'Mês de abdômen', balanced: 'Mês equilibrado',
};
const SEG: Record<Focus, string> = { upper: C.lime, lower: C.cyan, core: C.violet };

export interface Stat { value: string; label: string }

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

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

/** Texto que encolhe até caber na largura. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number) {
  let s = size;
  ctx.font = font(s);
  while (s > 24 && ctx.measureText(text).width > max) ctx.font = font((s -= 4));
}

export function drawRewindCard(ctx: CanvasRenderingContext2D, d: Rewind, monthName: string): void {
  const pad = 96;
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, 160, 220, 900, C.lime, 0.22);
  glow(ctx, 980, 1780, 900, C.orange, 0.16);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = C.lime;
  ctx.font = `800 44px ${POSTER}`;
  ctx.fillText('AFTERSTEP', pad, 170);
  ctx.fillStyle = C.chalk;
  fit(ctx, `Rewind de ${monthName}`, (s) => `600 ${s}px ${BODY}`, 64, W - pad * 2);
  ctx.fillText(`Rewind de ${monthName}`, pad, 260);

  // O número principal: treinos do mês, em corpo de cartaz.
  ctx.fillStyle = C.lime;
  ctx.font = `900 420px ${POSTER}`;
  ctx.fillText(int.format(d.workouts), pad - 12, 780);
  ctx.fillStyle = C.chalk;
  ctx.font = `800 96px ${POSTER}`;
  ctx.fillText(d.workouts === 1 ? 'TREINO' : 'TREINOS', pad, 890);

  const stats = shareCardStats(d).slice(1);
  const colW = (W - pad * 2) / 3;
  stats.forEach((s, i) => {
    const x = pad + i * colW;
    ctx.fillStyle = C.chalk;
    fit(ctx, s.value, (size) => `900 ${size}px ${POSTER}`, 132, colW - 24);
    ctx.fillText(s.value, x, 1150);
    ctx.fillStyle = C.muted;
    ctx.font = `500 36px ${BODY}`;
    ctx.fillText(s.label, x, 1204);
  });

  let y = 1360;
  if (d.favorite) {
    ctx.fillStyle = C.muted;
    ctx.font = `500 36px ${BODY}`;
    ctx.fillText('Exercício do mês', pad, y);
    ctx.fillStyle = C.chalk;
    fit(ctx, d.favorite.name, (s) => `700 ${s}px ${BODY}`, 72, W - pad * 2);
    ctx.fillText(d.favorite.name, pad, y + 84);
    y += 220;
  }
  if (d.focus) {
    ctx.fillStyle = C.chalk;
    fit(ctx, FOCUS_TITLE[d.focus], (s) => `700 ${s}px ${BODY}`, 56, W - pad * 2);
    ctx.fillText(FOCUS_TITLE[d.focus], pad, y);
    const total = d.split.upper + d.split.lower + d.split.core || 1;
    let x = pad;
    const barW = W - pad * 2;
    for (const k of ['upper', 'lower', 'core'] as const) {
      const w = (d.split[k] / total) * barW;
      if (w <= 0) continue;
      ctx.fillStyle = SEG[k];
      ctx.beginPath();
      ctx.roundRect(x, y + 40, Math.max(w - 8, 4), 36, 18);
      ctx.fill();
      x += w;
    }
  }

  ctx.fillStyle = C.muted;
  ctx.font = `500 32px ${BODY}`;
  ctx.fillText('Treino que se adapta a você.', pad, H - 110);
}

/** PNG do card, ou null quando o navegador não desenha (sem canvas). */
export async function rewindImage(d: Rewind, monthName: string): Promise<File | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  await document.fonts?.ready;
  drawRewindCard(ctx, d, monthName);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  return blob ? new File([blob], `afterstep-rewind-${monthName}.png`, { type: 'image/png' }) : null;
}
