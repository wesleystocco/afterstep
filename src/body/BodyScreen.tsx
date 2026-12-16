import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProfile, bodyEnabled } from '../profile/profile';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { latestMeasurement, listMeasurements, parseDecimal, removeMeasurement, saveMeasurement } from './body';
import './body.css';

const OPTIONAL_FIELDS = [
  { key: 'bodyFatPct', label: 'Gordura corporal', unit: '%' },
  { key: 'waistCm', label: 'Cintura', unit: 'cm' },
  { key: 'armCm', label: 'Braço direito', unit: 'cm' },
  { key: 'thighCm', label: 'Coxa direita', unit: 'cm' },
] as const;

type OptionalKey = typeof OPTIONAL_FIELDS[number]['key'];

export function BodyScreen() {
  const navigate = useNavigate();
  const profile = useLiveQuery(() => getProfile(), []);
  const rows = useLiveQuery(async () => bodyEnabled(await getProfile()) ? listMeasurements() : [], [profile?.consent?.optional.body]);
  const [weight, setWeight] = useState('');
  const [source, setSource] = useState<'Manual' | 'BIA'>('Manual');
  const [editingId, setEditingId] = useState<string | undefined>();
  const [editingDate, setEditingDate] = useState<string | undefined>();
  const [values, setValues] = useState<Record<OptionalKey, string>>({
    bodyFatPct: '', waistCm: '', armCm: '', thighCm: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bodyEnabled(profile)) return;
    void latestMeasurement().then((latest) => {
      if (latest) setWeight(String(latest.weight_kg).replace('.', ','));
    });
  }, [profile?.consent?.optional.body]);

  if (profile === undefined) return <Screen title="Medidas corporais"><Skeleton height="200px" /></Screen>;

  if (!bodyEnabled(profile)) {
    return (
      <Screen title="Medidas corporais">
        <GlassCard>
          <h2>Ative Medidas corporais</h2>
          <p className="form-note">Esta função pertence à permissão de Dados corporais.</p>
          <Button onClick={() => navigate('/perfil')}>Ir para Privacidade</Button>
        </GlassCard>
      </Screen>
    );
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const weightKg = parseDecimal(weight, 20, 500);
      if (weightKg === null) throw new Error('Informe um peso entre 20 e 500 kg');
      const parsed: Record<OptionalKey, number | null> = { bodyFatPct: null, waistCm: null, armCm: null, thighCm: null };
      for (const field of OPTIONAL_FIELDS) {
        if (field.key === 'bodyFatPct' && source !== 'BIA') continue;
        if (values[field.key].trim()) {
          const max = field.key === 'bodyFatPct' ? 70 : 300;
          const value = parseDecimal(values[field.key], 0, max);
          if (value === null) throw new Error(`${field.label} inválida`);
          parsed[field.key] = value;
        }
      }
      await saveMeasurement({
        id: editingId,
        measuredOn: editingDate,
        weightKg,
        source,
        bodyFatPct: parsed.bodyFatPct,
        waistCm: parsed.waistCm,
        armCm: parsed.armCm,
        thighCm: parsed.thighCm,
      });
      setEditingId(undefined);
      setEditingDate(undefined);
      setValues({ bodyFatPct: '', waistCm: '', armCm: '', thighCm: '' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Registrar medidas" className="body-screen">
      <GlassCard className="body__weight-card">
        <span className="eyebrow">Peso de hoje</span>
        <div className="body__weight">
          <button type="button" aria-label="Diminuir 0,1 kg" disabled={parseDecimal(weight, 20.1, 500) === null} onClick={() => {
            const value = parseDecimal(weight, 20.1, 500);
            if (value !== null) setWeight(String(Math.round((value - 0.1) * 10) / 10).replace('.', ','));
          }}>−</button>
          <strong><input aria-label="Peso em quilogramas" inputMode="decimal" placeholder="—" value={weight} onChange={(e) => setWeight(e.target.value)} /><small>kg</small></strong>
          <button type="button" aria-label="Aumentar 0,1 kg" disabled={parseDecimal(weight, 20, 499.9) === null} onClick={() => {
            const value = parseDecimal(weight, 20, 499.9);
            if (value !== null) setWeight(String(Math.round((value + 0.1) * 10) / 10).replace('.', ','));
          }}>+</button>
        </div>
        <div className="body__source" role="group" aria-label="Origem da medida">
          {(['Manual', 'BIA'] as const).map((option) => (
            <button type="button" aria-pressed={source === option} className={source === option ? 'is-on' : ''} key={option} onClick={() => setSource(option)}>{option}</button>
          ))}
        </div>
      </GlassCard>

      {OPTIONAL_FIELDS.filter((field) => field.key !== 'bodyFatPct' || source === 'BIA').map((field) => (
        <label className="body__field" key={field.key}>
          <span>{field.label}</span>
          <input
            inputMode="decimal"
            value={values[field.key]}
            placeholder="—"
            onChange={(e) => setValues((cur) => ({ ...cur, [field.key]: e.target.value }))}
          />
          <small>{field.unit}</small>
        </label>
      ))}

      {error && <p className="form-error" role="alert">{error}</p>}
      <Button className="btn--cta body__save" disabled={busy} onClick={save}>{editingId ? 'Atualizar medidas' : 'Salvar medidas'}</Button>
      {editingId && <Button variant="ghost" onClick={() => { setEditingId(undefined); setEditingDate(undefined); }}>Cancelar edição</Button>}

      {rows && rows.length > 0 && (
        <section className="body__history">
          <span className="eyebrow">Histórico</span>
          {rows.slice(0, 10).map((row) => (
            <GlassCard className="body__row" key={row.id}>
              <div>
                <strong>{String(row.weight_kg).replace('.', ',')} kg</strong>
                <p className="form-note">{row.source} · {row.measured_on}</p>
              </div>
              <div className="body__row-actions">
                <button type="button" aria-label="Editar medida" onClick={() => {
                  setEditingId(row.id);
                  setEditingDate(row.measured_on);
                  setWeight(String(row.weight_kg).replace('.', ','));
                  setSource(row.source);
                  setValues({
                    bodyFatPct: row.body_fat_pct == null ? '' : String(row.body_fat_pct).replace('.', ','),
                    waistCm: row.waist_cm == null ? '' : String(row.waist_cm).replace('.', ','),
                    armCm: row.arm_cm == null ? '' : String(row.arm_cm).replace('.', ','),
                    thighCm: row.thigh_cm == null ? '' : String(row.thigh_cm).replace('.', ','),
                  });
                }}><Icon name="edit" /></button>
                <button type="button" aria-label="Excluir medida" onClick={async () => {
                  try {
                    await removeMeasurement(row.id);
                    if (editingId === row.id) { setEditingId(undefined); setEditingDate(undefined); }
                  } catch {
                    setError('Não foi possível excluir esta medida.');
                  }
                }}><Icon name="trash" /></button>
              </div>
            </GlassCard>
          ))}
        </section>
      )}
    </Screen>
  );
}
