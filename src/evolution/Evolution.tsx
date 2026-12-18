import { useLiveQuery } from 'dexie-react-hooks';
import { achievements } from './achievements';
import { RewindCard } from '../rewind/RewindCard';
import { m } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db/local';
import { dayLabel, listMeasurements } from '../body/body';
import { bodyEnabled, getProfile } from '../profile/profile';
import { useCountUp } from '../fx/useCountUp';
import { BarChart, LineChart } from '../ui/charts';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import {
  consistency, deltaText, exerciseOptions, listText, loadEvolutionData, loadSummary, maxLoadSeries, PERIOD_LABEL, PERIOD_TEXT, periodStart, records, relativeText,
  weeklySets, weightDeltaText, weightSeries, type Period,
} from './stats';
import './evolution.css';

const PERIODS: Period[] = ['4w', '3m', '1y', 'all'];
const kg = (n: number) => String(n).replace('.', ',');
const DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const shortDate = (d: Date) => DATE.format(d).replace('.', '');

function BigNumber({ value }: { value: number }) {
  const shown = useCountUp(value);
  return <span className="evo__big">{kg(Math.round(shown * 10) / 10)}</span>;
}

async function load() {
  const sessions = await loadEvolutionData();
  const names: Record<string, string> = {};
  for (const e of await db.exercises.toArray()) names[e.id] = e.name;
  const measurements = bodyEnabled(await getProfile()) ? await listMeasurements() : [];
  return { sessions, names, measurements };
}

export function Evolution() {
  const data = useLiveQuery(load, []);
  const [period, setPeriod] = useState<Period>('4w');
  const [picked, setPicked] = useState<string | null>(null);

  if (!data) return <Screen title="Evolução"><Skeleton height="220px" /></Screen>;
  const { sessions, names, measurements } = data;
  if (sessions.length === 0 && measurements.length === 0) {
    return (
      <Screen title="Evolução">
        <EmptyState
          icon="chart" title="Sua evolução aparece aqui"
          text="Conclua um treino registrando carga e repetições. Os gráficos de carga, volume, recordes e consistência se montam sozinhos."
          action={<Link to="/treino" className="btn btn--primary">Ver meus treinos</Link>}
        />
      </Screen>
    );
  }

  const now = new Date();
  const since = periodStart(period, now);
  const weights = weightSeries(measurements, since);
  const lastWeight = weights[weights.length - 1];
  const options = exerciseOptions(sessions, names);
  const exercise = options.find((o) => o.id === picked) ?? options[0];
  const series = exercise ? maxLoadSeries(sessions, exercise.id, since) : [];
  const summary = loadSummary(series);
  const weeks = weeklySets(sessions, now, 6);
  const rec = records(sessions, now, names);
  const cons = consistency(sessions, since, now);
  const badges = achievements(sessions, measurements[0]?.weight_kg ?? null);
  // Peso mais recente de todos (não só do período), para comparar a carga com o corpo de hoje.
  const relative = summary ? relativeText(summary.current, measurements[0]?.weight_kg) : null;
  const lineLabel = summary && exercise
    ? `Carga máxima em ${exercise.name}: ${kg(series[0].load)} para ${kg(summary.current)} kg (${deltaText(summary)})`
    : 'Sem registros neste período';

  return (
    <Screen title="Evolução" className="evo">
      <RewindCard />
      <div className="evo__periods" role="group" aria-label="Período">
        {PERIODS.map((p) => (
          <button key={p} type="button" aria-pressed={p === period} className={`evo__period${p === period ? ' is-on' : ''}`} onClick={() => setPeriod(p)}>
            {p === period && <m.span layoutId="evo-period" className="evo__period-pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
            <span>{PERIOD_LABEL[p]}</span>
          </button>
        ))}
      </div>

      <div className="evo__grid">
        <GlassCard className="glass--violet evo__weight">
          <div className="evo__load-head">
            <span className="evo__tile-title"><Icon name="ruler" size={18} weight="duotone" />Peso corporal</span>
            <span className="form-note">{PERIOD_LABEL[period]}</span>
          </div>
          {lastWeight ? (
            <>
              <div className="evo__load-row"><BigNumber value={lastWeight.weightKg} /><span className="evo__unit">kg</span><span className="evo__delta evo__delta--neutral">{weightDeltaText(weights)}</span></div>
              <LineChart values={weights.map((p) => p.weightKg)} color="var(--violet-light)" ariaLabel={`Peso corporal: ${weights.map((p) => `${dayLabel(p.measuredOn)}, ${kg(p.weightKg)} kg`).join('; ')}`} />
              <div className="evo__axis"><span>{dayLabel(weights[0].measuredOn)}</span><span>{dayLabel(lastWeight.measuredOn)}</span></div>
            </>
          ) : (
            <p className="form-note evo__none">Registre seu peso para acompanhar a tendência neste período. <Link to="/corpo">Registrar medidas</Link></p>
          )}
        </GlassCard>
        {sessions.length > 0 && (
        <>
        <GlassCard className="glass--hero evo__load">
          <div className="evo__load-head">
            <label className="evo__pick">
              <select aria-label="Exercício" value={exercise?.id} onChange={(e) => setPicked(e.target.value)}>
                {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <Icon name="chevron-right" size={16} />
            </label>
            <span className="form-note">carga máxima</span>
          </div>
          {summary ? (
            <>
              <div className="evo__load-row">
                <BigNumber value={summary.current} />
                <span className="evo__unit">kg</span>
                <span className="evo__delta">{deltaText(summary)}</span>
              </div>
              {relative && <p className="evo__relative">{relative}</p>}
              <LineChart key={`${exercise?.id}-${period}`} values={series.map((p) => p.load)} ariaLabel={lineLabel} />
              <div className="evo__axis"><span>{shortDate(series[0].date)}</span><span>{shortDate(series[series.length - 1].date)}</span></div>
            </>
          ) : (
            <p className="form-note evo__none">Nenhum treino com {exercise?.name} em {PERIOD_TEXT[period]}. Tente um período maior.</p>
          )}
        </GlassCard>

        <GlassCard className="glass--cyan evo__tile">
          <span className="evo__tile-title"><Icon name="chart" size={18} weight="duotone" />Volume semanal</span>
          <BarChart values={weeks} ariaLabel={`Séries por semana, as últimas 6: ${weeks.join(', ')}`} />
          <span className="evo__tile-note"><strong>{weeks[weeks.length - 1]}</strong> {weeks[weeks.length - 1] === 1 ? 'série' : 'séries'} esta semana</span>
        </GlassCard>

        <GlassCard className="glass--orange evo__tile">
          <span className="evo__tile-title"><Icon name="trophy" size={18} weight="duotone" />Recordes</span>
          <span className="evo__tile-big">{rec.count}<small> esta semana</small></span>
          <span className="evo__tile-note">{rec.count ? listText(rec.names, 3) : 'Bata sua melhor carga para aparecer aqui'}</span>
        </GlassCard>

        <GlassCard className="evo__cons">
          <span className="evo__cons-text">
            <strong>Consistência</strong>
            <span>{cons.count} {cons.count === 1 ? 'treino' : 'treinos'} em {PERIOD_TEXT[period]}</span>
          </span>
          <span className="evo__dots" role="img" aria-label={`Dias treinados nas últimas 4 semanas: ${cons.days.filter(Boolean).length}`}>
            {cons.days.map((on, i) => <span key={i} className={`evo__dot${on ? ' is-on' : ''}`} style={{ animationDelay: `${i * 18}ms` }} />)}
          </span>
        </GlassCard>
        </>
        )}
      </div>

      {sessions.length > 0 && (
        <section className="evo__badges" aria-labelledby="evo-badges">
          <h2 id="evo-badges" className="evo__badges-title">Conquistas <span>{badges.filter((b) => b.done).length} de {badges.length}</span></h2>
          <ul aria-label="Conquistas">
            {badges.map((b) => (
              <li key={b.id} className={`achv${b.done ? ' is-done' : ''}`}>
                <span className="achv__icon" aria-hidden="true"><Icon name={b.done ? 'trophy' : 'lock'} size={20} weight={b.done ? 'fill' : 'regular'} /></span>
                <strong>{b.title}</strong>
                <span className="achv__text">{b.progress ?? b.text}</span>
                <span className="sr-only">{b.done ? 'conquistada' : 'ainda não'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
