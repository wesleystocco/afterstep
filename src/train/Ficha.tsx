import { useLiveQuery } from 'dexie-react-hooks';
import { photoKey, photoUrl } from '../home/photos';
import { getProfile } from '../profile/profile';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { formatSuggestion } from '../coach/rules';
import { suggestionFor, type SwapOffer } from '../coach/suggest';
import { exerciseHistory, getActiveSession, startSession, type HistoryEntry } from '../session/session';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { HowTo } from '../ui/HowTo';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { deleteRoutine, estimateMinutes, getRoutineWithExercises, swapExercise, totalSets } from './routines';
import './train.css';

const HINT_LABEL: Partial<Record<string, string>> = { readiness: 'manter ', reduce: 'baixar para ', harder: 'já faz ', start: 'começar com ', return: 'voltar com ' };

interface Coach { hints: Record<string, string>; offers: Record<string, SwapOffer>; history: Record<string, HistoryEntry[]> }

const DAY = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const day = (iso: string) => DAY.format(new Date(iso)).replace('.', '');
const kg = (n: number) => String(n).replace('.', ',');

export function Ficha() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const data = useLiveQuery(async () => (await getRoutineWithExercises(id)) ?? null, [id]);
  const [confirming, setConfirming] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const active = useLiveQuery(async () => (await getActiveSession()) ?? null, []);
  const place = useLiveQuery(async () => (await getProfile())?.train_place ?? null, []);
  const { hints, offers, history } = useLiveQuery(async () => {
    const coach: Coach = { hints: {}, offers: {}, history: {} };
    const flags = readinessFlags(await activeCheckIn());
    for (const i of data?.items ?? []) {
      const { suggestion: sug, offer } = await suggestionFor(i, flags);
      if (sug) coach.hints[i.id] = `${HINT_LABEL[sug.reason] ?? 'sugestão '}${formatSuggestion(sug)}`;
      if (offer) coach.offers[i.id] = offer;
      const past = await exerciseHistory(i.exercise_id, 5);
      if (past.length) coach.history[i.id] = past;
    }
    return coach;
  }, [data], { hints: {}, offers: {}, history: {} } as Coach);

  if (data === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (data === null) {
    return <Screen title="Ficha"><p>Ficha não encontrada.</p><Link to="/treino">Voltar</Link></Screen>;
  }
  const { routine, items } = data;
  const inputs = items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }));
  const photo = photoUrl(photoKey({ name: routine.name, place, muscles: items.map((i) => i.exercise.muscle_group).filter((m): m is string => !!m) }));

  return (
    <Screen className="ficha">
      <header className="ficha__head">
        <Link to="/treino" className="icon-btn" aria-label="Voltar para Treino"><Icon name="chevron-left" size={20} /></Link>
        <h1 className="screen__title">{routine.name}</h1>
        <Link to={`/treino/ficha/${routine.id}/editar`} className="icon-btn" aria-label="Editar ficha"><Icon name="edit" size={18} /></Link>
      </header>
      <div className="ficha__banner">
        <img className="ficha__photo" src={photo} alt="" decoding="async" />
        <ul className="big-nums ficha__nums" aria-label="Resumo da ficha">
          <li><strong>{items.length}</strong><span>exercícios</span></li>
          <li><strong>{totalSets(inputs)}</strong><span>séries</span></li>
          <li><strong>~{estimateMinutes(inputs)}</strong><span>minutos</span></li>
        </ul>
      </div>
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
              <HowTo name={i.exercise.name} compact />
            </span>
            <span className="ficha__sets">
              <strong>{i.sets} × {i.reps_min === i.reps_max ? i.reps_min : `${i.reps_min}–${i.reps_max}`}</strong>
              {hints[i.id] && <span className="ficha__hint">{hints[i.id]}</span>}
            </span>
            {history[i.id] && (
              <details className="ficha__history">
                <summary><Icon name="chart" size={14} />Últimas vezes</summary>
                <ul aria-label={`Últimas vezes: ${i.exercise.name}`}>
                  {history[i.id].map((h) => (
                    <li key={h.date}>
                      <span>{day(h.date)}</span>
                      <strong>{h.best.load > 0 ? `${kg(h.best.load)} kg × ${h.best.reps}` : `${h.best.reps} repetições`}</strong>
                      <small>{h.sets} {h.sets === 1 ? 'série' : 'séries'}</small>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {offers[i.id] && (
              <div className="ficha__swap">
                {swapping === i.id ? (
                  <>
                    <p>Trocar {i.exercise.name} por {offers[i.id].exercise.name} só nesta ficha? O histórico continua guardado.</p>
                    <div className="ficha__swap-actions">
                      <Button onClick={async () => { await swapExercise(i.id, offers[i.id].exercise.id); setSwapping(null); }}>Trocar</Button>
                      <Button variant="ghost" onClick={() => setSwapping(null)}>Cancelar</Button>
                    </div>
                  </>
                ) : (
                  <button type="button" className="ficha__swap-btn" onClick={() => setSwapping(i.id)}>
                    <Icon name="swap" size={16} />
                    <span className="ficha__swap-text"><span>Trocar por {offers[i.id].exercise.name}</span>
                    <small>{offers[i.id].direction === 'easier' ? 'versão mais fácil' : 'versão mais difícil'}</small></span>
                  </button>
                )}
              </div>
            )}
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
