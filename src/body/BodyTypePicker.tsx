import type { BodyType } from '../db/types';
import './bodytype.css';

export const BODY_TYPES: Array<{ value: BodyType; title: string; text: string }> = [
  { value: 'gordura', title: 'Com gordura acumulada', text: 'Mais gordura na barriga ou no corpo' },
  { value: 'normal', title: 'Normal', text: 'Sem muita gordura nem músculo aparente' },
  { value: 'definido', title: 'Definido', text: 'Músculos aparecem, pouca gordura' },
  { value: 'atletico', title: 'Atlético', text: 'Ombros largos e bastante músculo' },
];

export const bodyTypeTitle = (t: BodyType) => BODY_TYPES.find((b) => b.value === t)!.title;

/** Larguras (meia largura) de ombro, cintura, quadril, barriga e braço de cada silhueta. */
const SHAPE: Record<BodyType, { s: number; w: number; h: number; b: number; arm: number }> = {
  gordura: { s: 13, w: 14, h: 13, b: 5, arm: 6 },
  normal: { s: 13, w: 10, h: 11, b: 1, arm: 5 },
  definido: { s: 14, w: 8.5, h: 10, b: 0, arm: 5 },
  atletico: { s: 17, w: 9.5, h: 11, b: 0, arm: 7 },
};

export function Silhouette({ type }: { type: BodyType }) {
  const { s, w, h, b, arm } = SHAPE[type];
  const x = (d: number) => 30 + d;
  const torso = [
    `M ${x(-s)} 25`, `Q 30 21 ${x(s)} 25`,
    `C ${x(s)} 36 ${x(w + b)} 44 ${x(w)} 54`, `L ${x(h)} 63`,
    `L ${x(h - 2)} 97`, `L 32 97`, `L 30 68`, `L 28 97`, `L ${x(-h + 2)} 97`, `L ${x(-h)} 63`, `L ${x(-w)} 54`,
    `C ${x(-w - b)} 44 ${x(-s)} 36 ${x(-s)} 25`, 'Z',
  ].join(' ');
  return (
    <svg className="silhouette" viewBox="0 0 60 100" aria-hidden="true">
      <circle cx="30" cy="12" r="7" />
      <line x1={x(-s + 1)} y1="27" x2={x(-s - 4)} y2="60" strokeWidth={arm} />
      <line x1={x(s - 1)} y1="27" x2={x(s + 4)} y2="60" strokeWidth={arm} />
      <path d={torso} />
      {(type === 'definido' || type === 'atletico') && (
        <g className="silhouette__lines">
          <path d="M 30 32 L 30 52" />
          <path d={`M ${x(-4)} 40 L ${x(4)} 40 M ${x(-4)} 46 L ${x(4)} 46`} />
          <path d={`M ${x(-s + 2)} 29 Q ${x(-5)} 34 30 31 Q ${x(5)} 34 ${x(s - 2)} 29`} />
        </g>
      )}
    </svg>
  );
}

export function BodyTypePicker({ value, onChange }: { value: BodyType | null; onChange: (t: BodyType) => void }) {
  return (
    <div className="bodytype" role="radiogroup" aria-label="Seu físico">
      {BODY_TYPES.map((t) => (
        <button key={t.value} type="button" role="radio" aria-checked={value === t.value}
          className={`bodytype__card${value === t.value ? ' bodytype__card--on' : ''}`} onClick={() => onChange(t.value)}>
          <Silhouette type={t.value} />
          <strong>{t.title}</strong>
          <span>{t.text}</span>
        </button>
      ))}
    </div>
  );
}
