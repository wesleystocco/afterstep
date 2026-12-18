import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { BodyMeasurement, Profile } from '../db/types';
import { bodyEnabled, getProfile, setBodyConsent } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { dayLabel, dec, leanMass, listMeasurements, removeMeasurement, weightChange } from './body';
import { bodyTypeTitle, Silhouette } from './BodyTypePicker';
import { askDailyWeight, setAskDailyWeight, trendText, weightTrend } from './daily';
import { WeightChart } from './WeightChart';
import { NumbersPanel } from '../formulas/NumbersPanel';
import { heightText, QuickBody } from './QuickBody';
import './body.css';

export { dayLabel, dec } from './body';

const PERIODS: Array<[string, number | null]> = [['7 dias', 7], ['30 dias', 30], ['90 dias', 90], ['Tudo', null]];

function changeText(delta: number | null): string | null {
  if (delta === null) return null;
  if (delta === 0) return 'igual à medida anterior';
  return `${dec(Math.abs(delta))} kg a ${delta > 0 ? 'mais' : 'menos'} que a medida anterior`;
}

/** Valor mais recente de cada medida opcional (a lista vem da mais nova para a mais antiga). */
function latestOf(rows: BodyMeasurement[], key: 'waist_cm' | 'arm_cm' | 'thigh_cm'): number | null {
  return rows.find((r) => r[key] !== null)?.[key] ?? null;
}

async function load() {
  const profile = await getProfile();
  return { enabled: bodyEnabled(profile), profile, rows: bodyEnabled(profile) ? await listMeasurements() : [], askDaily: await askDailyWeight() };
}

export function BodyScreen() {
  const data = useLiveQuery(load, []);
  const [deleting, setDeleting] = useState<BodyMeasurement | null>(null);
  const [quick, setQuick] = useState(false);
  const [period, setPeriod] = useState<number | null>(30);
  const quickSheet = (
    <Sheet open={quick} onClose={() => setQuick(false)} title="Descrever meu corpo">
      <QuickBody onDone={() => setQuick(false)} />
    </Sheet>
  );

  if (!data) return <Screen title="Corpo"><Skeleton height="200px" /></Screen>;
  if (!data.enabled) {
    return (
      <Screen title="Corpo" className="screen--violet">
        <EmptyState
          icon="ruler" title="Ative Medidas corporais"
          text="Peso e medidas ficam guardados na sua conta e só você vê. Você pode desligar quando quiser em Privacidade."
          action={<Button onClick={() => setBodyConsent(true)}>Ativar</Button>}
        />
      </Screen>
    );
  }

  const { rows } = data;
  const register = (
    <Link to="/corpo/medir" className="btn btn--primary body__register">
      <Icon name="plus" size={18} weight="bold" /> Registrar medidas
    </Link>
  );
  if (rows.length === 0) {
    return (
      <Screen title="Corpo" className="screen--violet">
        <EmptyState icon="ruler" title="Nenhuma medida ainda" text="Registre seu peso para ver a tendência e o histórico aqui. Sem fita nem balança? Descreva seu corpo em segundos."
          action={<div className="stack body__empty-actions">{register}<Button variant="ghost" onClick={() => setQuick(true)}>Descrever meu corpo</Button></div>} />
        {quickSheet}
      </Screen>
    );
  }

  const latest = rows[0];
  const trend = weightTrend(rows, period);
  const trendLine = trendText(trend.delta, period);
  const change = changeText(weightChange(rows));
  const bia = rows.find((r) => r.source === 'BIA' && r.body_fat_pct !== null);
  const tiles = [
    { label: 'Cintura', value: latestOf(rows, 'waist_cm') },
    { label: 'Braço', value: latestOf(rows, 'arm_cm') },
    { label: 'Coxa', value: latestOf(rows, 'thigh_cm') },
  ];

  return (
    <Screen title="Corpo" className="screen--violet body">
      <div className="body__grid">
        <GlassCard className="glass--violet body__weight">
          <div className="body__weight-head">
            <span className="eyebrow eyebrow--violet">PESO</span>
            <span className="form-note">Método: {latest.source}</span>
          </div>
          <div className="body__weight-row">
            <span className="body__big">{dec(latest.weight_kg)}</span><span className="body__unit">kg</span>
          </div>
          <p className="form-note body__when">
            {dayLabel(latest.measured_on)}
            {change && <> · <span>{change}</span></>}
          </p>
          {rows.length > 1 && (
            <div className="body__trend">
              <div className="body__periods" role="radiogroup" aria-label="Período do gráfico">
                {PERIODS.map(([label, days]) => (
                  <button key={label} type="button" role="radio" aria-checked={period === days}
                    className={`body__period${period === days ? ' is-on' : ''}`} onClick={() => setPeriod(days)}>{label}</button>
                ))}
              </div>
              {trend.points.length > 0
                ? <WeightChart points={trend.points} label={period === null ? 'Peso desde a primeira medida' : `Peso em ${period} dias`} />
                : <p className="form-note">Nenhuma pesagem nesse período.</p>}
              {trendLine && <p className="body__trend-text">{trendLine}</p>}
            </div>
          )}
          <label className="body__daily">
            <input type="checkbox" checked={data.askDaily} onChange={(e) => void setAskDailyWeight(e.target.checked)} />
            <span>Perguntar meu peso todo dia</span>
          </label>
        </GlassCard>

        <NumbersPanel kg={latest.weight_kg} cm={data.profile?.height_cm} sex={data.profile?.sex}
          birthYear={data.profile?.birth_year} daysPerWeek={data.profile?.days_per_week} className="body__numbers" />

        <PhysiqueCard profile={data.profile} onEdit={() => setQuick(true)} />

        <div className="body__tiles">
          {tiles.map((t) => (
            <GlassCard key={t.label} className="body__tile">
              <span className="form-note">{t.label}</span>
              <strong>{t.value === null ? '—' : <>{dec(t.value)}<small>cm</small></>}</strong>
            </GlassCard>
          ))}
        </div>

        {bia && (
          <GlassCard className="body__bia">
            <Ring
              value={bia.body_fat_pct! / 100} size={96} stroke={10} label={`${dec(bia.body_fat_pct!)}%`}
              ariaLabel={`Gordura corporal ${dec(bia.body_fat_pct!)}%, bioimpedância`}
            />
            <div className="body__bia-text">
              <span className="eyebrow eyebrow--violet">AVALIAÇÃO · {dayLabel(bia.measured_on).toUpperCase()}</span>
              <span className="badge">BIA</span>
              <strong>{`${dec(leanMass(bia.weight_kg, bia.body_fat_pct)!)} kg`}</strong>
              <span className="form-note">massa magra</span>
              <p className="form-note">Varia com hidratação e horário. Compare só com o mesmo aparelho.</p>
            </div>
          </GlassCard>
        )}

        <div className="body__history-wrap">
          <div className="section-head body__history-head">
            <h2>Histórico</h2>
            {register}
          </div>
          <ul className="body__history" aria-label="Histórico de medidas">
            {rows.map((r) => (
              <li key={r.id} className="body__row">
                <span className="body__row-date">{dayLabel(r.measured_on)}</span>
                <span className="body__row-main">
                  <strong>{dec(r.weight_kg)} kg</strong>
                  <span className="form-note">
                    {[r.source, r.body_fat_pct !== null && `${dec(r.body_fat_pct)}% gordura`, r.waist_cm !== null && `cintura ${dec(r.waist_cm)}`]
                      .filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Link to={`/corpo/medir/${r.id}`} className="body__icon-btn" aria-label={`Editar medida de ${dayLabel(r.measured_on)}`}>
                  <Icon name="edit" size={18} />
                </Link>
                <button type="button" className="body__icon-btn" aria-label={`Excluir medida de ${dayLabel(r.measured_on)}`} onClick={() => setDeleting(r)}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {quickSheet}
      <Sheet open={deleting !== null} onClose={() => setDeleting(null)} title="Excluir esta medida?">
        <p className="form-note">{deleting && `${dayLabel(deleting.measured_on)} · ${dec(deleting.weight_kg)} kg. Ela some do histórico e dos gráficos.`}</p>
        <div className="stack">
          <Button variant="danger" onClick={async () => { if (deleting) await removeMeasurement(deleting.id); setDeleting(null); }}>Excluir</Button>
          <Button variant="ghost" onClick={() => setDeleting(null)}>Cancelar</Button>
        </div>
      </Sheet>
    </Screen>
  );
}

/** Altura e tipo de físico do corpo rápido, com a chamada para montar o treino. */
function PhysiqueCard({ profile, onEdit }: { profile: Profile | undefined; onEdit: () => void }) {
  const type = profile?.body_type ?? null;
  const height = profile?.height_cm ?? null;
  return (
    <section aria-label="Seu físico" className="body__physique-wrap">
      <GlassCard className="body__physique">
        {type ? <Silhouette type={type} /> : <span className="body__physique-empty" aria-hidden="true"><Icon name="user" size={26} /></span>}
        <div className="body__physique-text">
          <span className="form-note">Seu físico</span>
          {type
            ? <strong>{bodyTypeTitle(type)}{height ? <span className="body__physique-h">{heightText(height)}</span> : null}</strong>
            : <strong>Ainda não descrito</strong>}
          <div className="body__physique-actions">
            <button type="button" className="pill-link" onClick={onEdit}>{type ? 'Mudar' : 'Descrever meu corpo'}</button>
            {type && <Link to="/treino/montar" className="pill-link pill-link--lime"><Icon name="sparkle" size={14} weight="fill" />Montar meu treino</Link>}
          </div>
        </div>
      </GlassCard>
    </section>
  );
}
