import { useState } from 'react';
import { Link } from 'react-router-dom';
import { saveTodayWeight, setAskDailyWeight } from '../body/daily';
import { formatVolume, plural } from '../lib/format';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { dayLabel, dec } from '../body/body';
import type { BodyMeasurement } from '../db/types';
import type { RecentSession, WeekDay } from './week';

const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });

/** "1 de 3 treinos" quando as fichas têm dia; sem dia marcado, só quantos foram feitos. */
function weekCount(planned: number, done: number): string {
  if (planned === 0) return done === 0 ? 'Nenhum dia marcado' : `${done} ${done === 1 ? 'treino feito' : 'treinos feitos'}`;
  const total = Math.max(planned, done);
  return `${done} de ${total} ${total === 1 ? 'treino' : 'treinos'}`;
}

export function WeekCard({ days, streak = 0 }: { days: WeekDay[]; streak?: number }) {
  const planned = days.filter((d) => d.routineName).length;
  const done = days.filter((d) => d.done).length;
  return (
    <GlassCard className="home__card home__week">
      <div className="home__card-head">
        <strong className="home__week-title">Semana</strong>
        {streak >= 2 && <span className="home__streak"><Icon name="fire" size={14} weight="fill" />{streak} semanas seguidas</span>}
        <span className="form-note home__week-count">{weekCount(planned, done)}</span>
      </div>
      <ol className="week-strip" aria-label="Sua semana">
        {days.map((d) => (
          <li
            key={d.label}
            className={`week-strip__day${d.done ? ' is-done' : ''}${d.routineName ? ' is-planned' : ''}`}
            aria-current={d.isToday ? 'date' : undefined}
            title={d.routineName ?? 'Descanso'}
          >
            <span className="week-strip__dot" aria-hidden="true">
              {d.done ? <Icon name="check" size={16} weight="bold" /> : d.date.getDate()}
            </span>
            <span className="week-strip__label">{d.label}</span>
            <span className="sr-only">{d.done ? 'feito' : d.routineName ?? 'descanso'}</span>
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
                  <span>{plural(s.sets, 'série', 'séries')} · {formatVolume(s.volume)}</span>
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
    <GlassCard className="home__card home__pillrow home__checkin">
      <span className="home__pill-icon home__pill-icon--violet" aria-hidden="true"><Icon name="moon" size={20} weight="duotone" /></span>
      <span className="home__pill-text"><strong>Check-in</strong><span>Sono, energia e dor</span></span>
      <span className="home__pill-meta">20 s</span>
      <Link to="/checkin" className="home__pill-go">Fazer agora</Link>
    </GlassCard>
  );
}

export function NutritionCard({ kcal, goal }: { kcal: number; goal: number | null }) {
  const ratio = goal ? Math.min(kcal / goal, 1) : 0;
  const n = (v: number) => new Intl.NumberFormat('pt-BR').format(Math.round(v));
  // Mesmo limite do aviso de Nutrição: passou mais de 100 kcal ou 5% da meta.
  const over = goal ? kcal - goal : 0;
  const isOver = goal !== null && over > Math.max(100, goal * 0.05);
  return (
    <Link to="/nutricao" className="plain-link home__food-link">
      <GlassCard className="home__card glass--orange home__food">
        <span className="home__pill-icon home__pill-icon--orange" aria-hidden="true"><Icon name="food" size={22} weight="duotone" /></span>
        <span className="home__food-text">
          <span className="eyebrow home__food-eyebrow">Nutrição</span>
          <strong>{goal ? `${n(kcal)} de ${n(goal)} kcal` : `${n(kcal)} kcal hoje`}</strong>
          {isOver && <span className="home__food-over">{n(over)} kcal acima da meta</span>}
          <span className={`home__food-bar${isOver ? ' is-over' : ''}`} aria-hidden="true"><span style={{ transform: `scaleX(${ratio})` }} /></span>
        </span>
        <Icon name="chevron-right" size={18} />
      </GlassCard>
    </Link>
  );
}

/** Peso do dia em dois toques: começa no último peso e anda de 100 em 100 gramas. */
export function WeighTodayCard({ last }: { last: number }) {
  const [kg, setKg] = useState(last);
  const [busy, setBusy] = useState(false);
  const step = (d: number) => setKg((v) => Math.min(500, Math.max(20, Math.round((v + d) * 10) / 10)));
  const diff = Math.round((kg - last) * 10) / 10;
  return (
    <section aria-label="Peso de hoje" className="home__weigh-wrap">
      <GlassCard className="home__card home__weigh">
        <div className="home__weigh-head">
          <span className="home__pill-icon home__pill-icon--violet" aria-hidden="true"><Icon name="ruler" size={20} weight="duotone" /></span>
          <span className="home__pill-text">
            <strong>Peso de hoje</strong>
            <span>{diff === 0 ? 'Igual à última vez' : `${dec(Math.abs(diff))} kg a ${diff > 0 ? 'mais' : 'menos'} que a última vez`}</span>
          </span>
        </div>
        <div className="home__weigh-row">
          <button type="button" className="home__weigh-step" aria-label="Menos 100 gramas" onClick={() => step(-0.1)}>−</button>
          <span className="home__weigh-value" aria-live="polite"><span>{dec(kg)}</span><small>kg</small></span>
          <button type="button" className="home__weigh-step" aria-label="Mais 100 gramas" onClick={() => step(0.1)}>+</button>
        </div>
        <div className="home__weigh-actions">
          <button type="button" className="btn btn--primary home__weigh-save" disabled={busy}
            onClick={async () => { setBusy(true); await saveTodayWeight(kg); }}>Salvar peso</button>
          <button type="button" className="text-btn text-btn--muted" onClick={() => void setAskDailyWeight(false)}>Não perguntar todo dia</button>
        </div>
      </GlassCard>
    </section>
  );
}

export function BodyCard({ latest }: { latest: BodyMeasurement | null }) {
  return (
    <Link to="/corpo" className="plain-link home__body-link">
      <GlassCard className="home__card home__pillrow home__body">
        <span className="home__pill-icon home__pill-icon--violet" aria-hidden="true"><Icon name="ruler" size={20} weight="duotone" /></span>
        <span className="home__pill-text">
          <strong>Corpo</strong>
          <span>{latest ? dayLabel(latest.measured_on) : 'Acompanhe a tendência'}</span>
        </span>
        {latest ? (
          <span className="home__body-weight">{dec(latest.weight_kg)} <small>kg</small></span>
        ) : (
          <span className="home__pill-go">Registrar peso</span>
        )}
      </GlassCard>
    </Link>
  );
}
