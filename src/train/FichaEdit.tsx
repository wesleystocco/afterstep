import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { repRangeFor } from '../coach/templates';
import type { Exercise } from '../db/types';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { formatDuration } from '../lib/format';
import { getProfile } from '../profile/profile';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { DAY_SHORT, WEEK_ORDER } from './days';
import {
  createRoutine, estimateMinutes, getRoutineWithExercises, totalSets, updateRoutine, type RoutineItemInput,
} from './routines';
import './train.css';

type Draft = RoutineItemInput & { key: number; name: string; muscle: string | null };

export function validateRoutine(name: string, items: unknown[]): string | null {
  if (name.trim() === '') return 'Dê um nome à ficha';
  if (items.length === 0) return 'Adicione ao menos um exercício';
  return null;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Botões − e + em volta de um número; o nome do exercício entra no rótulo para o leitor de tela. */
function NumStep({
  label, of, value, min, max, step = 1, format = String, onChange,
}: {
  label: string; of: string; value: number; min: number; max: number; step?: number;
  format?: (v: number) => string; onChange: (v: number) => void;
}) {
  const lower = label.toLowerCase();
  return (
    <div role="group" aria-label={`${label} de ${of}`} className="num-step">
      <span className="num-step__label" aria-hidden="true">{label}</span>
      <div className="num-step__row">
        <button type="button" aria-label={`Diminuir ${lower} de ${of}`} disabled={value <= min}
          onClick={() => onChange(clamp(value - step, min, max))}>−</button>
        <output aria-live="polite">{format(value)}</output>
        <button type="button" aria-label={`Aumentar ${lower} de ${of}`} disabled={value >= max}
          onClick={() => onChange(clamp(value + step, min, max))}>+</button>
      </div>
    </div>
  );
}

export function FichaEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const nextKey = useRef(0);
  const [name, setName] = useState('');
  const [day, setDay] = useState<number | null>(null);
  const [items, setItems] = useState<Draft[]>([]);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    void getRoutineWithExercises(id).then((d) => {
      if (!d) return;
      setName(d.routine.name);
      setDay(d.routine.day_of_week);
      setItems(d.items.map((i) => ({
        key: nextKey.current++, name: i.exercise.name, muscle: i.exercise.muscle_group, exerciseId: i.exercise_id,
        sets: i.sets, repsMin: i.reps_min, repsMax: i.reps_max, restSeconds: i.rest_seconds,
      })));
    });
  }, [id]);

  async function add(e: Exercise) {
    const goal = (await getProfile())?.goal ?? 'hipertrofia';
    const { min, max } = repRangeFor(goal);
    setItems((cur) => [...cur, {
      key: nextKey.current++, name: e.name, muscle: e.muscle_group, exerciseId: e.id, sets: 3, repsMin: min, repsMax: max, restSeconds: 90,
    }]);
    setPicking(false);
    setError(null);
  }

  const patch = (i: number, p: Partial<Draft>) => setItems((cur) => cur.map((it, k) => (k === i ? { ...it, ...p } : it)));
  const move = (i: number, by: -1 | 1) => setItems((cur) => {
    const next = [...cur];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    return next;
  });

  async function save() {
    const problem = validateRoutine(name, items);
    if (problem) return setError(problem);
    setSaving(true);
    const input = {
      name: name.trim(), dayOfWeek: day,
      items: items.map(({ exerciseId, sets, repsMin, repsMax, restSeconds }) => ({ exerciseId, sets, repsMin, repsMax, restSeconds })),
    };
    if (id) await updateRoutine(id, input);
    else await createRoutine(input);
    navigate('/treino', { replace: true });
  }

  return (
    <Screen className="ficha-edit">
      <header className="ficha__head">
        <Link to={id ? `/treino/ficha/${id}` : '/treino'} className="icon-btn" aria-label="Voltar sem salvar">
          <Icon name="chevron-left" size={20} />
        </Link>
        <h1 className="screen__title">{id ? 'Editar ficha' : 'Nova ficha'}</h1>
        <span className="ficha-edit__spacer" aria-hidden="true" />
      </header>

      <GlassCard className="ficha-edit__card">
        <Field id="name" label="Nome da ficha" placeholder="Ex.: Superiores A" value={name}
          onChange={(e) => { setName(e.target.value); setError(null); }} />
        <div className="ficha-edit__days">
          <span className="field__label" id="dia-label">Dia da semana (opcional)</span>
          <div className="week week--seg" role="group" aria-labelledby="dia-label">
            {WEEK_ORDER.map((d) => (
              <button key={d} type="button" className={`week__pick${day === d ? ' week__pick--on' : ''}`} aria-pressed={day === d}
                onClick={() => setDay(day === d ? null : d)}>{DAY_SHORT[d]}</button>
            ))}
          </div>
        </div>
      </GlassCard>

      <ul className="big-nums ficha__nums" aria-label="Resumo da ficha">
        <li><strong>{items.length}</strong><span>exercícios</span></li>
        <li><strong>{totalSets(items)}</strong><span>séries</span></li>
        <li><strong>{items.length === 0 ? 0 : `~${estimateMinutes(items)}`}</strong><span>minutos</span></li>
      </ul>

      <h2 className="section-title">Exercícios</h2>
      <ol className="ficha-edit__list" aria-label="Exercícios">
        {items.map((it, i) => (
          <li key={it.key} className="edit-ex">
            <div className="edit-ex__head">
              <span className="ficha__n" aria-hidden="true">{i + 1}</span>
              <span className="ficha__ex">
                <strong>{it.name}</strong>
                {it.muscle && <span className="form-note">{it.muscle}</span>}
              </span>
              <button type="button" className="icon-btn icon-btn--sm" aria-label={`Subir ${it.name}`} disabled={i === 0}
                onClick={() => move(i, -1)}><Icon name="chevron-up" size={18} /></button>
              <button type="button" className="icon-btn icon-btn--sm" aria-label={`Descer ${it.name}`} disabled={i === items.length - 1}
                onClick={() => move(i, 1)}><Icon name="chevron-down" size={18} /></button>
              <button type="button" className="icon-btn icon-btn--sm edit-ex__remove" aria-label={`Remover ${it.name}`}
                onClick={() => setItems((cur) => cur.filter((_, k) => k !== i))}><Icon name="trash" size={18} /></button>
            </div>
            <div className="edit-ex__grid">
              <NumStep label="Séries" of={it.name} value={it.sets} min={1} max={20} onChange={(v) => patch(i, { sets: v })} />
              <NumStep label="Descanso" of={it.name} value={it.restSeconds} min={0} max={600} step={15} format={formatDuration}
                onChange={(v) => patch(i, { restSeconds: v })} />
              <NumStep label="Reps mínimas" of={it.name} value={it.repsMin} min={1} max={50}
                onChange={(v) => patch(i, { repsMin: v, repsMax: Math.max(v, it.repsMax) })} />
              <NumStep label="Reps máximas" of={it.name} value={it.repsMax} min={1} max={50}
                onChange={(v) => patch(i, { repsMax: v, repsMin: Math.min(v, it.repsMin) })} />
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="ficha-edit__add" onClick={() => setPicking(true)}>
        <Icon name="plus" size={20} /> Adicionar exercício
      </button>

      <div className="ficha-edit__actions">
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button className="btn--cta" onClick={save} disabled={saving}>
          Salvar ficha
          <span className="btn__chip"><Icon name="check" size={18} weight="bold" /></span>
        </Button>
      </div>
      {picking && <ExercisePicker onPick={add} onClose={() => setPicking(false)} />}
    </Screen>
  );
}
