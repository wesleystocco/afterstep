import { useState } from 'react';
import { Icon } from '../ui/icons';

/** Um código de convite grande, fácil de ditar, com botão de copiar. */
export function InviteCode({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="invite-code">
      <strong className="invite-code__value" aria-label={label ? `${label}: ${code.split('').join(' ')}` : undefined}>{code}</strong>
      <button type="button" className="invite-code__copy" aria-label={copied ? 'Copiado' : `Copiar ${code}`}
        onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } }}>
        <Icon name={copied ? 'check' : 'list'} size={16} weight="bold" />
        <span>{copied ? 'Copiado' : 'Copiar'}</span>
      </button>
    </span>
  );
}
