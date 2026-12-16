import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { BodyMeasurement } from '../db/types';
import { getProfile } from '../profile/profile';
import { Button } from '../ui/Button';
import { LineChart } from '../ui/charts';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { bodyEnabled, leanMass, listMeasurements, removeMeasurement, setBodyConsent, SOURCE_LABEL, weightChange } from './body';
import './body.css';

const DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
/** "2026-12-05" → "5 dez" */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return DATE.format(new Date(y, m - 1, d)).replace(' de ', ' ').replace('.', '');
}
export const dec = (n: number) => String(n).replace('.', ',');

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
  return { enabled: bodyEnabled(profile), rows: bodyEnabled(profile) ? await listMeasurements() : [] };
}

export function BodyScreen() {
  const data = useLiveQuery(load, []);
  const [deleting, setDeleting] = useState<BodyMeasurement | null>(null);

  if (!data) return <Screen title="Corpo"><Skeleton height="200px" /></Screen>;
  if (!data.enabled) {
    return (
      <Screen title="Corpo" className="screen--violet">
        <EmptyState
          icon="ruler" title="Ative medidas corporais"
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
        <EmptyState icon="ruler" title="Nenhuma medida ainda" text="Registre seu peso para ver a tendência e o histórico aqui." action={register} />
      </Screen>
    );
  }

  const latest = rows[0];
  const spark = rows.slice(0, 6).map((r) => r.weight_kg).reverse();
  const change = changeText(weightChange(rows));
  const bia = rows.find((r) => r.source === 'bia' && r.body_fat_pct !== null);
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
            <span className="form-note">Método: {SOURCE_LABEL[latest.source]}</span>
          </div>
          <div className="body__weight-row">
            <span className="body__big">{dec(latest.weight_kg)}</span><span className="body__unit">kg</span>
          </div>
          <p className="form-note body__when">
            {dayLabel(latest.measured_on)}
            {change && <> · <span>{change}</span></>}
          </p>
          {spark.length > 1 && (
            <LineChart
              values={spark} color="var(--violet-light)" height={80}
              ariaLabel={`Peso nas últimas ${spark.length} medidas, de ${dec(Math.min(...spark))} a ${dec(Math.max(...spark))} kg`}
            />
          )}
        </GlassCard>

        <div className="body__tiles">
          {tiles.map((t) => (
            <GlassCard key={t.label} className="body__tile">
              <span className="form-note">{t.label}</span>
              <strong>{t.value === null ? '—' : `${dec(t.value)} cm`}</strong>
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
                    {[SOURCE_LABEL[r.source], r.body_fat_pct !== null && `${dec(r.body_fat_pct)}% gordura`, r.waist_cm !== null && `cintura ${dec(r.waist_cm)}`]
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
