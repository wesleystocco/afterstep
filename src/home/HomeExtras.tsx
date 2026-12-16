import { Link } from 'react-router-dom';
import { formatVolume } from '../lib/format';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import type { BodyMeasurement } from '../db/types';
import type { RecentSession, WeekDay } from './week';

const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });

export function WeekCard({ days }: { days: WeekDay[] }) {
  const planned = days.filter((d) => d.routineName).length;
  const done = days.filter((d) => d.done).length;
  return (
    <GlassCard className="home__card home__week">
      <div className="home__card-head">
        <span className="eyebrow">SUA SEMANA</span>
        <span className="form-note">{done} de {Math.max(planned, done)} treinos</span>
      </div>
      <ol className="week-strip" aria-label="Sua semana">
        {days.map((d) => (
          <li
            key={d.label}
            className={`week-strip__day${d.done ? ' is-done' : ''}${d.routineName ? ' is-planned' : ''}`}
            aria-current={d.isToday ? 'date' : undefined}
            title={d.routineName ?? 'Descanso'}
          >
            <span className="week-strip__label">{d.label}</span>
            <span className="week-strip__dot" aria-hidden="true">
              {d.done ? <Icon name="check" size={14} weight="bold" /> : d.date.getDate()}
            </span>
            <span className="week-strip__name">{d.done ? 'Feito' : d.routineName ?? '—'}</span>
          </li>
        ))}
      </ol>
    </GlassCard>
  );
}

export function RecentCard({ sessions }: { sessions: RecentSession[] }) {
  return (
    <GlassCard className="home__card home__recent">
      <div className="home__card-head">
        <span className="eyebrow">ÚLTIMOS TREINOS</span>
        <Icon name="trophy" size={18} weight="duotone" />
      </div>
      {sessions.length === 0 ? (
        <p className="form-note">Seus treinos concluídos aparecem aqui.</p>
      ) : (
        <ul className="recent">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link to={`/sessao/${s.id}/resumo`} className="recent__row">
                <span className="recent__icon" aria-hidden="true"><Icon name="dumbbell" size={18} weight="duotone" /></span>
                <span className="recent__main">
                  <strong>{s.routineName}</strong>
                  <span>{dayFmt.format(new Date(s.startedAt))}</span>
                </span>
                <span className="recent__stats">
                  <span>{s.minutes} min</span>
                  <span>{s.sets} séries · {formatVolume(s.volume)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}

export function CheckInCard() {
  return (
    <GlassCard className="home__card glass--violet home__checkin">
      <div className="home__card-head">
        <span className="eyebrow eyebrow--violet">CHECK-IN</span>
        <span className="home__chip"><Icon name="clock" size={14} />20 s</span>
      </div>
      <div className="home__checkin-tags" aria-hidden="true">
        <span><Icon name="moon" size={16} weight="duotone" />Sono</span>
        <span><Icon name="bolt" size={16} weight="duotone" />Energia</span>
        <span><Icon name="heart" size={16} weight="duotone" />Dor</span>
      </div>
      <Link to="/checkin" className="btn btn--ghost home__checkin-go">
        Fazer agora <Icon name="arrow-right" size={18} />
      </Link>
    </GlassCard>
  );
}

const bodyDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const bodyDay = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return bodyDate.format(new Date(y, m - 1, dd)).replace(' de ', ' ').replace('.', ''); };

export function BodyCard({ latest }: { latest: BodyMeasurement | null }) {
  return (
    <Link to="/corpo" className="plain-link home__body-link">
      <GlassCard className="home__card glass--violet home__body">
        <span className="home__body-icon" aria-hidden="true"><Icon name="ruler" size={22} weight="duotone" /></span>
        <span className="home__body-text">
          <span className="eyebrow eyebrow--violet">Corpo</span>
          {latest ? (
            <><strong>{String(latest.weight_kg).replace('.', ',')} kg</strong><span className="form-note">{bodyDay(latest.measured_on)}</span></>
          ) : (
            <><strong>Registrar peso</strong><span className="form-note">Acompanhe a tendência</span></>
          )}
        </span>
        <Icon name="chevron-right" size={18} />
      </GlassCard>
    </Link>
  );
}
