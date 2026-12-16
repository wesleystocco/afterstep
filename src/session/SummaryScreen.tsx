import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { explain, suggestNext } from '../coach/rules';
import { db } from '../db/local';
import { formatKg, formatVolume } from '../lib/format';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { finishSession, lastPerformance } from './session';
import { computeSummary, detectPRs } from './summary';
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
    const names = new Map((await db.exercises.bulkGet(ids)).filter(Boolean).map((e) => [e!.id, e!.name]));
    const history = (await db.set_logs.where('exercise_id').anyOf(ids).filter((s) => s.deleted_at === null && s.session_id !== id).toArray());
    const finishedIds = new Set((await db.workout_sessions.where('status').equals('finished').toArray()).map((s) => s.id));
    const prs = detectPRs(view.sets, history.filter((h) => finishedIds.has(h.session_id)));
    let tip: string | null = null;
    const first = view.items.find((i) => ids.includes(i.exercise_id));
    if (first) {
      const perf = await lastPerformance(first.exercise_id);
      const sug = suggestNext(perf, { sets: first.sets, repsMin: first.reps_min, repsMax: first.reps_max });
      if (perf && sug) tip = `${first.exercise.name}: ${explain(sug, perf)}`;
    }
    return { names, prs, tip };
  }, [view?.session.id, view?.sets.length]);

  if (view === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (view === null) return <Navigate to="/" replace />;
  if (view.session.status === 'active') return <Navigate to={`/sessao/${id}`} replace />;

  const summary = computeSummary(view.sets, view.session.started_at, view.session.ended_at ?? view.session.started_at);
  const planned = view.items.reduce((n, i) => n + i.sets, 0);

  return (
    <Screen title="Bom trabalho">
      <p className="eyebrow">{view.session.routine_name.toUpperCase()} · CONCLUÍDO</p>
      <div className="summary__grid">
        <GlassCard><span className="form-note">Duração</span><strong>{summary.durationMin} min</strong></GlassCard>
        <GlassCard><span className="form-note">Volume</span><strong>{formatVolume(summary.volumeKg)}</strong></GlassCard>
        <GlassCard><span className="form-note">Séries</span><strong>{summary.setsDone}{planned ? ` de ${planned}` : ''}</strong></GlassCard>
        <GlassCard><span className="form-note">Novos recordes</span><strong>{extra?.prs.length ?? 0}</strong></GlassCard>
      </div>
      {extra?.prs.map((p) => (
        <p key={p.exerciseId} className="summary__pr">Novo recorde · {extra.names.get(p.exerciseId)} {formatKg(p.load)} × {p.reps}</p>
      ))}
      {extra?.tip && <GlassCard className="note-card">Na próxima vez — {extra.tip}</GlassCard>}
      <p className="form-note">Como foi o treino?</p>
      <div className="session__rir" role="group" aria-label="Nota do treino">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={rating === n} className={`chip ${rating === n ? 'chip--on' : ''}`}
            onClick={() => setRating(rating === n ? null : n)}>{n}</button>
        ))}
      </div>
      <div style={{ marginTop: 20 }}>
        <Button onClick={async () => { await finishSession(id, rating); navigate('/', { replace: true }); }}>Concluir</Button>
      </div>
    </Screen>
  );
}
