import type { SVGProps } from 'react';
import type { Gear } from './gear';
import './gear-art.css';

/*
 * Desenhos de equipamento em traço (estilo aramado), na cor da academia.
 * Cada traço tem pathLength=1 para o desenho "se traçar" na entrada (gear-art--draw).
 * Sem fotos: são vetores, leves e nítidos em qualquer tela.
 */
type Shape = { faint?: boolean; accent?: boolean };
const cls = ({ faint, accent }: Shape) => `ga${faint ? ' ga--faint' : ''}${accent ? ' ga--accent' : ''}`;
const L = ({ faint, accent, ...p }: SVGProps<SVGLineElement> & Shape) => <line pathLength={1} className={cls({ faint, accent })} {...p} />;
const E = ({ faint, accent, ...p }: SVGProps<SVGEllipseElement> & Shape) => <ellipse pathLength={1} className={cls({ faint, accent })} {...p} />;
const P = ({ faint, accent, ...p }: SVGProps<SVGPathElement> & Shape) => <path pathLength={1} className={cls({ faint, accent })} {...p} />;
const G = ({ faint, accent, ...p }: SVGProps<SVGPolygonElement> & Shape) => <polygon pathLength={1} className={cls({ faint, accent })} {...p} />;

/** Anilha vista de lado: duas faces em perspectiva, bordas, aro interno e furo. t é a espessura (negativa: para a esquerda). */
function Disc({ cx, cy, r, t, hub = true }: { cx: number; cy: number; r: number; t: number; hub?: boolean }) {
  const rx = r * 0.28;
  return (
    <g>
      <E cx={cx + t} cy={cy} rx={rx} ry={r} faint />
      <L x1={cx} y1={cy - r} x2={cx + t} y2={cy - r} />
      <L x1={cx} y1={cy + r} x2={cx + t} y2={cy + r} />
      <E cx={cx} cy={cy} rx={rx} ry={r} />
      <E cx={cx} cy={cy} rx={rx * 0.6} ry={r * 0.6} faint />
      {hub && <E cx={cx} cy={cy} rx={2.4} ry={6} accent />}
    </g>
  );
}

function Floor() {
  return (
    <g>
      <E cx={120} cy={150} rx={98} ry={7} faint />
      <L x1={18} y1={157} x2={222} y2={157} faint />
    </g>
  );
}

function Barbell() {
  return (
    <g transform="rotate(-14 120 84)">
      <L x1={10} y1={82} x2={230} y2={82} />
      <L x1={10} y1={86} x2={230} y2={86} />
      {[102, 108, 114, 120, 126, 132, 138].map((x) => <L key={x} x1={x} y1={80} x2={x} y2={88} faint />)}
      <Disc cx={66} cy={84} r={46} t={-9} />
      <Disc cx={52} cy={84} r={46} t={-9} />
      <Disc cx={38} cy={84} r={30} t={-7} />
      <E cx={80} cy={84} rx={3} ry={10} accent />
      <Disc cx={174} cy={84} r={46} t={9} />
      <Disc cx={188} cy={84} r={46} t={9} />
      <Disc cx={202} cy={84} r={30} t={7} />
      <E cx={160} cy={84} rx={3} ry={10} accent />
    </g>
  );
}

function Dumbbell() {
  return (
    <g transform="rotate(-18 120 84)">
      <L x1={84} y1={81} x2={156} y2={81} />
      <L x1={84} y1={87} x2={156} y2={87} />
      {[104, 112, 120, 128, 136].map((x) => <L key={x} x1={x} y1={79} x2={x} y2={89} faint />)}
      <Disc cx={82} cy={84} r={32} t={-10} />
      <Disc cx={68} cy={84} r={32} t={-10} />
      <Disc cx={54} cy={84} r={22} t={-6} hub={false} />
      <Disc cx={158} cy={84} r={32} t={10} />
      <Disc cx={172} cy={84} r={32} t={10} />
      <Disc cx={186} cy={84} r={22} t={6} hub={false} />
    </g>
  );
}

function Kettlebell() {
  return (
    <g>
      <P d="M92 80 C88 34, 152 34, 148 80" />
      <P d="M102 78 C100 48, 140 48, 138 78" faint />
      <P d="M84 96 C84 62, 156 62, 156 96 C156 124, 140 136, 120 136 C100 136, 84 124, 84 96 Z" />
      <E cx={120} cy={96} rx={36} ry={9} faint />
      <E cx={120} cy={134} rx={22} ry={5} />
      <P d="M98 84 C104 76, 114 74, 122 74" accent />
    </g>
  );
}

function Cable() {
  const stack = [104, 110, 116, 122, 128, 134, 140, 146];
  return (
    <g>
      <L x1={160} y1={14} x2={160} y2={150} />
      <L x1={204} y1={14} x2={204} y2={150} />
      <L x1={154} y1={14} x2={210} y2={14} />
      <L x1={148} y1={150} x2={216} y2={150} />
      <E cx={182} cy={24} rx={8} ry={8} />
      <E cx={182} cy={24} rx={2} ry={2} accent />
      <L x1={172} y1={32} x2={172} y2={104} faint />
      <L x1={192} y1={32} x2={192} y2={104} faint />
      {stack.map((y) => <L key={y} x1={168} y1={y} x2={196} y2={y} faint={y !== 104} />)}
      <L x1={168} y1={104} x2={168} y2={146} />
      <L x1={196} y1={104} x2={196} y2={146} />
      <L x1={182} y1={32} x2={182} y2={104} accent />
      <L x1={174} y1={26} x2={76} y2={92} accent />
      <G points="60,92 92,92 84,114 68,114" />
      <L x1={68} y1={104} x2={84} y2={104} faint />
    </g>
  );
}

function Machine() {
  const stack = [70, 76, 82, 88, 94, 100, 106, 112, 118];
  return (
    <g>
      <G points="40,140 170,140 200,124 70,124" faint />
      <L x1={150} y1={124} x2={150} y2={30} />
      <L x1={158} y1={124} x2={158} y2={30} />
      <L x1={146} y1={30} x2={162} y2={30} />
      <G points="70,104 120,104 132,96 82,96" />
      <L x1={70} y1={104} x2={70} y2={110} />
      <L x1={120} y1={104} x2={120} y2={110} />
      <L x1={70} y1={110} x2={120} y2={110} />
      <L x1={98} y1={110} x2={98} y2={132} />
      <G points="118,96 130,96 118,40 106,40" />
      <P d="M152 40 Q112 38 74 60" accent />
      <P d="M152 48 Q114 48 78 70" />
      <L x1={72} y1={54} x2={72} y2={68} />
      <L x1={76} y1={62} x2={76} y2={76} faint />
      {stack.map((y) => <L key={y} x1={166} y1={y} x2={192} y2={y} faint={y !== 70} />)}
      <L x1={166} y1={70} x2={166} y2={118} />
      <L x1={192} y1={70} x2={192} y2={118} />
      <L x1={158} y1={34} x2={179} y2={70} faint />
    </g>
  );
}

function Bodyweight() {
  return (
    <g>
      <L x1={52} y1={20} x2={52} y2={150} />
      <L x1={188} y1={20} x2={188} y2={150} />
      <L x1={44} y1={18} x2={196} y2={18} />
      <L x1={44} y1={23} x2={196} y2={23} />
      <L x1={36} y1={150} x2={70} y2={150} />
      <L x1={170} y1={150} x2={204} y2={150} />
      <L x1={52} y1={60} x2={30} y2={150} faint />
      <L x1={188} y1={60} x2={210} y2={150} faint />
      <L x1={104} y1={23} x2={104} y2={90} accent />
      <L x1={136} y1={23} x2={136} y2={90} accent />
      <E cx={104} cy={104} rx={11} ry={14} />
      <E cx={104} cy={104} rx={7} ry={10} faint />
      <E cx={136} cy={104} rx={11} ry={14} />
      <E cx={136} cy={104} rx={7} ry={10} faint />
    </g>
  );
}

function Plate() {
  return (
    <g>
      <Disc cx={108} cy={86} r={58} t={16} />
      <E cx={108} cy={86} rx={8} ry={18} faint />
      <Disc cx={176} cy={112} r={34} t={10} />
    </g>
  );
}

const ART: Record<Gear, () => React.JSX.Element> = {
  barbell: Barbell, dumbbell: Dumbbell, cable: Cable, machine: Machine, bodyweight: Bodyweight, kettlebell: Kettlebell, plate: Plate,
};

/** Ilustração do equipamento. draw: traça na entrada (uma vez). */
export function GearArt({ gear, draw = false, className = '' }: { gear: Gear; draw?: boolean; className?: string }) {
  const Art = ART[gear];
  return (
    <svg className={`gear-art${draw ? ' gear-art--draw' : ''} ${className}`} viewBox="0 0 240 160" aria-hidden="true" focusable="false" data-gear={gear}>
      <Floor />
      <Art />
    </svg>
  );
}
