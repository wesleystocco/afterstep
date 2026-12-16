import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { formatDuration } from '../lib/format';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { discardSession, finishSession } from './session';
import { useSessionView } from './useSessionView';
import './session.css';

export function Finish() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const view = useSessionView(id);
  const [confirming, setConfirming] = useState(false);

  if (view === undefined) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (view === null || view.session.status !== 'active') return <Navigate to="/" replace />;

  const planned = view.items.reduce((n, i) => n + i.sets, 0);
  const done = view.sets.length;
  const exercisesDone = new Set(view.sets.map((s) => s.exercise_id)).size;
  const minutes = formatDuration((Date.now() - Date.parse(view.session.started_at)) / 1000);

  if (confirming) {
    return (
      <Screen title="Descartar este treino?">
        <p>As {done} séries de hoje serão apagadas e não contarão para sua evolução. Isso não pode ser desfeito.</p>
        <div className="stack">
          <Button variant="ghost" onClick={() => setConfirming(false)}>Voltar</Button>
          <Button variant="danger" onClick={async () => { await discardSession(id); navigate('/', { replace: true }); }}>Descartar</Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Encerrar o treino?">
      <p>Você fez {exercisesDone} de {view.items.length} exercícios em {minutes}. O que foi feito fica salvo.</p>
      <p className="form-note">{done} séries feitas · {Math.max(0, planned - done)} séries restantes</p>
      <div className="stack">
        <Button onClick={async () => { await finishSession(id, null); navigate(`/sessao/${id}/resumo`, { replace: true }); }}>
          Encerrar e salvar
        </Button>
        <Button variant="ghost" onClick={() => navigate('/', { replace: true })}>Pausar e continuar depois</Button>
        <Button variant="ghost" onClick={() => navigate(`/sessao/${id}`)}>Voltar ao treino</Button>
        <Button variant="danger" onClick={() => setConfirming(true)}>Descartar este treino</Button>
      </div>
      <p><Link to="/">Início</Link></p>
    </Screen>
  );
}
