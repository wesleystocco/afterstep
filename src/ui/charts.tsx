import { useId } from 'react';
import './charts.css';

/** Pontos da linha: valores espalhados na largura; o menor embaixo, o maior em cima. */
export function linePoints(values: number[], width: number, height: number, pad = 6): Array<[number, number]> {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const innerH = height - pad * 2;
  const y = (v: number) => (max === min ? height / 2 : pad + innerH - ((v - min) / (max - min)) * innerH);
  if (values.length === 1) return [[width / 2, y(values[0])]];
  return values.map((v, i) => [(i / (values.length - 1)) * width, y(v)]);
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Gráfico de linha em SVG: área com degradê, linha que se desenha e ponto final que pulsa. */
export function LineChart({
  values, ariaLabel, color = 'var(--lime)', height = 120,
}: { values: number[]; ariaLabel: string; color?: string; height?: number }) {
  const id = useId().replace(/:/g, '');
  const W = 330;
  const pts = linePoints(values, W, height, 14);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`).join('');
  const area = pts.length > 1 ? `${line}L${W} ${height}L0 ${height}Z` : '';
  const last = pts[pts.length - 1];
  return (
    <svg className="linechart" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel} preserveAspectRatio="none" style={{ ['--chart' as string]: color }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.2, 0.5, 0.8].map((f) => <path key={f} d={`M0 ${height * f}H${W}`} className="linechart__grid" />)}
      {area && <path d={area} fill={`url(#g${id})`} className="linechart__area" />}
      {pts.length > 1 && <path d={line} className="linechart__line" vectorEffect="non-scaling-stroke" />}
      {last && <path d={`M${last[0]} ${last[1]}h0`} className="linechart__dot" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

/** Barras com a última (agora) acesa; crescem ao aparecer. */
export function BarChart({ values, ariaLabel, color = 'var(--cyan)' }: { values: number[]; ariaLabel: string; color?: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="bars" role="img" aria-label={ariaLabel} style={{ ['--chart' as string]: color }}>
      {values.map((v, i) => (
        <span
          key={i} className={`bars__bar${i === values.length - 1 ? ' is-now' : ''}`}
          style={{ height: `${Math.max(6, (v / max) * 100)}%`, animationDelay: `${i * 60}ms` }}
        />
      ))}
    </div>
  );
}
