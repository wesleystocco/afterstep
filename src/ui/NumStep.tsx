import './numstep.css';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Botões − e + em volta de um número. "of" entra no rótulo para o leitor de tela (ex.: "Séries de Supino reto"). */
export function NumStep({
  label, of, value, min, max, step = 1, format = String, onChange,
}: {
  label: string; of?: string; value: number; min: number; max: number; step?: number;
  format?: (v: number) => string; onChange: (v: number) => void;
}) {
  const lower = label.toLowerCase();
  const suffix = of ? ` de ${of}` : '';
  const round = (v: number) => Math.round(v * 100) / 100;
  return (
    <div role="group" aria-label={`${label}${suffix}`} className="num-step">
      <span className="num-step__label" aria-hidden="true">{label}</span>
      <div className="num-step__row">
        <button type="button" aria-label={`Diminuir ${lower}${suffix}`} disabled={value <= min}
          onClick={() => onChange(clamp(round(value - step), min, max))}>−</button>
        <output aria-live="polite">{format(value)}</output>
        <button type="button" aria-label={`Aumentar ${lower}${suffix}`} disabled={value >= max}
          onClick={() => onChange(clamp(round(value + step), min, max))}>+</button>
      </div>
    </div>
  );
}
