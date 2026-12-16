import { m } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/local';
import { haptic } from '../fx/haptics';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { localDay } from '../water/water';
import { dayLabel, dec, latestMeasurement, parseDecimal, saveMeasurement, SOURCES, stepWeight } from './body';
import './body.css';

type Source = typeof SOURCES[number];
type Field = 'weight' | 'bodyFat' | 'waist' | 'arm' | 'thigh';
const FIELDS: Record<Field, { label: string; min: number; max: number; unit: string }> = {
  weight: { label: 'Peso', min: 20, max: 500, unit: 'kg' },
  bodyFat: { label: 'Gordura corporal', min: 0, max: 70, unit: '%' },
  waist: { label: 'Cintura', min: 0, max: 300, unit: 'cm' },
  arm: { label: 'Braço direito', min: 0, max: 300, unit: 'cm' },
  thigh: { label: 'Coxa direita', min: 0, max: 300, unit: 'cm' },
};
const rangeText = (f: Field) => `${FIELDS[f].label}: use um número de ${FIELDS[f].min} a ${FIELDS[f].max}${FIELDS[f].unit === '%' ? '%' : ` ${FIELDS[f].unit}`}.`;
const OPTIONAL: Array<{ key: 'waist' | 'arm' | 'thigh'; label: string }> = [
  { key: 'waist', label: 'Cintura' }, { key: 'arm', label: 'Braço direito' }, { key: 'thigh', label: 'Coxa direita' },
];
const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : dec(n));

export function MeasureScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [weight, setWeight] = useState('');
  const [source, setSource] = useState<Source>('Manual');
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
    const base = parseDecimal(weight, 20, 500) ?? 70;
    setWeight(dec(stepWeight(base, dir)));
    haptic('tap');
  };

  const save = async () => {
    setError(null);
    const read = (f: Field, text: string, required = false): number | null | 'bad' => {
      if (!text.trim()) return required ? 'bad' : null;
      return parseDecimal(text, FIELDS[f].min, FIELDS[f].max) ?? 'bad';
    };
    const values = {
      weight: read('weight', weight, true),
      bodyFat: source === 'BIA' ? read('bodyFat', fat) : null,
      waist: read('waist', extra.waist), arm: read('arm', extra.arm), thigh: read('thigh', extra.thigh),
    };
    const wrong = (Object.keys(values) as Field[]).find((f) => values[f] === 'bad');
    if (wrong) { setError(rangeText(wrong)); return; }
    const v = values as Record<Field, number | null>;
    setBusy(true);
    try {
      await saveMeasurement({
        id, measuredOn: id ? day : undefined, weightKg: v.weight!, source,
        bodyFatPct: v.bodyFat, waistCm: v.waist, armCm: v.arm, thighCm: v.thigh,
      });
      haptic('success');
      navigate('/corpo');
    } catch {
      setError('Não foi possível salvar. Confira os valores e tente de novo.');
    } finally {
      setBusy(false);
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
              <span className="measure__source-text">{s}</span>
            </button>
          ))}
        </div>
        {source === 'BIA' && (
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
