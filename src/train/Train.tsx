import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { startSession } from '../session/session';
import { Button } from '../ui/Button';
import { Icon } from '../ui/icons';
import { db } from '../db/local';
import type { Routine } from '../db/types';
import { EmptyState } from '../ui/EmptyState';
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
  const navigate = useNavigate();

  return (
    <Screen title="Treino">
      <div className="week" aria-label="Plano semanal">
        {WEEK_ORDER.map((d) => {
          const r = summaries.find((s) => s.routine.day_of_week === d);
          return (
            <div key={d} className={`week__day${d === today ? ' week__day--today' : ''}${r ? ' week__day--planned' : ''}`} title={r?.routine.name ?? 'Descanso'}>
              <span>{DAY_SHORT[d]}</span>
              <strong>{r ? r.routine.name.replace('Upper', 'Up').replace('Lower', 'Low') : 'Folga'}</strong>
            </div>
          );
        })}
      </div>

      {todays ? (
        <GlassCard className="today-card glass--hero">
          <div className="today-card__top">
            <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
            <Link to={`/treino/ficha/${todays.routine.id}`} className="today-card__link">Ver ficha <Icon name="chevron-right" size={16} /></Link>
          </div>
          <h2>{todays.routine.name}</h2>
          <ul className="big-nums" aria-label="Resumo da ficha de hoje">
            <li><strong>{todays.exercises}</strong><span>exercícios</span></li>
            <li><strong>{todays.sets}</strong><span>séries</span></li>
            <li><strong>~{todays.minutes}</strong><span>minutos</span></li>
          </ul>
          <Button className="btn--cta today-card__go" onClick={async () => navigate(`/sessao/${await startSession(todays.routine.id)}`)}>
            Começar treino<span className="btn__chip"><Icon name="arrow-right" size={18} /></span>
          </Button>
        </GlassCard>
      ) : (
        <GlassCard className="today-card today-card--rest">
          <span className="today-card__rest-icon" aria-hidden="true"><Icon name="moon" size={26} weight="duotone" /></span>
          <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
          <h2>Dia de descanso</h2>
          <p className="form-note">Recuperar também faz parte do treino.</p>
        </GlassCard>
      )}

      <Link to="/treino/montar" className="plain-link">
        <GlassCard className="plan-cta">
          <span className="plan-cta__art" aria-hidden="true">
            <svg viewBox="0 0 64 40">
              {[[8, 8], [8, 20], [8, 32], [32, 12], [32, 28], [56, 20]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" />)}
              <path d="M8 8 32 12 M8 8 32 28 M8 20 32 12 M8 20 32 28 M8 32 32 12 M8 32 32 28 M32 12 56 20 M32 28 56 20" />
            </svg>
          </span>
          <span className="plan-cta__text">
            <strong>Montar meu treino</strong>
            <span>A semana inteira a partir do seu corpo, objetivo e tempo</span>
          </span>
          <Icon name="chevron-right" size={20} />
        </GlassCard>
      </Link>

      <div className="section-head">
        <h2>Minhas fichas</h2>
        <Link to="/treino/nova" className="pill-link"><Icon name="plus" size={16} weight="bold" />Nova ficha</Link>
      </div>
      <div className="stack train__fichas">
        {summaries.map((s) => (
          <Link key={s.routine.id} to={`/treino/ficha/${s.routine.id}`} className="plain-link">
            <GlassCard className="row-card ficha-row">
              <span className="ficha-row__day" aria-hidden="true">{s.routine.day_of_week === null ? '—' : DAY_SHORT[s.routine.day_of_week]}</span>
              <div className="ficha-row__main">
                <strong>{s.routine.name}</strong>
                <div className="form-note">{s.exercises} ex · {s.sets} séries · {s.minutes} min</div>
              </div>
              <span className="badge">{s.routine.origin === 'regras' ? 'regras' : 'manual'}</span>
              <Icon name="chevron-right" size={18} />
            </GlassCard>
          </Link>
        ))}
        {summaries.length === 0 && (
          <GlassCard>
            <EmptyState icon="dumbbell" title="Nenhuma ficha ainda" text="Monte sua primeira ficha com os exercícios que você já faz." action={<Link to="/treino/nova" className="btn btn--primary">Criar ficha</Link>} />
          </GlassCard>
        )}
      </div>
    </Screen>
  );
}
