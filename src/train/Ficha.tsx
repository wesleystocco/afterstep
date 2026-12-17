import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { formatSuggestion } from '../coach/rules';
import { suggestionFor } from '../coach/suggest';
import { getActiveSession, startSession } from '../session/session';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { deleteRoutine, estimateMinutes, getRoutineWithExercises, totalSets } from './routines';
import './train.css';

const HINT_LABEL: Partial<Record<string, string>> = { readiness: ' · manter ', reduce: ' · baixar para ', harder: ' · versão mais difícil, já faz ' };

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
      const { suggestion: sug } = await suggestionFor(i, flags);
      if (sug) map[i.id] = `${HINT_LABEL[sug.reason] ?? ' · sugestão '}${formatSuggestion(sug)}`;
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
    <Screen className="ficha">
      <header className="ficha__head">
        <Link to="/treino" className="icon-btn" aria-label="Voltar para Treino"><Icon name="chevron-left" size={20} /></Link>
        <h1 className="screen__title">{routine.name}</h1>
        <Link to={`/treino/ficha/${routine.id}/editar`} className="icon-btn" aria-label="Editar ficha"><Icon name="edit" size={18} /></Link>
      </header>
      <ul className="big-nums ficha__nums" aria-label="Resumo da ficha">
        <li><strong>{items.length}</strong><span>exercícios</span></li>
        <li><strong>{totalSets(inputs)}</strong><span>séries</span></li>
        <li><strong>~{estimateMinutes(inputs)}</strong><span>minutos</span></li>
      </ul>
      {routine.origin === 'regras' && (
        <GlassCard className="note-card">
          Montada por regras. As cargas são sugestões e você ajusta na hora. O Coach só passa a personalizar depois de 8 sessões.
        </GlassCard>
      )}
      <ol className="exercise-list ficha__list" id="ficha-items" aria-label="Exercícios da ficha">
        {items.map((i, n) => (
          <li key={i.id} style={{ animationDelay: `${n * 45}ms` }}>
            <span className="ficha__n" aria-hidden="true">{n + 1}</span>
            <span className="ficha__ex">
              <strong>{i.exercise.name}</strong>
              <span className="form-note">{[i.exercise.muscle_group, i.exercise.equipment].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="ficha__sets">
              <strong>{i.sets} × {i.reps_min === i.reps_max ? i.reps_min : `${i.reps_min}–${i.reps_max}`}</strong>
              {hints[i.id] && <span className="ficha__hint">{hints[i.id].replace(' · ', '')}</span>}
            </span>
          </li>
        ))}
      </ol>
      {items.length === 0 && <p className="form-note">Esta ficha está vazia. Toque em editar para adicionar exercícios.</p>}
      <div className="stack ficha__actions">
        <Button
          className="btn--cta"
          disabled={items.length === 0}
          onClick={async () => navigate('/sessao/' + (await startSession(routine.id)))}
        >
          {active && active.routine_id !== routine.id ? 'Continuar treino em andamento' : active ? 'Continuar treino' : 'Começar treino'}
          <span className="btn__chip"><Icon name="play" size={16} weight="fill" /></span>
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
