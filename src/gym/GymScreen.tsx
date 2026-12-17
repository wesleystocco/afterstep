import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Toggle } from '../ui/Toggle';
import { Icon } from '../ui/icons';
import { checkIn, joinGym, leaveGym, setSharing } from './api';
import { cachedGym, ROLE_LABEL, type MyGym } from './gym';
import { GymMark } from './GymMark';
import { CoachTeam } from './CoachTeam';
import './gym.css';

const time = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function JoinForm({ initialCode = '' }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="gym-join"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!code.trim()) return;
        setBusy(true);
        const res = await joinGym(code);
        setBusy(false);
        setError(res.ok ? null : res.error);
      }}
    >
      <GlassCard className="gym-join__card">
        <span className="gym-join__icon" aria-hidden="true"><Icon name="gym" size={26} weight="duotone" /></span>
        <h2>Treina em uma academia parceira?</h2>
        <p className="form-note">Peça o código na recepção ou ao seu professor. Com ele, o app ganha a cor e o nome da sua academia, você faz check-in pelo QR e pode receber fichas dos professores.</p>
        <Field id="gym-code" label="Código da academia" value={code} autoCapitalize="characters" autoComplete="off"
          onChange={(e) => setCode(e.target.value)} placeholder="Ex.: AB12CD34" />
        <p className="form-note">Recebeu um convite de dono ou de professor? Use o mesmo campo: o papel vem do convite.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button type="submit" disabled={busy || !code.trim()}>{busy ? 'Entrando…' : 'Entrar na academia'}</Button>
      </GlassCard>
      <div className="gym-privacy">
        <p><Icon name="eye" size={16} /> <strong>A academia vê:</strong> seu nome, quando você entrou e as datas do seu último treino e do último check-in.</p>
        <p><Icon name="shield" size={16} /> <strong>A academia nunca vê:</strong> cargas, medidas, peso, nutrição nem o check-in de saúde.</p>
      </div>
    </form>
  );
}

function CheckInButton({ code }: { code?: string }) {
  const [state, setState] = useState<{ at?: string; error?: string; busy?: boolean }>({});
  const fired = useRef(false);
  const run = async () => {
    setState({ busy: true });
    const res = await checkIn(code);
    setState(res.ok ? { at: res.data } : { error: res.error });
  };
  // Pelo QR da recepção, o check-in acontece ao abrir.
  useEffect(() => {
    if (code && !fired.current) { fired.current = true; void run(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return (
    <div className="gym-checkin" aria-live="polite">
      {state.at ? (
        <p className="gym-checkin__done"><Icon name="check" size={22} weight="bold" /> Check-in feito às {time(state.at)}. Bom treino!</p>
      ) : (
        <Button onClick={run} disabled={state.busy}><Icon name="qr" size={20} /> {state.busy ? 'Registrando…' : 'Fazer check-in'}</Button>
      )}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </div>
  );
}

function MemberView({ gym }: { gym: MyGym }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  return (
    <>
      <GlassCard className="gym-hero">
        <GymMark gym={gym} />
        <div>
          <h2 className="gym-hero__name">{gym.name}</h2>
          <span className="gym-role">{ROLE_LABEL[gym.role]}</span>
        </div>
      </GlassCard>

      <CheckInButton />

      {(gym.role === 'owner' || gym.role === 'coach') && (
        <nav className="gym-links" aria-label="Áreas da academia">
          {gym.role === 'owner' && (
            <Link to="/academia/painel" className="gym-link"><Icon name="chart" size={22} weight="duotone" /><span><strong>Painel da academia</strong><small>Membros, convites, marca e QR da recepção</small></span><Icon name="chevron-right" size={18} /></Link>
          )}
          {gym.role === 'coach' && <Link to="/academia/professor" className="gym-link"><Icon name="teacher" size={22} weight="duotone" /><span><strong>Área do professor</strong><small>Seus alunos de hoje, fichas e convites</small></span><Icon name="chevron-right" size={18} /></Link>}
        </nav>
      )}

      <CoachTeam gym={gym} />

      {gym.role !== 'owner' && (
        <GlassCard className="gym-share">
          <div className="gym-share__row">
            <span><strong>Compartilhar meus treinos com professores</strong>
              <small className="form-note">Eles veem data, ficha, séries e a maior carga de cada treino, e podem te enviar fichas. Medidas, nutrição e saúde continuam só suas.</small></span>
            <Toggle
              label="Compartilhar meus treinos com professores" checked={gym.share_training}
              onChange={async (v) => { const r = await setSharing(v); setError(r.ok ? null : r.error); }}
            />
          </div>
        </GlassCard>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      {gym.role !== 'owner' && (
        confirmLeave ? (
          <div className="gym-leave">
            <p className="form-note">Seus treinos continuam com você. A academia deixa de ver suas datas e o app volta às cores do AFTERSTEP.</p>
            <Button variant="ghost" onClick={async () => { const r = await leaveGym(); if (r.ok) navigate('/perfil'); else setError(r.error); }}>Confirmar saída</Button>
            <Button variant="ghost" onClick={() => setConfirmLeave(false)}>Cancelar</Button>
          </div>
        ) : (
          <button type="button" className="text-btn text-btn--muted gym-leave__open" onClick={() => setConfirmLeave(true)}>Sair da academia</button>
        )
      )}
    </>
  );
}

export function GymScreen() {
  const gym = useLiveQuery(cachedGym, []);
  return (
    <Screen title="Academia" className="gym">
      {gym === undefined ? null : gym ? <MemberView gym={gym} /> : <JoinForm />}
    </Screen>
  );
}

/** Aberta pelo QR da recepção (#/academia/checkin/CODIGO): check-in na hora, ou entrar na academia se ainda não faz parte. */
export function GymCheckin() {
  const { code } = useParams();
  const gym = useLiveQuery(cachedGym, []);
  return (
    <Screen title="Check-in" className="gym">
      {gym === undefined ? null : gym ? (
        <>
          <GlassCard className="gym-hero"><GymMark gym={gym} /><h2 className="gym-hero__name">{gym.name}</h2></GlassCard>
          <CheckInButton code={code} />
          <Link to="/" className="pill-link">Ir para o início</Link>
        </>
      ) : <JoinForm initialCode={code ?? ''} />}
    </Screen>
  );
}
