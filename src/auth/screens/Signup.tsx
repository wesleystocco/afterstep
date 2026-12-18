import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { authMessage, signUpWithInvite } from '../auth';
import { clearPendingGymCode, pendingGymCode } from '../../gym/pending';
import { AuthShell, PasswordField } from './AuthHero';

export function Signup() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const fromGym = pendingGymCode();
  const [code, setCode] = useState(fromGym ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await signUpWithInvite(email.trim(), password, code.trim());
    setBusy(false);
    if (res.ok) {
      clearPendingGymCode();
      navigate(fromGym && code.trim().toUpperCase() === fromGym ? '/academia' : '/', { replace: true });
    }
    else setError(authMessage[res.reason]);
  }

  return (
    <AuthShell subtitle="Treino que se adapta a você.">
      <h1 className="auth__title">Criar conta</h1>
      <p className="auth__lead">{fromGym ? 'Sua academia usa o AFTERSTEP. O código dela já está preenchido.' : 'O acesso é por convite durante o beta. Peça o código à sua academia ou a quem te indicou.'}</p>
      <form onSubmit={submit} className="auth__form">
        <Field id="code" label="Código de convite" autoCapitalize="characters" autoComplete="off" spellCheck={false} required
          value={code} onChange={(e) => setCode(e.target.value)} />
        <Field id="email" label="E-mail" type="email" autoComplete="email" inputMode="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Senha (mínimo 8 caracteres)" autoComplete="new-password"
          required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Criando…' : 'Criar conta'}</Button>
      </form>
      <div className="auth__other">
        <p>Já tem conta?</p>
        <Link className="btn btn--ghost auth__alt" to="/entrar">Entrar</Link>
      </div>
    </AuthShell>
  );
}
