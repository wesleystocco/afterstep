import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { photoUrl } from '../../home/photos';
import { Icon } from '../../ui/icons';
import './auth.css';

/**
 * Topo das telas de entrada: a academia escura, a marca enorme em letra de cartaz e um degrau de luz
 * verde que se desenha uma vez (o "step" do nome). No celular é o topo; no computador, a metade esquerda.
 */
export function AuthHero({ subtitle }: { subtitle: string }) {
  return (
    <header className="auth-hero">
      <img className="auth-hero__photo" src={photoUrl('entrada')} alt="" decoding="async" />
      <div className="auth-hero__text">
        <p className="auth-hero__brand">AFTERSTEP</p>
        <svg className="auth-hero__step" viewBox="0 0 240 36" aria-hidden="true" focusable="false">
          <path d="M2 34 H70 V22 H140 V10 H238" pathLength={1} />
        </svg>
        <p className="auth-hero__sub">{subtitle}</p>
      </div>
    </header>
  );
}

/** Página de entrada inteira: foto e marca de um lado, o formulário numa folha do outro. */
export function AuthShell({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <main className="auth">
      <AuthHero subtitle={subtitle} />
      <section className="auth__panel">
        <div className="auth__inner">{children}</div>
      </section>
    </main>
  );
}

/** Campo de senha com o botão de mostrar e esconder o que foi digitado. */
export function PasswordField({ id, label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <div className="password">
        <input id={id} className="field__input" {...rest} type={shown ? 'text' : 'password'} />
        <button type="button" className="password__toggle" aria-label={shown ? 'Esconder senha' : 'Mostrar senha'} aria-pressed={shown}
          onClick={() => setShown((v) => !v)}>
          <Icon name={shown ? 'eye-off' : 'eye'} size={20} />
        </button>
      </div>
    </div>
  );
}
