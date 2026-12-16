import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Goal } from '../db/types';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { completeOnboarding } from './onboardingFlow';
import './profile.css';

const GOALS: Array<{ value: Goal; title: string; text: string }> = [
  { value: 'hipertrofia', title: 'Hipertrofia', text: 'Ganhar massa muscular' },
  { value: 'forca', title: 'Força', text: 'Levantar cargas cada vez maiores' },
  { value: 'condicionamento', title: 'Condicionamento', text: 'Mais fôlego e resistência' },
  { value: 'saude', title: 'Saúde geral', text: 'Manter-se ativo e bem disposto' },
];

export function Onboarding() {
  const navigate = useNavigate();
  const [goal, setGoal] = useState<Goal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function next() {
    if (!goal) return;
    setBusy(true);
    setError(null);
    const res = await completeOnboarding(goal);
    setBusy(false);
    if (res === 'ok') navigate('/treino/montar', { replace: true });
    else setError('Sem internet: conecte-se uma vez para baixar a biblioteca de exercícios.');
  }

  return (
    <Screen title="Qual é o seu objetivo?">
      <p className="form-note">Isso define quantos exercícios cabem e como a carga progride. Dá para mudar depois.</p>
      <div className="stack" role="radiogroup" aria-label="Objetivo">
        {GOALS.map((g) => (
          <button key={g.value} type="button" role="radio" aria-checked={goal === g.value}
            className={`goal ${goal === g.value ? 'goal--on' : ''}`} onClick={() => setGoal(g.value)}>
            <strong>{g.title}</strong>
            <span className="form-note">{g.text}</span>
          </button>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div style={{ marginTop: 20 }}>
        <Button disabled={!goal || busy} onClick={next}>{busy ? 'Preparando…' : 'Continuar'}</Button>
      </div>
    </Screen>
  );
}
