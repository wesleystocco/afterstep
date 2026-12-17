import type { KeyboardEvent, ReactNode } from 'react';

/**
 * Abas acessíveis (padrão WAI-ARIA): só a aba ativa entra na ordem do Tab, as setas trocam de aba
 * (dando a volta), Home/End vão às pontas, e cada aba aponta para o seu painel.
 * O visual continua o do `.seg`/`.tabs` de quem usa.
 */
export function Tabs<K extends string>({ id, label, items, value, onChange, className = 'seg' }: {
  id: string;
  label: string;
  items: readonly (readonly [K, string])[];
  value: K;
  onChange: (key: K) => void;
  className?: string;
}) {
  const keys = items.map(([k]) => k);
  const go = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = keys.indexOf(value);
    const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const k = keys[(next + keys.length) % keys.length];
    onChange(k);
    document.getElementById(`${id}-tab-${k}`)?.focus();
  };
  return (
    <div className={className} role="tablist" aria-label={label}>
      {items.map(([k, text]) => (
        <button key={k} id={`${id}-tab-${k}`} type="button" role="tab" aria-selected={value === k} aria-controls={`${id}-panel`}
          tabIndex={value === k ? 0 : -1} className={value === k ? 'is-on' : ''} onClick={() => onChange(k)} onKeyDown={go}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** O painel da aba ativa: anunciado com o nome da aba e alcançável pelo Tab logo depois dela. */
export function TabPanel({ id, value, className, children }: { id: string; value: string; className?: string; children: ReactNode }) {
  return (
    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${value}`} tabIndex={0} className={className}>
      {children}
    </div>
  );
}
