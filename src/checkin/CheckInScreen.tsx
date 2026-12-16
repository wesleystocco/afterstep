import { useLiveQuery } from 'dexie-react-hooks';
import { m } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CheckInAnswers } from '../db/types';
import { burst } from '../fx/burst';
import { haptic } from '../fx/haptics';
import { getProfile, isEnabled, setOptional } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { getCheckIn, saveCheckIn, skipToday } from './checkin';
import './checkin.css';

interface Question {
  key: keyof CheckInAnswers;
  label: string;
  options: Array<{ value: number; label: string }>;
}

const QUESTIONS: Question[] = [
  { key: 'sleep', label: 'Sono', options: [{ value: 1, label: 'Ruim' }, { value: 2, label: 'Regular' }, { value: 3, label: 'Bom' }, { value: 4, label: 'Ótimo' }] },
  { key: 'energy', label: 'Energia', options: [{ value: 1, label: 'Baixa' }, { value: 2, label: 'Média' }, { value: 3, label: 'Alta' }] },
  { key: 'soreness', label: 'Dor muscular', options: [{ value: 0, label: 'Nenhuma' }, { value: 1, label: 'Leve' }, { value: 2, label: 'Forte' }] },
  { key: 'mood', label: 'Humor', options: [{ value: 1, label: 'Baixo' }, { value: 2, label: 'Ok' }, { value: 3, label: 'Bom' }] },
];

const EMPTY: CheckInAnswers = { sleep: null, energy: null, soreness: null, mood: null };

function Segmented({ q, value, onChange }: { q: Question; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="checkin__q">
      <span className="checkin__label" id={`q-${q.key}`}>{q.label}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`q-${q.key}`}>
        {q.options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value} type="button" role="radio" aria-checked={on} className={`seg__opt${on ? ' is-on' : ''}`}
              onClick={() => { haptic('tap'); onChange(on ? null : o.value); }}
            >
              {on && <m.span layoutId={`seg-${q.key}`} className="seg__pill" transition={{ type: 'spring', stiffness: 520, damping: 36 }} />}
              <span className="seg__text">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CheckInScreen() {
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<CheckInAnswers>(EMPTY);
  const [existing, setExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);

  useEffect(() => {
    let alive = true;
    void getCheckIn().then((c) => {
      if (!alive || !c) return;
      setExisting(true);
      setAnswers({ sleep: c.sleep, energy: c.energy, soreness: c.soreness, mood: c.mood });
    });
    return () => { alive = false; };
  }, []);

  const finish = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const box = host.current?.getBoundingClientRect();
    setBusy(true);
    setError(null);
    try {
      await saveCheckIn(answers);
      haptic('success');
      if (host.current && box) burst(host.current, rect.left - box.left + rect.width / 2, rect.top - box.top, 'var(--lime)', 18);
      navigate('/');
    } catch {
      setError('Não foi possível salvar. Tente de novo.');
      setBusy(false);
    }
  };

  if (profile === undefined) return <Screen className="checkin">{null}</Screen>;
  if (!isEnabled(profile ?? undefined, 'health')) {
    return (
      <Screen title="Check-in" className="checkin">
        <EmptyState
          icon="heart" title="Ative Dados de saúde"
          text="Sono, energia e dor ajudam o Coach a ajustar a carga do dia. Ficam na sua conta e só você vê. Você pode desligar quando quiser em Privacidade."
          action={<Button onClick={() => setOptional('health', true)}>Ativar</Button>}
        />
      </Screen>
    );
  }

  return (
    <Screen className="checkin">
      <div ref={host} className="checkin__host">
        <header className="checkin__bar">
          <button type="button" className="checkin__back" aria-label="Voltar" onClick={() => navigate(-1)}>
            <Icon name="chevron-left" />
          </button>
          <span className="checkin__title">Check-in</span>
        </header>

        <div>
          <h1 className="checkin__h">Como você está hoje?</h1>
          <p className="form-note">Leva cerca de 20 segundos. Você pode pular qualquer pergunta.</p>
        </div>

        {QUESTIONS.map((q) => (
          <Segmented key={q.key} q={q} value={answers[q.key]} onChange={(v) => setAnswers((a) => ({ ...a, [q.key]: v }))} />
        ))}

        <p className="checkin__note">
          <Icon name="sparkle" size={16} weight="duotone" />
          O Coach usa estas respostas só para sugerir a carga do dia. Nada aqui é avaliação de saúde.
        </p>
        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="checkin__actions">
          <Button className="btn--cta" disabled={busy} onClick={finish}>{existing ? 'Atualizar check-in' : 'Concluir check-in'}</Button>
          <button type="button" className="checkin__skip" onClick={async () => { await skipToday(); navigate('/'); }}>Pular hoje</button>
        </div>
      </div>
    </Screen>
  );
}
