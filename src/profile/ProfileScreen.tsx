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
import { Icon } from '../ui/icons';
import { volumeContext, volumeKg } from '../coach/bodyweight';
import { cachedGym } from '../gym/gym';
import pkg from '../../package.json';
import { getProfile, saveProfile } from './profile';
import { GOAL_OPTIONS } from './goals';
import { PreferencesForm } from './PreferencesForm';
import { PhotoEditor } from './PhotoEditor';
import { AboutCard } from './AboutCard';
import { CoachProfileCard } from './CoachProfileCard';
import { db, getMeta, setMeta } from '../db/local';
import { REST_SOUND_KEY } from '../fx/beep';
import { Toggle } from '../ui/Toggle';
import { formatVolume } from '../lib/format';

async function loadStats() {
  const finished = (await db.workout_sessions.where('status').equals('finished').toArray()).filter((s) => s.deleted_at === null);
  const ids = new Set(finished.map((s) => s.id));
  const sets = (await db.set_logs.toArray()).filter((l) => l.deleted_at === null && ids.has(l.session_id));
  const ctx = await volumeContext();
  return { workouts: finished.length, sets: sets.length, volume: volumeKg(sets, ctx.slugOf, ctx.bodyKg) };
}
import './profile.css';
import { PHOTO_CREDITS } from '../home/photos';


export function ProfileScreen() {
  const { email, isAdmin } = useAuth();
  const navigate = useNavigate();
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const stats = useLiveQuery(loadStats, []);
  const gym = useLiveQuery(cachedGym, []);
  const sound = useLiveQuery(async () => (await getMeta<boolean>(REST_SOUND_KEY)) === true, [], false);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [goalChanged, setGoalChanged] = useState(false);

  useEffect(() => { if (profile) setName(profile.display_name ?? ''); }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (profile === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;

  async function update(patch: Parameters<typeof saveProfile>[0]) {
    await saveProfile(patch);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  /** Trocar o objetivo não mexe nas fichas sozinho: oferece refazer o plano. O segundo objetivo não pode repetir o primeiro. */
  async function changeGoal(goal: Goal) {
    const prefs = profile?.preferences;
    await update(prefs?.secondary_goal === goal ? { goal, preferences: { ...prefs, secondary_goal: null } } : { goal });
    setGoalChanged(true);
  }

  async function leave(force: boolean) {
    if ((await signOut({ force })) === 'done') navigate('/entrar', { replace: true });
    else setPending((await checkSignOut()).pending);
  }

  return (
    <Screen className="profile">
      <header className="profile__hero">
        <PhotoEditor name={profile?.display_name} email={email} />
        <h1 className="screen__title">{profile?.display_name || 'Perfil'}</h1>
        <p className="form-note">{email}</p>
      </header>
      <ul className="profile__stats" aria-label="Seus números">
        <li><strong>{stats?.workouts ?? 0}</strong><span>{stats?.workouts === 1 ? 'treino' : 'treinos'}</span></li>
        <li><strong>{stats?.sets ?? 0}</strong><span>séries</span></li>
        <li><strong>{formatVolume(stats?.volume ?? 0)}</strong><span>volume total</span></li>
      </ul>
      <GlassCard>
        <Field id="name" label="Nome" value={name} onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() !== (profile?.display_name ?? '') && update({ display_name: name.trim() || null })} />
        <span className="field__label">Objetivo</span>
        <div className="week week--pick" role="radiogroup" aria-label="Objetivo">
          {GOAL_OPTIONS.map(({ value, title }) => (
            <button key={value} type="button" role="radio" aria-checked={profile?.goal === value}
              className={`chip ${profile?.goal === value ? 'chip--on' : ''}`} onClick={() => profile?.goal !== value && changeGoal(value)}>{title}</button>
          ))}
        </div>
        <span className="field__label" style={{ marginTop: 12, display: 'block' }}>Dias de treino por semana</span>
        <div className="week week--pick" role="radiogroup" aria-label="Dias por semana">
          {[2, 3, 4, 5, 6].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={profile?.days_per_week === d}
              className={`chip ${profile?.days_per_week === d ? 'chip--on' : ''}`} onClick={() => update({ days_per_week: d })}>{d}</button>
          ))}
        </div>
        {goalChanged && (
          <Link to="/treino/montar" className="pill-link profile__replan"><Icon name="sparkle" size={16} />Refazer o plano com o novo objetivo</Link>
        )}
        <PreferencesForm goal={profile?.goal ?? null} value={profile?.preferences ?? {}} onChange={(preferences) => update({ preferences })} />
        {saved && <p className="form-note" role="status">Salvo</p>}
      </GlassCard>

      <AboutCard profile={profile} />

      {gym?.role === 'coach' && <CoachProfileCard />}

      <GlassCard className="profile__device">
        <div className="prefs__impact">
          <span>Som no fim do descanso<small className="form-note">Só neste aparelho</small></span>
          <Toggle label="Som no fim do descanso" checked={sound} onChange={(v) => setMeta(REST_SOUND_KEY, v)} />
        </div>
      </GlassCard>

      <Link to="/formulas" className="plain-link">
        <GlassCard className="profile__privacy">
          <span className="profile__privacy-icon" aria-hidden="true"><Icon name="target" size={22} weight="duotone" /></span>
          <span className="profile__privacy-text"><strong>Fórmulas</strong><span className="form-note">IMC, gasto de energia, % de gordura e mais</span></span>
          <Icon name="chevron-right" size={18} />
        </GlassCard>
      </Link>

      <Link to="/academia" className="plain-link">
        <GlassCard className="profile__privacy">
          <span className="profile__privacy-icon" aria-hidden="true"><Icon name="gym" size={22} weight="duotone" /></span>
          <span className="profile__privacy-text"><strong>{gym ? gym.name : 'Academia'}</strong><span className="form-note">{gym ? 'Check-in, professores e a sua academia' : 'Entrar com o código da sua academia'}</span></span>
          <Icon name="chevron-right" size={18} />
        </GlassCard>
      </Link>
      <Link to="/privacidade" className="plain-link">
        <GlassCard className="glass--violet profile__privacy">
          <span className="profile__privacy-icon" aria-hidden="true"><Icon name="shield" size={22} weight="duotone" /></span>
          <span className="profile__privacy-text">
            <strong>Privacidade e permissões</strong>
            <span className="form-note">O que o app guarda, exportar e apagar seus dados</span>
          </span>
          <Icon name="chevron-right" size={18} />
        </GlassCard>
      </Link>

      <Link to="/ajuda" className="plain-link">
        <GlassCard className="profile__privacy">
          <span className="profile__privacy-icon" aria-hidden="true"><Icon name="list" size={22} weight="duotone" /></span>
          <span className="profile__privacy-text"><strong>Como o app funciona</strong><span className="form-note">Carga, sem internet, academia e seus dados</span></span>
          <Icon name="chevron-right" size={18} />
        </GlassCard>
      </Link>

      {isAdmin && (
        <Link to="/admin" className="plain-link">
          <GlassCard className="profile__privacy">
            <span className="profile__privacy-icon profile__admin-icon" aria-hidden="true"><Icon name="gear" size={22} weight="duotone" /></span>
            <span className="profile__privacy-text"><strong>Painel de administrador</strong><span className="form-note">Convites e contas, sem dados de saúde</span></span>
            <Icon name="chevron-right" size={18} />
          </GlassCard>
        </Link>
      )}
      <p className="profile__legal"><Link to="/termos">Termos</Link> · <Link to="/privacidade-politica">Política de privacidade</Link></p>
      <details className="profile__credits">
        <summary>Créditos das fotos</summary>
        <p>Fotos do Unsplash, usadas pela licença gratuita.</p>
        <ul>
          {PHOTO_CREDITS.filter((c, i, all) => all.findIndex((o) => o.author === c.author) === i).map((c) => (
            <li key={c.key}><a href={c.url} target="_blank" rel="noreferrer">{c.author}</a></li>
          ))}
        </ul>
      </details>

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
