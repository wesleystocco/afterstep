import { useEffect, useRef, useState } from 'react';
import { SafetyNote } from '../coach/SafetyNote';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { activeCheckIn, readinessFlags } from '../checkin/checkin';
import { explain, formatSuggestion, startValues, type Suggestion } from '../coach/rules';
import { couldStartFromWeight } from '../coach/startLoad';
import { suggestionFor } from '../coach/suggest';
import { getMeta } from '../db/local';
import { burst } from '../fx/burst';
import { haptic } from '../fx/haptics';
import { beep, REST_SOUND_KEY, unlockAudio } from '../fx/beep';
import { useLiveQuery } from 'dexie-react-hooks';
import { useWakeLock } from '../fx/wakelock';
import { formatDuration } from '../lib/format';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Stepper } from '../ui/Stepper';
import { Icon } from '../ui/icons';
import { isNewRecord, logSet, nextSlot } from './session';
import { useSessionView } from './useSessionView';
import './session.css';
import { HowTo } from '../ui/HowTo';

const RIR = [0, 1, 2, 3, 4];

function suggestionLabel(s: Suggestion): string {
  if (s.reason === 'readiness') return `Check-in de hoje: manter ${formatSuggestion(s)}`;
  if (s.reason === 'reduce') return `Baixar para ${formatSuggestion(s)}`;
  if (s.reason === 'start') return `Primeira vez: ${formatSuggestion(s)} pelo seu peso`;
  if (s.reason === 'return') return `Volta da pausa: ${formatSuggestion(s)}`;
  if (s.reason === 'harder') return `${formatSuggestion(s)} com folga: hora de uma versão mais difícil`;
  return `Sugestão ${formatSuggestion(s)}`;
}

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
  const [record, setRecord] = useState<string | null>(null);
  const recordRef = useRef<HTMLParagraphElement>(null);
  const [suggestion, setSuggestion] = useState<{ text: string; why: string; reason: Suggestion['reason'] | 'met' } | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);
  const [weightHint, setWeightHint] = useState(false);

  useWakeLock();

  // Recorde: faíscas uma vez e a faixa some sozinha depois de alguns segundos.
  useEffect(() => {
    if (!record) return;
    const el = recordRef.current;
    if (el) burst(el, el.offsetWidth / 2, el.offsetHeight / 2, 'var(--orange)', 22);
    const t = window.setTimeout(() => setRecord(null), 4500);
    return () => window.clearTimeout(t);
  }, [record]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const sound = useLiveQuery(async () => (await getMeta<boolean>(REST_SOUND_KEY)) === true, [], false);

  // Fim do descanso: vibra (no Android) e, se a pessoa ligou no Perfil, bipa. Pular não avisa.
  useEffect(() => {
    if (restEnds === null || now < restEnds) return;
    setRestEnds(null);
    haptic('warn');
    if (sound) beep();
  }, [now, restEnds, sound]);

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
      const flags = readinessFlags(await activeCheckIn());
      const { suggestion: sug, perf } = await suggestionFor(item, flags);
      if (cancelled) return;
      const start = startValues(accepted, sug);
      const load = last?.load_kg ?? start?.load;
      const reps = last?.reps ?? start?.reps ?? item.reps_min;
      setLoadText(load === undefined ? '' : String(load).replace('.', ','));
      setRepsText(String(reps));
      // A dica acompanha o treino: se a última série já chegou na meta, diz que foi batida em vez de repetir o alvo.
      const met = sug && last && last.load_kg >= sug.load && last.reps >= sug.reps;
      const why = sug ? explain(sug, perf ?? []) : '';
      setSuggestion(sug ? (met ? { text: `Meta de hoje batida: ${formatSuggestion(sug)}`, why: `A meta de hoje era ${formatSuggestion(sug)} e você chegou lá. Nas próximas séries, mantenha a carga e a técnica.`, reason: 'met' } : { text: suggestionLabel(sug), why, reason: sug.reason }) : null);
      setWhyOpen(false);
      // Sem histórico e sem peso conhecido: conta que o peso registrado vira carga inicial.
      setWeightHint(!sug && !perf && couldStartFromWeight(item.exercise?.slug, item.exercise?.equipment));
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
  const rest = restEnds ? Math.min(item.rest_seconds, Math.max(0, Math.ceil((restEnds - now) / 1000))) : 0;
  const extra = setIndex >= item.sets;

  async function complete() {
    try {
      const res = await logSet({ sessionId: id, exerciseId: item.exercise_id, setIndex, loadText, repsText, rir });
      if (!res.ok) return setProblem(res.error);
      setProblem(null);
      haptic('success');
      if (sound) unlockAudio();
      setRecord(await isNewRecord(res.log) ? `${String(res.log.load_kg).replace('.', ',')} kg × ${res.log.reps}` : null);
      const t = Date.now();
      setNow(t);
      setRestEnds(t + item.rest_seconds * 1000);
    } catch {
      setProblem('save');
    }
  }

  const planned = items.reduce((n, i) => n + i.sets, 0);
  const progress = planned ? Math.min(100, Math.round((sets.length / planned) * 100)) : 0;
  const next = items[index + 1];
  const doneSorted = [...doneForItem].sort((a, b) => a.set_index - b.set_index);
  const restRatio = restEnds && item.rest_seconds ? rest / item.rest_seconds : 0;
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <Screen className="session">
      <header className="session__top">
        <span className="session__clock"><Icon name="timer" size={18} />{formatDuration(elapsed)}</span>
        <span className="session__count">{index + 1} de {items.length}</span>
        <Link to={`/sessao/${id}/encerrar`} className="session__end">Encerrar</Link>
      </header>
      <div className="session__progress" role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <span style={{ transform: `scaleX(${progress / 100})` }} />
      </div>

      <div className="session__head">
        <button type="button" className="icon-btn icon-btn--sm" aria-label="Exercício anterior" disabled={index === 0} onClick={() => setOverride(index - 1)}>
          <Icon name="chevron-left" size={20} />
        </button>
        <div className="session__title">
          <h1 className="session__name">{item.exercise.name}</h1>
          <p className="form-note">{[item.exercise.muscle_group, item.exercise.equipment].filter(Boolean).join(' · ')}</p>
          <HowTo name={item.exercise.name} compact />
        </div>
        <button type="button" className="icon-btn icon-btn--sm" aria-label="Próximo exercício" disabled={index >= items.length - 1} onClick={() => setOverride(index + 1)}>
          <Icon name="chevron-right" size={20} />
        </button>
      </div>

      <div className="session__setline">
        <span className="session__set">{extra ? `Série ${setIndex + 1} (extra)` : `Série ${setIndex + 1} de ${item.sets}`}</span>
        <span className="session__dots" aria-hidden="true">
          {Array.from({ length: Math.max(item.sets, setIndex + 1) }, (_, i) => <i key={i} className={i < setIndex ? 'is-done' : i === setIndex ? 'is-now' : ''} />)}
        </span>
      </div>

      {problem === 'save' ? (
        <GlassCard role="alert" className="session__error">
          <strong>Não deu para salvar esta série</strong>
          <p className="form-note">O aparelho pode estar sem espaço livre. Sua série continua na tela e nada foi perdido até agora. Libere espaço e tente de novo.</p>
          <Button onClick={complete}>Tentar de novo</Button>
        </GlassCard>
      ) : (
        <>
          <div className="session__wells">
            <GlassCard className="well"><Stepper label="Carga (kg)" value={loadText} onChange={setLoadText} step={2.5} /></GlassCard>
            <GlassCard className="well"><Stepper label="Repetições" value={repsText} onChange={setRepsText} step={1} min={1} inputMode="numeric" /></GlassCard>
          </div>
          <span className="stepper__label">Repetições de sobra (RIR)</span>
          <p className="form-note session__rir-help" id="rir-help">Quantas ainda daria para fazer. O Coach só sobe a carga quando sobram 2 ou mais.</p>
          <div className="session__rir" role="group" aria-label="Repetições de sobra" aria-describedby="rir-help">
            {RIR.map((n) => (
              <button key={n} type="button" aria-pressed={rir === n} className={`rir${rir === n ? ' is-on' : ''}`}
                onClick={() => setRir(rir === n ? null : n)}>{n === 4 ? '4+' : n}</button>
            ))}
          </div>
          {suggestion && (
            <div className="session__coach">
              {/* Tocar na dica abre o porquê: a regra que gerou a sugestão, em uma frase. */}
              <button type="button" className="session__tip" data-reason={suggestion.reason} aria-expanded={whyOpen} onClick={() => setWhyOpen((v) => !v)}>
                <Icon name={suggestion.reason === 'met' ? 'check' : 'sparkle'} size={16} />{suggestion.text} <span className="badge">{whyOpen ? 'fechar' : 'por quê?'}</span>
              </button>
              {whyOpen && <p className="session__why">{suggestion.why}</p>}
            </div>
          )}
          {weightHint && (
            <p className="session__hint">Primeira vez neste exercício. Com o seu peso em <Link to="/corpo">Corpo</Link>, o app sugere a carga inicial.</p>
          )}
          {problem === 'load' && <p className="form-error" role="alert">Informe a carga em kg (use 0 para peso do corpo).</p>}
          {problem === 'reps' && <p className="form-error" role="alert">Informe as repetições (número inteiro, no mínimo 1).</p>}

          {record && (
            <p ref={recordRef} className="session__record" role="status">
              <Icon name="trophy" size={20} weight="duotone" />Novo recorde: <strong>{record}</strong>
            </p>
          )}

          {rest > 0 && (
            <GlassCard className="glass--violet session__rest" role="timer" aria-label="Descanso">
              <svg viewBox="0 0 120 120" className="rest-ring" aria-hidden="true">
                <circle cx="60" cy="60" r={R} className="rest-ring__track" />
                <circle cx="60" cy="60" r={R} className="rest-ring__bar" strokeDasharray={C} strokeDashoffset={C * (1 - restRatio)} />
              </svg>
              <div className="session__rest-text">
                <strong>{formatDuration(rest)}</strong>
                <span>Descanso de {formatDuration(item.rest_seconds)}</span>
              </div>
              <Button variant="ghost" className="session__skip" aria-label="Pular descanso" onClick={() => setRestEnds(null)}>Pular</Button>
            </GlassCard>
          )}

          {doneSorted.length > 0 && (
            <ul className="session__done" aria-label="Séries feitas">
              {doneSorted.map((s) => (
                <li key={s.id}>
                  <span className="session__done-check" aria-hidden="true"><Icon name="check" size={14} weight="bold" /></span>
                  <span>Série {s.set_index + 1}</span>
                  {s.rir !== null && <span className="session__done-rir">RIR {s.rir === 4 ? '4+' : s.rir}</span>}
                  <strong>{String(s.load_kg).replace('.', ',')} kg × {s.reps}</strong>
                </li>
              ))}
            </ul>
          )}

          {next && <p className="session__next">A seguir: <strong>{next.exercise.name}</strong> · {next.sets} séries</p>}
          <div className="session__cta">
            <Button className="btn--cta" onClick={complete}>Concluir série<span className="btn__chip"><Icon name="check" size={18} weight="bold" /></span></Button>
          </div>
          <SafetyNote />
        </>
      )}
    </Screen>
  );
}
