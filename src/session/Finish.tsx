import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { formatDuration } from '../lib/format';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Screen } from '../ui/Screen';
import { discardSession, finishSession } from './session';
import { useSessionView } from './useSessionView';
import './session.css';

export function Finish() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const view = useSessionView(id);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (view === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (view === null || view.session.status !== 'active') return <Navigate to="/" replace />;

  const planned = view.items.reduce((n, i) => n + i.sets, 0);
  const done = view.sets.length;
  const exercisesDone = new Set(view.sets.map((s) => s.exercise_id)).size;
  const elapsed = formatDuration((Date.now() - Date.parse(view.session.started_at)) / 1000);
  const ratio = planned > 0 ? done / planned : 0;

  const head = (
    <header className="session__head finish__head">
      <Link to={`/sessao/${id}`} className="icon-btn" aria-label="Voltar ao treino"><Icon name="chevron-left" size={20} /></Link>
      <span className="finish__name">{view.session.routine_name}</span>
      <span className="finish__spacer" aria-hidden="true" />
    </header>
  );

  if (confirming) {
    return (
      <Screen className="finish">
        {head}
        <GlassCard className="finish__confirm">
          <span className="finish__badge finish__badge--danger" aria-hidden="true"><Icon name="trash" size={28} /></span>
          <h1 className="screen__title">Descartar este treino?</h1>
          <p>{done === 1 ? 'A série de hoje será apagada e não contará' : `As ${done} séries de hoje serão apagadas e não contarão`} para sua evolução. Isso não pode ser desfeito.</p>
        </GlassCard>
        <div className="finish__actions">
          <Button variant="danger" disabled={busy}
            onClick={async () => { setBusy(true); await discardSession(id); navigate('/', { replace: true }); }}>
            Descartar
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>Voltar</Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="finish">
      {head}
      <GlassCard className="glass--hero finish__hero">
        <Ring value={ratio} size={156} stroke={12} ariaLabel="Séries feitas" label={`${Math.round(ratio * 100)}%`} sublabel="das séries" />
        <h1 className="screen__title">Encerrar o treino?</h1>
        <p className="form-note">O que você já fez fica salvo e conta para sua evolução.</p>
      </GlassCard>

      <ul className="summary__stats" aria-label="Treino até agora">
        <li><Icon name="dumbbell" size={18} /><strong>{exercisesDone} de {view.items.length}</strong><span>exercícios</span></li>
        <li><Icon name="check" size={18} /><strong>{done}</strong><span>séries feitas</span></li>
        <li><Icon name="list" size={18} /><strong>{Math.max(0, planned - done)}</strong><span>restantes</span></li>
        <li><Icon name="clock" size={18} /><strong>{elapsed}</strong><span>tempo</span></li>
      </ul>

      <div className="finish__actions">
        <Button className="btn--cta" disabled={busy}
          onClick={async () => { setBusy(true); await finishSession(id, null); navigate(`/sessao/${id}/resumo`, { replace: true }); }}>
          Encerrar e salvar
          <span className="btn__chip"><Icon name="check" size={18} weight="bold" /></span>
        </Button>
        <Button variant="ghost" onClick={() => navigate('/', { replace: true })}>
          <Icon name="pause" size={18} /> Pausar e continuar depois
        </Button>
        <button type="button" className="finish__discard" onClick={() => setConfirming(true)}>
          <Icon name="trash" size={16} /> Descartar este treino
        </button>
      </div>
    </Screen>
  );
}
