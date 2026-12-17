import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { GlassCard } from '../../ui/GlassCard';
import { Screen } from '../../ui/Screen';
import { authMessage, signIn } from '../auth';
import { afterSignIn } from '../../gym/pending';
import { AuthHero } from './AuthHero';

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    sessionStorage.getItem('afterstep:disabled') ? authMessage.disabled : null,
  );
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    sessionStorage.removeItem('afterstep:disabled');
    const res = await signIn(email.trim(), password);
    setBusy(false);
    if (res.ok) navigate(afterSignIn(), { replace: true });
    else setError(authMessage[res.reason]);
  }

  return (
    <Screen className="auth">
      <AuthHero subtitle="Treino que se adapta a você." />
      <GlassCard className="glass--hero">
        <h1 className="screen__title">Entrar</h1>
        <form onSubmit={submit}>
          <Field id="email" label="E-mail" type="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field id="password" label="Senha" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
        </form>
      </GlassCard>
      <p className="form-note auth__switch">Tem um convite? <Link to="/cadastro">Criar conta</Link></p>
    </Screen>
  );
}
