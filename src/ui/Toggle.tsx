import './Toggle.css';

export function Toggle({
  checked, onChange, label, disabled = false,
}: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      className={`toggle ${checked ? 'toggle--on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle__text">{checked ? 'ON' : 'OFF'}</span>
      <span className="toggle__knob" />
    </button>
  );
}
