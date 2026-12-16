import { useEffect, useState } from 'react';

const STEPS = ['Lendo suas respostas', 'Escolhendo a divisão da semana', 'Distribuindo os exercícios'];
const HIDDEN = 6;
const W = 400;
const COL = { in: 112, mid: 200, out: 288 };

const spread = (n: number, top: number, bottom: number) =>
  Array.from({ length: n }, (_, i) => (n === 1 ? (top + bottom) / 2 : top + ((bottom - top) * i) / (n - 1)));

/**
 * Ilustração da montagem: respostas à esquerda, uma camada do meio e as fichas à direita.
 * Pulsos correm pelas ligações e as colunas acendem em sequência. É só desenho: o plano vem das regras.
 */
export function NeuralNet({ inputs, outputs, durationMs }: { inputs: string[]; outputs: string[]; durationMs: number }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (durationMs <= 0) return;
    const timers = [1, 2].map((k) => window.setTimeout(() => setStep(k), (durationMs / 3) * k));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [durationMs]);

  const H = Math.max(240, Math.max(inputs.length, outputs.length) * 46 + 40);
  const yIn = spread(inputs.length, 34, H - 34);
  const yMid = spread(HIDDEN, 24, H - 24);
  const yOut = spread(outputs.length, 40, H - 40);
  const edges: Array<{ x1: number; y1: number; x2: number; y2: number; layer: 0 | 1; k: number }> = [];
  yIn.forEach((a, i) => yMid.forEach((b, j) => edges.push({ x1: COL.in, y1: a, x2: COL.mid, y2: b, layer: 0, k: i * HIDDEN + j })));
  yMid.forEach((a, i) => yOut.forEach((b, j) => edges.push({ x1: COL.mid, y1: a, x2: COL.out, y2: b, layer: 1, k: i * outputs.length + j })));
  const unit = durationMs / 1000;
  /** Momento em que cada ponto acende, como variável CSS (as bolinhas e o halo leem a mesma). */
  const lit = (at: number) => ({ ['--nn-at' as string]: `${(unit * at).toFixed(3)}s` });

  return (
    <figure className="nn" style={{ ['--nn-t' as string]: `${unit}s` }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Montando o plano a partir das suas respostas">
        <defs>
          <radialGradient id="nn-glow">
            <stop offset="0%" stopColor="#B7F34D" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#B7F34D" stopOpacity="0" />
          </radialGradient>
        </defs>
        {edges.map((e) => (
          <g key={`${e.layer}-${e.k}`}>
            <line className="nn__edge" x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} />
            <line className={`nn__pulse nn__pulse--${e.layer}`} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2}
              style={{ animationDelay: `${(unit * ((e.layer === 0 ? 0.05 : 0.38) + ((e.k * 37) % 23) / 100)).toFixed(3)}s` }} />
          </g>
        ))}
        {yIn.map((y, i) => (
          <g key={`in-${i}`} className="nn__node nn__node--in" style={lit(i * 0.04)}>
            <circle cx={COL.in} cy={y} r="14" fill="url(#nn-glow)" className="nn__halo" />
            <circle cx={COL.in} cy={y} r="6" />
            <text x={COL.in - 14} y={y + 4} textAnchor="end">{inputs[i]}</text>
          </g>
        ))}
        {yMid.map((y, i) => (
          <g key={`mid-${i}`} className="nn__node nn__node--mid" style={lit(0.3 + i * 0.04)}>
            <circle cx={COL.mid} cy={y} r="14" fill="url(#nn-glow)" className="nn__halo" />
            <circle cx={COL.mid} cy={y} r="5" />
          </g>
        ))}
        {yOut.map((y, i) => (
          <g key={`out-${i}`} className="nn__node nn__node--out" style={lit(0.62 + i * 0.05)}>
            <circle cx={COL.out} cy={y} r="16" fill="url(#nn-glow)" className="nn__halo" />
            <circle cx={COL.out} cy={y} r="7" />
            <text x={COL.out + 16} y={y + 4}>{outputs[i]}</text>
          </g>
        ))}
      </svg>
      <figcaption role="status" aria-live="polite">{STEPS[step]}…</figcaption>
    </figure>
  );
}
