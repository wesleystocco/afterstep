import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { applyReadiness, suggestNext } from '../coach/rules';
import { formatKg } from '../lib/format';
import { getActiveSession, lastPerformance, startSession } from '../session/session';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { deleteRoutine, estimateMinutes, getRoutineWithExercises, totalSets } from './routines';
import './train.css';

export function Ficha() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const data = useLiveQuery(async () => (await getRoutineWithExercises(id)) ?? null, [id]);
  const [confirming, setConfirming] = useState(false);
  const active = useLiveQuery(async () => (await getActiveSession()) ?? null, []);
  const hints = useLiveQuery(async () => {
    const map: Record<string, string> = {};
    const flags = readinessFlags(await activeCheckIn());
    for (const i of data?.items ?? []) {
      const perf = await lastPerformance(i.exercise_id);
      const sug = applyReadiness(suggestNext(perf, { sets: i.sets, repsMin: i.reps_min, repsMax: i.reps_max }), perf, flags);
      if (sug) map[i.id] = (sug.reason === 'readiness' ? ' · manter ' : ' · sugestão ') + formatKg(sug.load);
    }
    return map;
  }, [data], {} as Record<string, string>);

  if (data === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (data === null) {
    return <Screen title="Ficha"><p>Ficha não encontrada.</p><Link to="/treino">Voltar</Link></Screen>;
  }
  const { routine, items } = data;
  const inputs = items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }));

  return (
    <Screen title={routine.name}>
      <p className="form-note">
        {items.length} exercícios · {totalSets(inputs)} séries · ~{estimateMinutes(inputs)} min ·{' '}
        <Link to={`/treino/ficha/${routine.id}/editar`}>Editar</Link>
      </p>
      {routine.origin === 'regras' && (
        <GlassCard className="note-card">
          Montada por regras. As cargas são sugestões e você ajusta na hora. O Coach só passa a personalizar depois de 8 sessões.
        </GlassCard>
      )}
      <ul className="exercise-list" id="ficha-items">
        {items.map((i) => (
          <li key={i.id}>
            <strong>{i.exercise.name}</strong>
            <span className="form-note">{i.sets} × {i.reps_min}{hints[i.id] ?? ''}</span>
          </li>
        ))}
      </ul>
      <div className="stack" style={{ marginTop: 20 }}>
        <Button
          disabled={items.length === 0}
          onClick={async () => navigate('/sessao/' + (await startSession(routine.id)))}
        >
          {active && active.routine_id !== routine.id ? 'Continuar treino em andamento' : active ? 'Continuar treino' : 'Começar treino'}
        </Button>
        {confirming ? (
          <>
            <p className="form-error">Excluir esta ficha? Os treinos já feitos continuam no histórico.</p>
            <Button variant="danger" onClick={async () => { await deleteRoutine(routine.id); navigate('/treino', { replace: true }); }}>
              Excluir ficha
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>Cancelar</Button>
          </>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)}>Excluir ficha</Button>
        )}
      </div>
    </Screen>
  );
}
