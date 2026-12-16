import { stepText } from '../lib/format';
import './Stepper.css';

export function Stepper({
  label, value, onChange, step, min = 0, inputMode = 'decimal',
}: {
  label: string; value: string; onChange: (v: string) => void; step: number; min?: number;
  inputMode?: 'decimal' | 'numeric';
}) {
  return (
    <div className="stepper">
      <span className="stepper__label">{label}</span>
      <div className="stepper__row">
        <button type="button" aria-label={`Diminuir ${label}`} onClick={() => onChange(stepText(value, -step, min))}>−</button>
        <input aria-label={label} inputMode={inputMode} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" aria-label={`Aumentar ${label}`} onClick={() => onChange(stepText(value, step, min))}>+</button>
      </div>
    </div>
  );
}
