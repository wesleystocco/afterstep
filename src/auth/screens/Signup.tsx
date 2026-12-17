import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { GlassCard } from '../../ui/GlassCard';
import { Screen } from '../../ui/Screen';
import { authMessage, signUpWithInvite } from '../auth';
import { clearPendingGymCode, pendingGymCode } from '../../gym/pending';
import { AuthHero } from './AuthHero';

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
    <Screen className="auth">
      <AuthHero subtitle={fromGym ? 'Sua academia usa o AFTERSTEP. O código dela já está preenchido.' : 'O acesso é por convite durante o beta.'} />
      <GlassCard className="glass--hero">
        <h1 className="screen__title">Criar conta</h1>
        <form onSubmit={submit}>
          <Field id="code" label="Código de convite" autoCapitalize="characters" required
            value={code} onChange={(e) => setCode(e.target.value)} />
          <Field id="email" label="E-mail" type="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field id="password" label="Senha (mínimo 8 caracteres)" type="password" autoComplete="new-password"
            required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit" disabled={busy}>{busy ? 'Criando…' : 'Criar conta'}</Button>
        </form>
      </GlassCard>
      <p className="form-note auth__switch">Já tem conta? <Link to="/entrar">Entrar</Link></p>
    </Screen>
  );
}
