import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/local';
import type { BodySource } from '../db/types';
import { haptic } from '../fx/haptics';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { localDay } from '../water/water';
import { latestMeasurement, parseDecimal, saveMeasurement, SOURCE_LABEL, stepWeight, type MeasurementField } from './body';
import { dayLabel, dec } from './BodyScreen';
import './body.css';

const SOURCES: BodySource[] = ['scale', 'bia', 'manual'];
const FIELDS: Record<MeasurementField, { label: string; range: string }> = {
  weight: { label: 'Peso', range: '20 a 400 kg' },
  bodyFat: { label: 'Gordura corporal', range: '2 a 75%' },
  waist: { label: 'Cintura', range: '30 a 250 cm' },
  arm: { label: 'Braço direito', range: '10 a 100 cm' },
  thigh: { label: 'Coxa direita', range: '20 a 150 cm' },
};
const OPTIONAL: Array<{ key: 'waist' | 'arm' | 'thigh'; label: string }> = [
  { key: 'waist', label: 'Cintura' }, { key: 'arm', label: 'Braço direito' }, { key: 'thigh', label: 'Coxa direita' },
];
const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : dec(n));

export function MeasureScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [weight, setWeight] = useState('');
  const [source, setSource] = useState<BodySource>('scale');
  const [fat, setFat] = useState('');
  const [extra, setExtra] = useState({ waist: '', arm: '', thigh: '' });
  const [day, setDay] = useState(localDay());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const row = id ? await db.body_measurements.get(id) : await latestMeasurement();
      if (!alive || !row) return;
      setWeight(dec(row.weight_kg));
      setSource(row.source);
      if (id) {
        setDay(row.measured_on);
        setFat(text(row.body_fat_pct));
        setExtra({ waist: text(row.waist_cm), arm: text(row.arm_cm), thigh: text(row.thigh_cm) });
      }
    })();
    return () => { alive = false; };
  }, [id]);

  const step = (dir: 1 | -1) => {
    const current = parseDecimal(weight);
    const base = current === null || Number.isNaN(current) ? 70 : current;
    setWeight(dec(stepWeight(base, dir)));
    haptic('tap');
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await saveMeasurement({
      weight: parseDecimal(weight) as number,
      source,
      bodyFat: parseDecimal(fat),
      waist: parseDecimal(extra.waist),
      arm: parseDecimal(extra.arm),
      thigh: parseDecimal(extra.thigh),
    }, new Date(), id);
    setBusy(false);
    if (res.ok) {
      haptic('success');
      navigate('/corpo');
    } else if (res.error === 'consent') {
      navigate('/corpo');
    } else {
      const f = FIELDS[res.error];
      setError(`${f.label}: use um número de ${f.range}, com até uma casa decimal.`);
    }
  };

  return (
    <Screen className="screen--violet measure">
      <header className="checkin__bar">
        <button type="button" className="checkin__back" aria-label="Voltar" onClick={() => navigate(-1)}><Icon name="chevron-left" /></button>
        <span className="checkin__title">{id ? 'Editar medidas' : 'Registrar medidas'}</span>
      </header>

      <GlassCard className="glass--violet measure__weight">
        <label className="measure__label" htmlFor="weight">Peso de hoje</label>
        <div className="measure__stepper">
          <button type="button" className="measure__step" aria-label="Diminuir 0,1 kg" onClick={() => step(-1)}>−</button>
          <span className="measure__value">
            <input
              id="weight" aria-label="Peso de hoje em kg" inputMode="decimal" autoComplete="off" placeholder="0,0"
              value={weight} onChange={(e) => setWeight(e.target.value)} size={5}
            />
            <span className="measure__unit">kg</span>
          </span>
          <button type="button" className="measure__step" aria-label="Aumentar 0,1 kg" onClick={() => step(1)}>+</button>
        </div>
        <div className="measure__sources" role="radiogroup" aria-label="Método de medição">
          {SOURCES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={s === source} className={`measure__source${s === source ? ' is-on' : ''}`} onClick={() => setSource(s)}>
              {s === source && <m.span layoutId="measure-source" className="measure__source-pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
              <span className="measure__source-text">{SOURCE_LABEL[s]}</span>
            </button>
          ))}
        </div>
        {source === 'bia' && (
          <label className="measure__row measure__row--fat">
            <span>Gordura corporal</span>
            <input aria-label="Gordura corporal em %" inputMode="decimal" placeholder="—" value={fat} onChange={(e) => setFat(e.target.value)} />
            <span className="measure__row-unit">%</span>
          </label>
        )}
      </GlassCard>

      <div className="measure__optional-head">
        <span>Medidas (opcional)</span>
        <span className="form-note">{dayLabel(day)}</span>
      </div>
      <div className="stack">
        {OPTIONAL.map((o) => (
          <label key={o.key} className="measure__row">
            <span>{o.label}</span>
            <input
              aria-label={`${o.label} em cm`} inputMode="decimal" placeholder="—" value={extra[o.key]}
              onChange={(e) => setExtra((x) => ({ ...x, [o.key]: e.target.value }))}
            />
            <span className="measure__row-unit">cm</span>
          </label>
        ))}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <Button className="btn--cta measure__save" disabled={busy} onClick={save}>Salvar medidas</Button>
    </Screen>
  );
}
