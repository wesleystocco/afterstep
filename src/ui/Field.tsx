import type { InputHTMLAttributes } from 'react';
import './ui.css';

export function Field({ label, id, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }) {
  return (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <input id={id} className="field__input" {...rest} />
    </label>
  );
}
