import { useId } from 'react';
import { dayLabel, dec } from './body';

const W = 320;
const H = 140;
const PAD = { top: 12, right: 46, bottom: 8, left: 6 };

const dayMs = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
};

/**
 * Peso no tempo: o eixo X respeita os dias de verdade (uma semana sem pesar vira um trecho maior),
 * com o maior e o menor peso à direita e a primeira e a última data embaixo.
 */
export function WeightChart({ points, label }: { points: Array<{ day: string; kg: number }>; label: string }) {
  const id = useId().replace(/:/g, '');
  if (points.length === 0) return null;
  const kgs = points.map((p) => p.kg);
  const min = Math.min(...kgs);
  const max = Math.max(...kgs);
  // Pelo menos 1 kg de altura, para 100 g não parecerem um abismo.
  const span = Math.max(1, max - min);
  const lo = min - (span - (max - min)) / 2;
  const t0 = dayMs(points[0].day);
  const t1 = dayMs(points[points.length - 1].day);
  const x = (day: string) => PAD.left + (t1 === t0 ? (W - PAD.left - PAD.right) / 2 : ((dayMs(day) - t0) / (t1 - t0)) * (W - PAD.left - PAD.right));
  const y = (kg: number) => PAD.top + (1 - (kg - lo) / span) * (H - PAD.top - PAD.bottom);
  const xy = points.map((p) => [x(p.day), y(p.kg)] as const);
  const line = xy.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('');
  const base = H - PAD.bottom;
  const area = xy.length > 1 ? `${line}L${xy[xy.length - 1][0].toFixed(1)} ${base}L${xy[0][0].toFixed(1)} ${base}Z` : '';
  const aria = `${label}: ${points.length} ${points.length === 1 ? 'pesagem' : 'pesagens'}, de ${dec(min)} a ${dec(max)} kg`;

  // Rótulos em HTML por cima do desenho: o texto fica no mesmo tamanho no celular e no computador.
  const at = (px: number, py: number) => ({ left: `${(px / W) * 100}%`, top: `${(py / H) * 100}%` });
  return (
    <div className="weightchart" role="img" aria-label={aria}>
      <div className="weightchart__plot">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--violet-light)" stopOpacity="0.32" />
            <stop offset="1" stopColor="var(--violet-light)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`M${PAD.left} ${y(max)}H${W - PAD.right}`} className="weightchart__grid" />
        <path d={`M${PAD.left} ${y(min)}H${W - PAD.right}`} className="weightchart__grid" />
        {area && <path d={area} fill={`url(#w${id})`} />}
        {xy.length > 1 && <path d={line} className="weightchart__line" />}
        {xy.map(([a, b], i) => (
          <circle key={points[i].day} cx={a} cy={b} r={i === xy.length - 1 ? 4.5 : 2.5}
            className={i === xy.length - 1 ? 'weightchart__dot weightchart__dot--now' : 'weightchart__dot'} />
        ))}
      </svg>
      <span className="weightchart__tick weightchart__tick--y" style={at(W - PAD.right + 10, y(max))}>{dec(max)}</span>
      {max !== min && <span className="weightchart__tick weightchart__tick--y" style={at(W - PAD.right + 10, y(min))}>{dec(min)}</span>}
      <span className="weightchart__tick weightchart__tick--x" style={at(PAD.left, H)}>{dayLabel(points[0].day)}</span>
      {points.length > 1 && <span className="weightchart__tick weightchart__tick--x weightchart__tick--end" style={at(W - PAD.right, H)}>{dayLabel(points[points.length - 1].day)}</span>}
      </div>
    </div>
  );
}
