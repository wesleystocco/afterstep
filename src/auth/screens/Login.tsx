import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { authMessage, signIn } from '../auth';
import { afterSignIn } from '../../gym/pending';
import { AuthShell, PasswordField } from './AuthHero';

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    sessionStorage.getItem('afterstep:disabled') ? authMessage.disabled : null,
  );
  const [busy, setBusy] = useState(false);
  const [wrongPassword, setWrongPassword] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setWrongPassword(false);
    sessionStorage.removeItem('afterstep:disabled');
    const res = await signIn(email.trim(), password);
    setBusy(false);
    if (res.ok) navigate(afterSignIn(), { replace: true });
    else {
      setError(authMessage[res.reason]);
      setWrongPassword(res.reason === 'invalid');
    }
  }

  return (
    <AuthShell subtitle="Treino que se adapta a você.">
      <h1 className="auth__title">Entrar</h1>
      <p className="auth__lead">Seus treinos, sua água e sua comida continuam de onde você parou.</p>
      <form onSubmit={submit} className="auth__form">
        <Field id="email" label="E-mail" type="email" autoComplete="email" inputMode="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Senha" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        {/* Ainda não há "Esqueci a senha": depende de um SMTP próprio no Supabase (docs/AUTOMATICO.md). */}
        {wrongPassword && <p className="form-note">Esqueceu a senha? Fale com quem enviou seu convite: ainda não dá para trocar pelo app.</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
      </form>
      <div className="auth__other">
        <p>Primeira vez aqui?</p>
        <Link className="btn btn--ghost auth__alt" to="/cadastro">Criar conta com convite</Link>
      </div>
    </AuthShell>
  );
}
