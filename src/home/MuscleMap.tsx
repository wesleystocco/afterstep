/**
 * Corpo de frente com os músculos do treino de hoje acesos.
 * Na entrada da HOME as regiões acendem uma depois da outra (o único momento coreografado da tela).
 */
type Shape = { cx: number; cy: number; rx: number; ry: number; rot?: number };
const pair = (cx: number, cy: number, rx: number, ry: number, rot = 0): Shape[] => [
  { cx, cy, rx, ry, rot }, { cx: 120 - cx, cy, rx, ry, rot: -rot },
];

const REGIONS: Record<string, Shape[]> = {
  Ombros: pair(35, 58, 9, 8),
  Peito: pair(49, 71, 12, 8.5),
  Costas: pair(38, 90, 5.5, 14, 8),
  Bíceps: pair(29, 85, 4.6, 10.5, 10),
  Tríceps: pair(24, 81, 3.4, 10, 10),
  Core: [{ cx: 60, cy: 97, rx: 9, ry: 16 }],
  Glúteos: pair(51, 124, 10, 7),
  Pernas: pair(50, 151, 9.5, 21, 4),
  Posterior: pair(47, 176, 6, 8, 4),
  Panturrilha: pair(49, 206, 5.5, 13, 2),
};

const BODY =
  'M60 34c-6 0-9 4-9 8l1 6c-7 2-15 3-20 8-4 4-6 12-8 22l-5 30c-1 6 0 10 3 12l3-1 4-26 4-16 2 14c1 6-1 14-3 22l-2 14' +
  'c4 30 6 52 8 74 1 12 1 22 2 30h9l2-30 4-40 5-20 5 20 4 40 2 30h9c1-8 1-18 2-30 2-22 4-44 8-74l-2-14c-2-8-4-16-3-22l2-14 4 16 4 26 3 1' +
  'c3-2 4-6 3-12l-5-30c-2-10-4-18-8-22-5-5-13-6-20-8l1-6c0-4-3-8-9-8z';

export const ALL_MUSCLES = Object.keys(REGIONS);

/** "Costas e Bíceps", "Peito, Ombros e Tríceps". */
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
}

export function MuscleMap({ muscles }: { muscles: string[] }) {
  const on = new Set(muscles);
  const known = muscles.filter((m) => REGIONS[m]);
  return (
    <svg className="muscles" viewBox="0 0 120 240" role="img" aria-label={`Músculos de hoje: ${joinPt(known)}`}>
      <defs>
        <radialGradient id="mm-glow" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#B7F34D" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#B7F34D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="110" rx="58" ry="110" fill="url(#mm-glow)" className="muscles__aura" />
      <circle cx="60" cy="20" r="11" className="muscles__body" />
      <path d={BODY} className="muscles__body" />
      {ALL_MUSCLES.map((m) => {
        const order = known.indexOf(m);
        return (
          <g key={m} className={on.has(m) ? 'muscles__on' : 'muscles__off'} style={order >= 0 ? { animationDelay: `${260 + order * 160}ms` } : undefined}>
            {REGIONS[m].map((s, i) => (
              <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
