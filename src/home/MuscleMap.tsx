/**
 * Corpo de frente e de costas, lado a lado, com os músculos do treino de hoje acesos.
 * Proporção de 8 cabeças (cabeça ~22 de 220 de altura); cada músculo aparece na vista em que é visto.
 * Na entrada da HOME as regiões acendem uma depois da outra (o único momento coreografado da tela).
 */
type Pt = [number, number];

/** Curva fechada e suave passando pelos pontos (Catmull-Rom convertida em Bézier). */
function smooth(pts: Pt[]): string {
  const n = pts.length;
  const at = (i: number) => pts[(i + n) % n];
  const f = (v: number) => Math.round(v * 10) / 10;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}

const mirror = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [100 - x, y]);
/** O lado direito desenhado e o esquerdo espelhado. */
const both = (pts: Pt[]) => [smooth(pts), smooth(mirror(pts))];

/** Tronco: metade direita do pescoço até o meio das pernas; a outra metade é espelhada. */
const TORSO_RIGHT: Pt[] = [[50, 31], [56, 32], [63, 35], [70, 38], [74, 43], [74, 51], [71, 59], [69, 69], [67, 80], [65, 90], [67, 100], [70, 110], [68, 117], [60, 121], [50, 123]];
const TORSO = smooth([...TORSO_RIGHT, ...mirror(TORSO_RIGHT.slice(1, -1)).reverse()]);

const BODY = [
  TORSO,
  ...both([[72, 38], [78, 42], [80, 52], [81, 64], [80, 78], [76, 80], [73, 68], [71, 54]]), // braço
  ...both([[76, 78], [81, 79], [84, 92], [85, 104], [84, 114], [80, 115], [78, 104], [75, 90]]), // antebraço
  ...both([[51, 118], [60, 112], [69, 112], [71, 124], [69, 140], [66, 156], [63, 165], [56, 165], [54, 150], [52, 132]]), // coxa
  ...both([[55, 162], [64, 162], [66, 174], [65, 190], [62, 204], [57, 205], [55, 190], [54, 176]]), // perna
];

type View = 'frente' | 'costas';
const DELTOID: Pt[] = [[68, 38], [74, 40], [78, 46], [78, 54], [74, 55], [70, 48]];

const MUSCLES: Record<View, [string, string[]][]> = {
  frente: [
    ['Ombros', both(DELTOID)],
    ['Peito', both([[51, 41], [60, 40], [69, 42], [71, 50], [67, 58], [58, 60], [51, 57]])],
    ['Bíceps', both([[73, 57], [78, 56], [80, 64], [79, 74], [76, 77], [73, 70], [72, 62]])],
    ['Core', [smooth([[44, 64], [56, 64], [57, 80], [56, 96], [50, 100], [44, 96], [43, 80]])]],
    ['Pernas', both([[55, 122], [63, 117], [69, 120], [69, 134], [66, 150], [62, 160], [57, 158], [55, 144], [54, 132]])],
  ],
  costas: [
    ['Ombros', both(DELTOID)],
    ['Costas', both([[51, 34], [60, 36], [69, 41], [68, 50], [66, 62], [63, 76], [57, 86], [51, 88]])],
    ['Tríceps', both([[72, 46], [77, 46], [80, 56], [80, 70], [77, 76], [74, 70], [72, 58]])],
    ['Glúteos', both([[51, 104], [60, 102], [68, 106], [69, 115], [64, 122], [55, 122], [51, 117]])],
    ['Posterior', both([[54, 126], [62, 124], [68, 128], [67, 144], [63, 158], [58, 158], [55, 146]])],
    ['Panturrilha', both([[56, 166], [63, 165], [66, 176], [64, 190], [60, 194], [56, 188], [55, 176]])],
  ],
};

export const ALL_MUSCLES = [...new Set(Object.values(MUSCLES).flatMap((v) => v.map(([m]) => m)))];

/** "Costas e Bíceps", "Peito, Ombros e Tríceps". */
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;
}

function Figure({ view, x, on, known }: { view: View; x: number; on: Set<string>; known: string[] }) {
  return (
    <g data-view={view} transform={`translate(${x} 0)`}>
      <ellipse cx="50" cy="112" rx="48" ry="108" fill="url(#mm-glow)" className="muscles__aura" />
      {/* Opacidade no grupo: as peças se sobrepõem sem deixar emenda mais clara. */}
      <g className="muscles__body">
        <ellipse cx="50" cy="15" rx="8.5" ry="11" />
        <rect x="45.5" y="22" width="9" height="12" rx="3" />
        {BODY.map((d, i) => <path key={i} d={d} />)}
        <ellipse cx="17.5" cy="121" rx="3.4" ry="6" />
        <ellipse cx="82.5" cy="121" rx="3.4" ry="6" />
        <ellipse cx="41" cy="209" rx="5" ry="3" />
        <ellipse cx="59" cy="209" rx="5" ry="3" />
      </g>
      {view === 'costas' && <path d="M50 36V100" className="muscles__line" />}
      {MUSCLES[view].map(([m, shapes]) => {
        const order = known.indexOf(m);
        return (
          <g key={m} data-muscle={m} className={on.has(m) ? 'muscles__on' : 'muscles__off'}
            style={order >= 0 ? { animationDelay: `${260 + order * 160}ms` } : undefined}>
            {shapes.map((d, i) => <path key={i} d={d} />)}
          </g>
        );
      })}
    </g>
  );
}

export function MuscleMap({ muscles }: { muscles: string[] }) {
  const on = new Set(muscles);
  const known = muscles.filter((m) => ALL_MUSCLES.includes(m));
  return (
    <svg className="muscles" viewBox="0 0 206 222" role="img" aria-label={`Músculos de hoje: ${joinPt(known)}`}>
      <defs>
        <radialGradient id="mm-glow" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#B7F34D" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#B7F34D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Figure view="frente" x={0} on={on} known={known} />
      <Figure view="costas" x={106} on={on} known={known} />
    </svg>
  );
}
