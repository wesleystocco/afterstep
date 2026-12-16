import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { checkSignOut, signOut } from '../auth/auth';
import { useAuth } from '../auth/AuthProvider';
import type { Goal } from '../db/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Toggle } from '../ui/Toggle';
import pkg from '../../package.json';
import { getProfile, saveProfile, setBodyConsent, setNutritionConsent } from './profile';
import './profile.css';

const GOALS: Array<[Goal, string]> = [
  ['hipertrofia', 'Hipertrofia'], ['forca', 'Força'], ['condicionamento', 'Condicionamento'], ['saude', 'Saúde geral'],
];

export function ProfileScreen() {
  const { email, isAdmin } = useAuth();
  const navigate = useNavigate();
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  useEffect(() => { if (profile) setName(profile.display_name ?? ''); }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (profile === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;

  async function update(patch: Parameters<typeof saveProfile>[0]) {
    await saveProfile(patch);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  async function changePermission(change: (on: boolean) => Promise<void>, on: boolean) {
    try {
      await change(on);
      setPermissionError(null);
    } catch {
      setPermissionError('Não foi possível salvar a permissão. Tente novamente.');
    }
  }

  async function leave(force: boolean) {
    if ((await signOut({ force })) === 'done') navigate('/entrar', { replace: true });
    else setPending((await checkSignOut()).pending);
  }

  return (
    <Screen title="Perfil">
      <p className="form-note">{email}</p>
      <GlassCard>
        <Field id="name" label="Nome" value={name} onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() !== (profile?.display_name ?? '') && update({ display_name: name.trim() || null })} />
        <span className="field__label">Objetivo</span>
        <div className="week week--pick" role="radiogroup" aria-label="Objetivo">
          {GOALS.map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={profile?.goal === value}
              className={`chip ${profile?.goal === value ? 'chip--on' : ''}`} onClick={() => update({ goal: value })}>{label}</button>
          ))}
        </div>
        <span className="field__label" style={{ marginTop: 12, display: 'block' }}>Dias de treino por semana</span>
        <div className="week week--pick" role="radiogroup" aria-label="Dias por semana">
          {[2, 3, 4, 5, 6].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={profile?.days_per_week === d}
              className={`chip ${profile?.days_per_week === d ? 'chip--on' : ''}`} onClick={() => update({ days_per_week: d })}>{d}</button>
          ))}
        </div>
        {saved && <p className="form-note" role="status">Salvo</p>}
      </GlassCard>

      <GlassCard>
        <h2>Privacidade e permissões</h2>
        <p className="form-note">Desligar uma permissão oculta a função e interrompe novos registros. Seus dados existentes não são apagados.</p>
        <div className="consent__row">
          <div><strong>Medidas corporais</strong><div className="form-note">Peso e medidas</div></div>
          <Toggle label="Medidas corporais" checked={profile?.consent?.optional.body === true} onChange={(on) => void changePermission(setBodyConsent, on)} />
        </div>
        <div className="consent__row">
          <div><strong>Nutrição</strong><div className="form-note">Água e recursos de nutrição</div></div>
          <Toggle label="Nutrição" checked={profile?.consent?.optional.nutrition === true} onChange={(on) => void changePermission(setNutritionConsent, on)} />
        </div>
        {permissionError && <p className="form-error" role="alert">{permissionError}</p>}
      </GlassCard>

      <p className="form-note">Para mudar a ficha depois de trocar o objetivo, edite em Treino. As fichas atuais não são alteradas.</p>
      <p><Link to="/termos">Termos</Link> · <Link to="/privacidade-politica">Privacidade</Link></p>
      {isAdmin && <p><Link to="/admin">Painel de administrador</Link></p>}

      {pending !== null ? (
        <GlassCard className="session__error" role="alert">
          <strong>Você tem {pending} {pending === 1 ? 'item' : 'itens'} que ainda não {pending === 1 ? 'foi enviado' : 'foram enviados'}. Sair agora vai perdê-los.</strong>
          <div className="stack" style={{ marginTop: 12 }}>
            <Button variant="danger" onClick={() => leave(true)}>Sair mesmo assim</Button>
            <Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button>
          </div>
        </GlassCard>
      ) : (
        <Button variant="ghost" onClick={() => leave(false)}>Sair da conta</Button>
      )}
      <p className="form-note">AFTERSTEP beta · versão {pkg.version}</p>
    </Screen>
  );
}
