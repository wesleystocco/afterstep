import { Link } from 'react-router-dom';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';

/** Chamada para Montar meu treino: um pedaço da rede, em verde-limão. */
export function PlanCta({ text = 'A semana inteira a partir do seu corpo, objetivo e tempo' }: { text?: string }) {
  return (
    <Link to="/treino/montar" className="plain-link plan-cta-link">
      <GlassCard className="plan-cta">
        <span className="plan-cta__art" aria-hidden="true">
          <svg viewBox="0 0 64 40">
            {[[8, 8], [8, 20], [8, 32], [32, 12], [32, 28], [56, 20]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" />)}
            <path d="M8 8 32 12 M8 8 32 28 M8 20 32 12 M8 20 32 28 M8 32 32 12 M8 32 32 28 M32 12 56 20 M32 28 56 20" />
          </svg>
        </span>
        <span className="plan-cta__text">
          <strong>Montar meu treino</strong>
          <span>{text}</span>
        </span>
        <Icon name="chevron-right" size={20} />
      </GlassCard>
    </Link>
  );
}
