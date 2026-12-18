import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Goal, Preferences } from '../db/types';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { GOAL_OPTIONS } from './goals';
import { completeOnboarding } from './onboardingFlow';
import { PreferencesForm } from './PreferencesForm';
import './profile.css';

/** Cadastro em dois passos: objetivo e, depois, o que a pessoa gosta (pode pular). Tudo muda depois no Perfil. */
export function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'goal' | 'prefs'>('goal');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prefsTitle = useRef<HTMLHeadingElement>(null);

  // Ao trocar de passo, o foco vai para o título novo (o botão tocado deixou de existir).
  useEffect(() => { if (step === 'prefs') prefsTitle.current?.focus(); }, [step]);

  async function finish(withPrefs: boolean) {
    if (!goal) return;
    setBusy(true);
    setError(null);
    const res = await completeOnboarding(goal, undefined, withPrefs ? prefs : null);
    setBusy(false);
    if (res === 'ok') navigate('/sobre-voce', { replace: true, state: { from: '/treino/montar', mode: 'new' } });
    else setError('Sem internet: conecte-se uma vez para baixar a biblioteca de exercícios.');
  }

  if (step === 'prefs') {
    return (
      <Screen>
        <h1 className="screen__title" tabIndex={-1} ref={prefsTitle}>Do que você gosta?</h1>
        <p className="form-note">O treino que dá para manter vale mais que o perfeito. Isso escolhe o aeróbico da semana. Dá para mudar depois no Perfil.</p>
        <PreferencesForm goal={goal} value={prefs} onChange={setPrefs} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="stack" style={{ marginTop: 20 }}>
          <Button disabled={busy} onClick={() => finish(true)}>{busy ? 'Preparando…' : 'Continuar'}</Button>
          <Button variant="ghost" disabled={busy} onClick={() => finish(false)}>Pular</Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Qual é o seu objetivo?">
      <p className="form-note">Isso define quantos exercícios cabem e como a carga progride. Dá para mudar depois.</p>
      <div className="stack" role="radiogroup" aria-label="Objetivo">
        {GOAL_OPTIONS.map((g) => (
          <button key={g.value} type="button" role="radio" aria-checked={goal === g.value}
            className={`goal ${goal === g.value ? 'goal--on' : ''}`} onClick={() => setGoal(g.value)}>
            <strong>{g.title}</strong>
            <span className="form-note">{g.text}</span>
          </button>
        ))}
      </div>
      <div style={{ marginTop: 20 }}>
        <Button disabled={!goal} onClick={() => setStep('prefs')}>Continuar</Button>
      </div>
    </Screen>
  );
}
