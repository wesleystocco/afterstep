import { Link } from 'react-router-dom';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { dismissPlanReview } from './review';

/** Depois de 4 semanas com o plano montado por regras: refazer com o corpo e o tempo de agora. */
export function PlanReviewCard() {
  return (
    <section aria-labelledby="plan-review-title">
      <GlassCard className="home__card plan-review">
        <span className="plan-cta__art" aria-hidden="true">
          <svg viewBox="0 0 64 40">
            {[[8, 8], [8, 20], [8, 32], [32, 12], [32, 28], [56, 20]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" />)}
            <path d="M8 8 32 12 M8 8 32 28 M8 20 32 12 M8 20 32 28 M8 32 32 12 M8 32 32 28 M32 12 56 20 M32 28 56 20" />
          </svg>
        </span>
        <div className="plan-review__text">
          <h2 id="plan-review-title">4 semanas de plano</h2>
          <p>Seu corpo e sua rotina mudaram? Refaça para a semana acompanhar.</p>
        </div>
        <div className="plan-review__actions">
          <Link to="/treino/montar" className="btn btn--primary plan-review__go">
            Refazer o plano
            <Icon name="chevron-right" size={18} />
          </Link>
          <button type="button" className="plan-review__later" onClick={() => void dismissPlanReview()}>Agora não</button>
        </div>
      </GlassCard>
    </section>
  );
}
