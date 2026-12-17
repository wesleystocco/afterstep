import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { explain } from '../coach/rules';
import { suggestionFor } from '../coach/suggest';
import { db } from '../db/local';
import { formatKg } from '../lib/format';
import { useCountUp } from '../fx/useCountUp';
import { Icon } from '../ui/icons';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { GearArt } from '../ui/GearArt';
import { dominantGear } from '../ui/gear';
import { finishSession } from './session';
import { computeSummary, detectPRs } from './summary';
import { volumeContext } from '../coach/bodyweight';
import { useSessionView } from './useSessionView';
import './session.css';

export function SummaryScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const view = useSessionView(id);
  const [rating, setRating] = useState<number | null>(null);

  const extra = useLiveQuery(async () => {
    if (!view) return null;
    const ids = [...new Set(view.sets.map((s) => s.exercise_id))];
    const found = (await db.exercises.bulkGet(ids)).filter(Boolean);
    const names = new Map(found.map((e) => [e!.id, e!.name]));
    const equipment = new Map(found.map((e) => [e!.id, e!.equipment]));
    const gear = dominantGear(view.sets.map((s) => equipment.get(s.exercise_id)));
    const history = (await db.set_logs.where('exercise_id').anyOf(ids).filter((s) => s.deleted_at === null && s.session_id !== id).toArray());
    const finishedIds = new Set((await db.workout_sessions.where('status').equals('finished').toArray()).map((s) => s.id));
    const prs = detectPRs(view.sets, history.filter((h) => finishedIds.has(h.session_id)));
    let tip: string | null = null;
    const first = view.items.find((i) => ids.includes(i.exercise_id));
    if (first) {
      const { perf, suggestion: sug } = await suggestionFor(first, []);
      if (perf && sug) tip = `${first.exercise.name}: ${explain(sug, perf)}`;
    }
    return { names, prs, tip, gear, ctx: await volumeContext() };
  }, [view?.session.id, view?.sets.length]);

  if (view === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (view === null) return <Navigate to="/" replace />;
  if (view.session.status === 'active') return <Navigate to={`/sessao/${id}`} replace />;

  const summary = computeSummary(view.sets, view.session.started_at, view.session.ended_at ?? view.session.started_at, extra?.ctx);
  const planned = view.items.reduce((n, i) => n + i.sets, 0);
  const exercises = new Set(view.sets.map((s) => s.exercise_id)).size;
  const prs = extra?.prs ?? [];

  return (
    <Screen className="summary">
      <GlassCard className="glass--hero summary__hero">
        <div className="summary__art">{extra && <GearArt gear={extra.gear} draw />}</div>
        <div className="summary__copy">
          <h1 className="summary__title">Bom trabalho</h1>
          <p className="summary__routine">
            <span>{view.session.routine_name}</span>
            <span className="summary__check"><Icon name="check" size={14} weight="bold" />Concluído</span>
          </p>
          <section className="summary__vol" aria-label="Volume total">
            <span className="form-note">Volume total</span>
            <VolumeNumber kg={summary.volumeKg} />
          </section>
        </div>
      </GlassCard>

      <ul className="summary__stats" aria-label="Números do treino">
        <li><Icon name="clock" size={18} /><strong>{summary.durationMin} min</strong><span>Duração</span></li>
        <li><Icon name="list" size={18} /><strong>{planned ? `${summary.setsDone} de ${planned}` : summary.setsDone}</strong><span>Séries</span></li>
        <li><Icon name="dumbbell" size={18} /><strong>{exercises}</strong><span>Exercícios</span></li>
        <li><Icon name="trophy" size={18} /><strong>{prs.length}</strong><span>Recordes</span></li>
      </ul>

      {prs.length > 0 && (
        <GlassCard className="summary__prs">
          <span className="eyebrow">Novos recordes</span>
          <ul>
            {prs.map((p, i) => (
              <li key={p.exerciseId} style={{ animationDelay: `${300 + i * 120}ms` }}>
                <span className="summary__pr-icon" aria-hidden="true"><Icon name="fire" size={16} weight="fill" /></span>
                <span>{extra?.names.get(p.exerciseId)}</span>
                <strong>{formatKg(p.load)} × {p.reps}</strong>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      {extra?.tip && (
        <GlassCard className="glass--violet summary__tip">
          <span className="eyebrow eyebrow--violet"><Icon name="sparkle" size={14} /> Na próxima vez</span>
          <p>{extra.tip}</p>
        </GlassCard>
      )}

      <div className="summary__rate">
        <span className="form-note">Como foi o treino?</span>
        <div className="stars" role="radiogroup" aria-label="Nota do treino">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5`}
              className={`star${rating !== null && n <= rating ? ' is-on' : ''}`} onClick={() => setRating(rating === n ? null : n)}
            >
              <Icon name="star" size={30} weight={rating !== null && n <= rating ? 'fill' : 'regular'} />
            </button>
          ))}
        </div>
      </div>
      <Button className="summary__done" onClick={async () => { await finishSession(id, rating); navigate('/', { replace: true }); }}>Concluir</Button>
    </Screen>
  );
}

function VolumeNumber({ kg }: { kg: number }) {
  const v = useCountUp(kg, 1.1);
  return <strong className="summary__volume">{new Intl.NumberFormat('pt-BR').format(Math.round(v))}<small> kg</small></strong>;
}
