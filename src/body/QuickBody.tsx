import { useEffect, useState } from 'react';
import type { BodyType } from '../db/types';
import { getProfile, saveProfile } from '../profile/profile';
import { Button } from '../ui/Button';
import { NumStep } from '../ui/NumStep';
import { BodyTypePicker } from './BodyTypePicker';
import { dec, latestMeasurement, saveMeasurement } from './body';

export const heightText = (cm: number) => `${dec(Math.round(cm) / 100)} m`;

/** Corpo rápido: altura, peso e tipo de físico, para quem não tem como medir. Vive dentro de um Sheet. */
export function QuickBody({ onDone }: { onDone: () => void }) {
  const [height, setHeight] = useState(170);
  const [weight, setWeight] = useState(70);
  const [lastWeight, setLastWeight] = useState<number | null>(null);
  const [type, setType] = useState<BodyType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const p = await getProfile();
      const last = await latestMeasurement();
      if (p?.height_cm) setHeight(Math.round(p.height_cm));
      if (p?.body_type) setType(p.body_type);
      if (last) { setWeight(last.weight_kg); setLastWeight(last.weight_kg); }
    })();
  }, []);

  async function save() {
    if (!type) return setError('Escolha o físico que mais parece com o seu');
    setSaving(true);
    await saveProfile({ height_cm: height, body_type: type });
    if (lastWeight === null || weight !== lastWeight) await saveMeasurement({ weightKg: weight, source: 'Manual' });
    onDone();
  }

  return (
    <div className="quickbody">
      <p className="form-note">Sem fita nem balança: uma estimativa já ajuda o plano de treino. Dá para trocar depois.</p>
      <div className="quickbody__nums">
        <NumStep label="Altura" value={height} min={120} max={230} format={heightText} onChange={setHeight} />
        <NumStep label="Peso" value={weight} min={20} max={300} step={0.5} format={(v) => `${dec(v)} kg`} onChange={setWeight} />
      </div>
      <BodyTypePicker value={type} onChange={(t) => { setType(t); setError(null); }} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button onClick={save} disabled={saving}>Salvar</Button>
    </div>
  );
}
