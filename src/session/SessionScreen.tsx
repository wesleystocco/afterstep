import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { applyReadiness, startValues, suggestNext } from '../coach/rules';
import { getMeta } from '../db/local';
import { formatDuration } from '../lib/format';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Stepper } from '../ui/Stepper';
import { lastPerformance, logSet, nextSlot } from './session';
import { useSessionView } from './useSessionView';
import './session.css';

const RIR = [0, 1, 2, 3, 4];

export function SessionScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const view = useSessionView(id);
  const [override, setOverride] = useState<number | null>(null);
  const [loadText, setLoadText] = useState('');
  const [repsText, setRepsText] = useState('');
  const [rir, setRir] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [restEnds, setRestEnds] = useState<number | null>(null);
  const [problem, setProblem] = useState<'load' | 'reps' | 'save' | null>(null);
  const [suggestion, setSuggestion] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const items = view?.items ?? [];
  const sets = view?.sets ?? [];
  const logged = sets.map((s) => ({ exerciseIndex: items.findIndex((i) => i.exercise_id === s.exercise_id), setIndex: s.set_index }));
  const slot = nextSlot(items.map((i) => ({ sets: i.sets })), logged);
  const index = Math.min(override ?? slot?.exerciseIndex ?? Math.max(0, items.length - 1), Math.max(0, items.length - 1));
  const item = items[index];
  const doneForItem = item ? sets.filter((s) => s.exercise_id === item.exercise_id) : [];
  const setIndex = doneForItem.length ? Math.max(...doneForItem.map((s) => s.set_index)) + 1 : 0;
  const slotKey = item ? `${item.exercise_id}:${setIndex}` : '';

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    void (async () => {
      const accepted = await getMeta<{ load: number; reps: number }>(`accepted:${item.exercise_id}`);
      const last = doneForItem.sort((a, b) => a.set_index - b.set_index).at(-1);
      const history = await lastPerformance(item.exercise_id);
      const flags = readinessFlags(await activeCheckIn());
      const sug = applyReadiness(suggestNext(history, { sets: item.sets, repsMin: item.reps_min, repsMax: item.reps_max }), history, flags);
      if (cancelled) return;
      const start = startValues(accepted, sug);
      const load = last?.load_kg ?? start?.load;
      const reps = last?.reps ?? start?.reps ?? item.reps_min;
      setLoadText(load === undefined ? '' : String(load).replace('.', ','));
      setRepsText(String(reps));
      setSuggestion(sug ? (sug.reason === 'readiness' ? `Check-in de hoje: manter ${String(sug.load).replace('.', ',')} × ${sug.reps}` : `Sugestão ${String(sug.load).replace('.', ',')} × ${sug.reps}`) : null);
      setRir(null);
      setProblem(null);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);

  if (view === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (view === null) return <Navigate to="/" replace />;
  if (view.session.status !== 'active') return <Navigate to={`/sessao/${id}/resumo`} replace />;
  if (!item) {
    return (
      <Screen title={view.session.routine_name}>
        <p>Esta ficha não tem exercícios (ela pode ter sido excluída). Você pode encerrar o treino.</p>
        <Button onClick={() => navigate(`/sessao/${id}/encerrar`)}>Encerrar treino</Button>
      </Screen>
    );
  }

  const elapsed = Math.floor((now - Date.parse(view.session.started_at)) / 1000);
  const rest = restEnds ? Math.max(0, Math.ceil((restEnds - now) / 1000)) : 0;
  const extra = setIndex >= item.sets;

  async function complete() {
    try {
      const res = await logSet({ sessionId: id, exerciseId: item.exercise_id, setIndex, loadText, repsText, rir });
      if (!res.ok) return setProblem(res.error);
      setProblem(null);
      setRestEnds(Date.now() + item.rest_seconds * 1000);
    } catch {
      setProblem('save');
    }
  }

  return (
    <Screen>
      <div className="session__top">
        <span className="session__timer">{formatDuration(elapsed)}</span>
        <Link to={`/sessao/${id}/encerrar`}>Encerrar</Link>
      </div>
      <div className="session__nav">
        <button type="button" aria-label="Exercício anterior" disabled={index === 0} onClick={() => setOverride(index - 1)}>‹</button>
        <span>{index + 1} de {items.length}</span>
        <button type="button" aria-label="Próximo exercício" disabled={index >= items.length - 1} onClick={() => setOverride(index + 1)}>›</button>
      </div>
      <h1 className="session__name">{item.exercise.name}</h1>
      <p className="form-note">{[item.exercise.muscle_group, item.exercise.equipment].filter(Boolean).join(' · ')}</p>
      <p className="eyebrow">{extra ? `SÉRIE ${setIndex + 1} (EXTRA)` : `SÉRIE ${setIndex + 1} DE ${item.sets}`}</p>

      {problem === 'save' ? (
        <GlassCard role="alert" className="session__error">
          <strong>Não deu para salvar esta série</strong>
          <p className="form-note">O aparelho pode estar sem espaço livre. Sua série continua na tela e nada foi perdido até agora. Libere espaço e tente de novo.</p>
          <Button onClick={complete}>Tentar de novo</Button>
        </GlassCard>
      ) : (
        <>
          <div className="session__steppers">
            <Stepper label="Carga (kg)" value={loadText} onChange={setLoadText} step={2.5} />
            <Stepper label="Repetições" value={repsText} onChange={setRepsText} step={1} min={1} inputMode="numeric" />
          </div>
          <span className="stepper__label">Repetições de sobra (RIR)</span>
          <div className="session__rir" role="group" aria-label="Repetições de sobra">
            {RIR.map((n) => (
              <button key={n} type="button" aria-pressed={rir === n} className={`chip ${rir === n ? 'chip--on' : ''}`}
                onClick={() => setRir(rir === n ? null : n)}>{n === 4 ? '4+' : n}</button>
            ))}
          </div>
          {suggestion && <p className="form-note">{suggestion} · regras</p>}
          {problem === 'load' && <p className="form-error" role="alert">Informe a carga em kg (use 0 para peso do corpo).</p>}
          {problem === 'reps' && <p className="form-error" role="alert">Informe as repetições (número inteiro, no mínimo 1).</p>}
          {rest > 0 && <p className="session__rest">Descanso {formatDuration(rest)} <button type="button" className="link-btn" onClick={() => setRestEnds(null)}>Pular</button></p>}
          <Button onClick={complete}>Concluir série</Button>
        </>
      )}
    </Screen>
  );
}
