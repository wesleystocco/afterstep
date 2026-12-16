import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db/local';
import type { Routine } from '../db/types';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { DAY_LONG, DAY_SHORT, WEEK_ORDER } from './days';
import { estimateMinutes, listRoutines, totalSets } from './routines';
import './train.css';

interface Summary { routine: Routine; exercises: number; sets: number; minutes: number }

async function load(): Promise<Summary[]> {
  const out: Summary[] = [];
  for (const routine of await listRoutines()) {
    const items = await db.routine_exercises.where('routine_id').equals(routine.id).filter((r) => r.deleted_at === null).toArray();
    const inputs = items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }));
    out.push({ routine, exercises: items.length, sets: totalSets(inputs), minutes: estimateMinutes(inputs) });
  }
  return out;
}

export function Train() {
  const summaries = useLiveQuery(load, [], [] as Summary[]);
  const today = new Date().getDay();
  const todays = summaries.find((s) => s.routine.day_of_week === today);

  return (
    <Screen title="Treino">
      <div className="week" aria-label="Plano semanal">
        {WEEK_ORDER.map((d) => {
          const r = summaries.find((s) => s.routine.day_of_week === d);
          return (
            <div key={d} className={`week__day ${d === today ? 'week__day--today' : ''}`}>
              <span>{DAY_SHORT[d]}</span>
              <strong>{r ? r.routine.name.replace('Upper', 'Up').replace('Lower', 'Low') : '—'}</strong>
            </div>
          );
        })}
      </div>

      {todays ? (
        <Link to={`/treino/ficha/${todays.routine.id}`} className="plain-link">
          <GlassCard className="today-card glass--hero">
            <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
            <h2>{todays.routine.name}</h2>
            <span className="form-note">{todays.exercises} exercícios · {todays.sets} séries · ~{todays.minutes} min</span>
          </GlassCard>
        </Link>
      ) : (
        <GlassCard className="today-card"><span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span><h2>Dia de descanso</h2></GlassCard>
      )}

      <div className="section-head">
        <h2>Minhas fichas</h2>
        <Link to="/treino/nova">+ Nova ficha</Link>
      </div>
      <div className="stack train__fichas">
        {summaries.map((s) => (
          <Link key={s.routine.id} to={`/treino/ficha/${s.routine.id}`} className="plain-link">
            <GlassCard className="row-card">
              <div>
                <strong>{s.routine.name}</strong>
                <div className="form-note">{s.exercises} ex · {s.minutes} min</div>
              </div>
              <span className="badge">{s.routine.origin === 'regras' ? 'regras' : 'manual'}</span>
            </GlassCard>
          </Link>
        ))}
        {summaries.length === 0 && <p className="form-note">Nenhuma ficha ainda. Crie a primeira.</p>}
      </div>
    </Screen>
  );
}
