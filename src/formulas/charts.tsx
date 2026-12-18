import type { CSSProperties } from 'react';
import type { Sex } from '../db/types';
import { formatLiters } from '../lib/format';
import {
  BMI_BANDS, FAT_BANDS, gaugeAngle, glasses, GLASS_ML, loadsFor, scalePct, type MacroPart, type Range,
} from './visuals';

/** Desenhos da tela Fórmulas. Cada um é uma figura com o valor dito por extenso para leitor de tela. */

const num = (n: number, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const kcal = (n: number) => `${num(n)} kcal`;
const decimals = (n: number) => (n % 1 ? 1 : 0);
const vars = (v: Record<string, string | number>) => v as CSSProperties;

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const BMI_MIN = 15;
const BMI_MAX = 40;

/** Velocímetro do IMC com as faixas da OMS. */
export function BmiGauge({ value, band, small = false }: { value: number; band: string | null; small?: boolean }) {
  const cx = 100; const cy = 100; const r = 78;
  const angle = gaugeAngle(value, BMI_MIN, BMI_MAX);
  const label = `IMC ${num(value, 1)}${band ? `: ${band}` : ''}. Faixas: abaixo de 18,5, adequado até 24,9, sobrepeso até 29,9, obesidade a partir de 30.`;
  return (
    <figure className={`fchart fchart--gauge${small ? ' fchart--small' : ''}`} role="img" aria-label={label}>
      <svg viewBox="0 0 200 118" aria-hidden="true">
        {BMI_BANDS.map((b) => (
          <path key={b.from} className={`fchart__band fchart__band--${b.tone}`} strokeWidth={16} fill="none"
            d={arc(cx, cy, r, gaugeAngle(b.from, BMI_MIN, BMI_MAX) + 1, gaugeAngle(b.to, BMI_MIN, BMI_MAX) - 1)} />
        ))}
        {!small && [18.5, 25, 30].map((t) => {
          const [x, y] = polar(cx, cy, r + 17, gaugeAngle(t, BMI_MIN, BMI_MAX));
          return <text key={t} x={x} y={y} className="fchart__tick" textAnchor="middle" dominantBaseline="middle">{num(t, t % 1 ? 1 : 0)}</text>;
        })}
        <g className="fchart__needle" style={vars({ '--a': `${angle}deg` })}>
          <line x1={cx} y1={cy} x2={cx} y2={cy - r + 14} />
          <circle cx={cx} cy={cy} r={6} />
        </g>
      </svg>
      <figcaption className="fchart__center">
        <strong>{num(value, 1)}</strong>
        {band && <span>{band}</span>}
      </figcaption>
    </figure>
  );
}

/** Barra do gasto do dia: o que o corpo gasta parado e o que o movimento soma. */
export function EnergyBar({ resting, total }: { resting: number; total: number }) {
  const move = total - resting;
  const pct = (resting / total) * 100;
  return (
    <figure className="fchart fchart--energy" role="img"
      aria-label={`Em repouso ${kcal(resting)}, com o movimento mais ${kcal(move)}: ${kcal(total)} por dia.`}>
      <div className="fchart__stack" aria-hidden="true">
        <span className="fchart__seg fchart__seg--rest" style={{ width: `${pct}%` }} />
        <span className="fchart__seg fchart__seg--move" style={{ width: `${100 - pct}%` }} />
      </div>
      <div className="fchart__legend" aria-hidden="true">
        <span><i className="fchart__dot fchart__dot--rest" />Repouso <b>{kcal(resting)}</b></span>
        <span><i className="fchart__dot fchart__dot--move" />Movimento <b>+{kcal(move)}</b></span>
      </div>
    </figure>
  );
}

export interface Targets { lose: number; keep: number; gain: number }
export const TARGETS = [['lose', 'Emagrecer', 'emagrecer'], ['keep', 'Manter', 'manter'], ['gain', 'Ganhar massa', 'ganhar massa']] as const;

/** Três barras de calorias com o gasto em repouso marcado. */
export function CalorieBars({ targets, resting }: { targets: Targets; resting: number }) {
  const top = targets.gain * 1.18; // folga em cima para o número da barra mais alta
  const h = (v: number) => `${(v / top) * 100}%`;
  return (
    <figure className="fchart fchart--bars" role="img"
      aria-label={`${TARGETS.map(([k, , what]) => `${what} ${kcal(targets[k])}`).join(', ').replace(/^./, (c) => c.toUpperCase())}. Em repouso: ${kcal(resting)}.`}>
      <div className="fchart__plot" aria-hidden="true">
        <span className="fchart__floor" style={{ bottom: h(resting) }} />
        {TARGETS.map(([k], i) => (
          <div key={k} className={`fchart__col fchart__col--${k}`} style={vars({ '--h': h(targets[k]), '--i': i })}>
            <span className="fchart__bar" />
            <b>{num(targets[k])}</b>
          </div>
        ))}
      </div>
      <div className="fchart__names" aria-hidden="true">{TARGETS.map(([k, title]) => <small key={k}>{title}</small>)}</div>
      <p className="fchart__floor-note" aria-hidden="true"><i />Gasto em repouso: {kcal(resting)}. Nenhuma meta fica abaixo dele.</p>
    </figure>
  );
}

/** Anel com a divisão das calorias em proteína, carboidrato e gordura. */
export function MacroRing({ parts, total }: { parts: MacroPart[]; total: number }) {
  const r = 52; const c = 2 * Math.PI * r;
  let start = 0;
  return (
    <figure className="fchart fchart--macro" role="img"
      aria-label={`${parts.map((p) => `${p.label} ${num(p.grams)} g (${p.pct}%)`).join(', ')}, em ${kcal(total)}.`}>
      <div className="fchart__ring" aria-hidden="true">
        <svg viewBox="0 0 132 132">
          <circle cx={66} cy={66} r={r} className="fchart__ring-track" strokeWidth={14} fill="none" />
          {parts.map((p) => {
            const len = (p.pct / 100) * c;
            const el = (
              <circle key={p.key} cx={66} cy={66} r={r} fill="none" strokeWidth={14}
                className={`fchart__ring-part fchart__ring-part--${p.key}`}
                strokeDasharray={`${Math.max(len - 3, 0)} ${c}`} strokeDashoffset={-start}
                transform="rotate(-90 66 66)" />
            );
            start += len;
            return el;
          })}
        </svg>
        <span className="fchart__ring-text"><strong>{num(total)}</strong><small>kcal</small></span>
      </div>
      <ul className="fchart__macros" aria-hidden="true">
        {parts.map((p) => (
          <li key={p.key}><i className={`fchart__dot fchart__dot--${p.key}`} /><span>{p.label}<small>{p.pct}% das kcal</small></span><b>{num(p.grams)} g</b></li>
        ))}
      </ul>
    </figure>
  );
}

/** Copos de 250 ml que enchem, um atrás do outro. */
export function WaterGlasses({ ml }: { ml: number }) {
  const n = glasses(ml);
  const litres = formatLiters(ml);
  return (
    <figure className="fchart fchart--water" role="img" aria-label={`${litres} de água por dia, ${n} copos de ${GLASS_ML} ml`}>
      <div className="fchart__glasses" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <svg key={i} viewBox="0 0 24 30" className="fchart__glass" style={vars({ '--i': i })}>
            <path className="fchart__glass-water" d="M5.6 9 L18.4 9 L17 27 L7 27 Z" />
            <path className="fchart__glass-line" d="M3 3 L21 3 L18.5 28 L5.5 28 Z" fill="none" />
          </svg>
        ))}
      </div>
      <figcaption className="fchart__caption"><strong>{litres}</strong> por dia, {n} copos de {GLASS_ML} ml</figcaption>
    </figure>
  );
}

/** Faixa de 50 a 100% da frequência máxima com as zonas moderada e intensa. */
export function HeartZones({ max, moderate, vigorous }: { max: number; moderate: [number, number]; vigorous: [number, number] }) {
  const lo = Math.round(max * 0.5);
  const at = (bpm: number) => `${scalePct(bpm, lo, max)}%`;
  const width = (a: number, b: number) => `${scalePct(b, lo, max) - scalePct(a, lo, max)}%`;
  return (
    <figure className="fchart fchart--heart" role="img"
      aria-label={`Máxima ${max} bpm. Moderado ${moderate[0]} a ${moderate[1]} bpm, intenso ${vigorous[0]} a ${vigorous[1]} bpm.`}>
      <div className="fchart__track" aria-hidden="true">
        <span className="fchart__zone fchart__zone--moderate" style={{ left: at(moderate[0]), width: width(moderate[0], moderate[1]) }} />
        <span className="fchart__zone fchart__zone--vigorous" style={{ left: at(vigorous[0]), width: width(vigorous[0], vigorous[1]) }} />
      </div>
      <div className="fchart__scale" aria-hidden="true">
        <span style={{ left: '0%' }}>{lo}</span>
        <span style={{ left: at(moderate[0]) }}>{moderate[0]}</span>
        <span style={{ left: at(vigorous[0]) }}>{vigorous[0]}</span>
        <span style={{ left: '100%' }}>{max}</span>
      </div>
      <div className="fchart__legend" aria-hidden="true">
        <span><i className="fchart__dot fchart__dot--moderate" />Moderado: dá para conversar</span>
        <span><i className="fchart__dot fchart__dot--vigorous" />Intenso: só frases curtas</span>
      </div>
    </figure>
  );
}

/** Régua de % de gordura com as faixas de referência e o marcador no valor. */
export function FatScale({ value, sex }: { value: number; sex: Sex }) {
  const bands = FAT_BANDS[sex];
  const min = bands[0].from; const max = bands[bands.length - 1].to;
  const band = bands.find((b) => value >= b.from && value < b.to) ?? (value < min ? bands[0] : bands[bands.length - 1]);
  const w = (b: Range) => `${((b.to - b.from) / (max - min)) * 100}%`;
  return (
    <figure className="fchart fchart--fat" role="img" aria-label={`${num(value, 1)}% de gordura, faixa ${band.label} (referência geral para ${sex === 'feminino' ? 'mulheres' : 'homens'}).`}>
      <div className="fchart__ruler" aria-hidden="true">
        {bands.map((b) => <span key={b.from} className={`fchart__ruler-band fchart__band-bg--${b.tone}${b === band ? ' is-on' : ''}`} style={{ width: w(b) }}><small>{b.label}</small></span>)}
        <span className="fchart__marker" style={{ left: `${scalePct(value, min, max)}%` }} />
      </div>
      <figcaption className="fchart__caption"><strong>{num(value, 1)}%</strong> de gordura · faixa {band.label}</figcaption>
    </figure>
  );
}

/** Cargas de 100 a 60% da máxima, com as repetições típicas de cada uma. */
export function LoadBars({ oneRm }: { oneRm: number }) {
  const rows = loadsFor(oneRm);
  return (
    <figure className="fchart fchart--loads" role="img"
      aria-label={rows.map((r) => `${r.pct}%: ${num(r.kg, decimals(r.kg))} kg, ${r.reps} ${r.reps === '1' ? 'repetição' : 'repetições'}`).join('; ')}>
      <ul aria-hidden="true">
        {rows.map((r, i) => (
          <li key={r.pct}>
            <span className="fchart__pct">{r.pct}%</span>
            <span className="fchart__load-track"><span className="fchart__load" style={{ width: `${r.pct}%`, ...vars({ '--i': i }) }} /></span>
            <b>{num(r.kg, decimals(r.kg))} kg</b>
            <small>{r.reps === '1' ? '1 rep' : `${r.reps} reps`}</small>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Linha do peso de hoje até a meta: o ritmo desacelera no fim, como costuma acontecer. */
export function GoalLine({ kg, target, weeks, date }: { kg: number; target: number; weeks: number; date: Date }) {
  const up = target > kg;
  const y0 = up ? 82 : 18; const y1 = up ? 18 : 82;
  const when = date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
  return (
    <figure className="fchart fchart--goal" role="img"
      aria-label={`De ${num(kg, decimals(kg))} kg hoje a ${num(target, decimals(target))} kg em ${weeks} semanas, por volta de ${when}.`}>
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        <line x1={0} x2={300} y1={y1} y2={y1} className="fchart__goal-target" />
        <path className="fchart__goal-line" d={`M 8 ${y0} C 120 ${y1 + (y0 - y1) * 0.15}, 200 ${y1}, 292 ${y1}`} fill="none" />
        <circle cx={8} cy={y0} r={5} className="fchart__goal-dot" />
        <circle cx={292} cy={y1} r={6} className="fchart__goal-dot fchart__goal-dot--end" />
      </svg>
      <div className="fchart__goal-labels" aria-hidden="true">
        <span><b>{num(kg, decimals(kg))} kg</b><small>hoje</small></span>
        <span><b>{num(target, decimals(target))} kg</b><small>{when}</small></span>
      </div>
    </figure>
  );
}
