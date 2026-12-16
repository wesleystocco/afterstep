import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { repRangeFor } from '../coach/templates';
import type { Exercise } from '../db/types';
import { ExercisePicker } from '../exercises/ExercisePicker';
import { getProfile } from '../profile/profile';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Screen } from '../ui/Screen';
import { DAY_SHORT, WEEK_ORDER } from './days';
import { createRoutine, getRoutineWithExercises, updateRoutine, type RoutineItemInput } from './routines';
import './train.css';

type Draft = RoutineItemInput & { name: string };

export function validateRoutine(name: string, items: unknown[]): string | null {
  if (name.trim() === '') return 'Dê um nome à ficha';
  if (items.length === 0) return 'Adicione ao menos um exercício';
  return null;
}

export function FichaEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [day, setDay] = useState<number | null>(null);
  const [items, setItems] = useState<Draft[]>([]);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void getRoutineWithExercises(id).then((d) => {
      if (!d) return;
      setName(d.routine.name);
      setDay(d.routine.day_of_week);
      setItems(d.items.map((i) => ({
        name: i.exercise.name, exerciseId: i.exercise_id, sets: i.sets, repsMin: i.reps_min, repsMax: i.reps_max,
        restSeconds: i.rest_seconds,
      })));
    });
  }, [id]);

  async function add(e: Exercise) {
    const goal = (await getProfile())?.goal ?? 'hipertrofia';
    const { min, max } = repRangeFor(goal);
    setItems((cur) => [...cur, { name: e.name, exerciseId: e.id, sets: 3, repsMin: min, repsMax: max, restSeconds: 90 }]);
    setPicking(false);
  }

  const patch = (i: number, p: Partial<Draft>) => setItems((cur) => cur.map((it, k) => (k === i ? { ...it, ...p } : it)));

  async function save() {
    const problem = validateRoutine(name, items);
    if (problem) return setError(problem);
    const input = {
      name: name.trim(), dayOfWeek: day,
      items: items.map(({ name: _n, ...rest }) => rest),
    };
    if (id) await updateRoutine(id, input);
    else await createRoutine(input);
    navigate('/treino', { replace: true });
  }

  return (
    <Screen title={id ? 'Editar ficha' : 'Nova ficha'}>
      <Field id="name" label="Nome da ficha" value={name} onChange={(e) => setName(e.target.value)} />
      <span className="field__label">Dia da semana (opcional)</span>
      <div className="week week--pick">
        {WEEK_ORDER.map((d) => (
          <button key={d} type="button" className={`chip ${day === d ? 'chip--on' : ''}`} aria-pressed={day === d}
            onClick={() => setDay(day === d ? null : d)}>{DAY_SHORT[d]}</button>
        ))}
      </div>

      <h2 className="section-title">Exercícios</h2>
      <ul className="exercise-list">
        {items.map((it, i) => (
          <li key={i} className="edit-item">
            <div className="edit-item__head">
              <strong>{it.name}</strong>
              <button type="button" aria-label={`Remover ${it.name}`} className="link-btn"
                onClick={() => setItems((cur) => cur.filter((_, k) => k !== i))}>×</button>
            </div>
            <div className="edit-item__grid">
              <label>Séries<input type="number" min={1} max={20} value={it.sets} onChange={(e) => patch(i, { sets: Number(e.target.value) })} /></label>
              <label>Reps mín.<input type="number" min={1} value={it.repsMin} onChange={(e) => patch(i, { repsMin: Number(e.target.value) })} /></label>
              <label>Reps máx.<input type="number" min={1} value={it.repsMax} onChange={(e) => patch(i, { repsMax: Number(e.target.value) })} /></label>
              <label>Descanso (s)<input type="number" min={0} step={15} value={it.restSeconds} onChange={(e) => patch(i, { restSeconds: Number(e.target.value) })} /></label>
            </div>
          </li>
        ))}
      </ul>
      <div className="stack">
        <Button variant="ghost" onClick={() => setPicking(true)}>+ Adicionar exercício</Button>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button onClick={save}>Salvar ficha</Button>
      </div>
      {picking && <ExercisePicker onPick={add} onClose={() => setPicking(false)} />}
    </Screen>
  );
}
