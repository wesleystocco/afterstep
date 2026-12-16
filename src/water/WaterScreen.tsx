import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type MouseEvent } from 'react';
import { burst } from '../fx/burst';
import { haptic } from '../fx/haptics';
import { goalJustReached } from '../fx/orb-math';
import { useCountUp } from '../fx/useCountUp';
import { formatLiters } from '../lib/format';
import { getProfile, nutritionEnabled, setNutritionConsent } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { addWater, listWater, parseMl, removeWater, setWaterGoalMl, sumMl } from './water';
import { WaterHero } from './WaterHero';
import './water.css';

const SHORTCUTS = [150, 250, 500];
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function Water() {
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const logs = useLiveQuery(() => listWater(), []);
  const [sheet, setSheet] = useState<'custom' | 'goal' | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [splash, setSplash] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const shownMl = useCountUp(sumMl(logs ?? []));

  if (profile === undefined || logs === undefined) {
    return <Screen title="Água"><Skeleton height="200px" /></Screen>;
  }

  if (!nutritionEnabled(profile ?? undefined)) {
    return (
      <Screen title="Água" className="screen--cyan">
        <GlassCard>
          <EmptyState
            icon="droplet" title="Ative água e nutrição"
            text="Para registrar água, ative a permissão Nutrição. Os dados ficam só na sua conta e você pode desligar quando quiser."
            action={<Button onClick={() => setNutritionConsent(true)}>Ativar</Button>}
          />
        </GlassCard>
      </Screen>
    );
  }

  const goal = profile?.water_goal_ml ?? 2500;
  const total = sumMl(logs);
  const ratio = total / goal;

  async function add(ml: number, e?: MouseEvent<HTMLElement>) {
    const before = total;
    // O React zera e.currentTarget depois do primeiro await: a posição é lida antes.
    const box = host.current?.getBoundingClientRect();
    const target = e?.currentTarget.getBoundingClientRect();
    const res = await addWater(ml);
    if (!res.ok) return;
    setSplash((n) => n + 1);
    if (host.current && box && target) {
      burst(host.current, target.left + target.width / 2 - box.left, target.top - box.top, '#48c9de', 12);
    }
    if (goalJustReached(before, before + ml, goal)) {
      haptic('success');
      if (host.current && box) burst(host.current, box.width / 2, 150, '#b7f34d', 28);
    } else {
      haptic('tap');
    }
  }

  function close() {
    setSheet(null);
    setText('');
    setError(null);
  }

  async function submitCustom() {
    const ml = parseMl(text);
    if (ml === null) return setError('Informe um número inteiro de ml, de 1 a 3000');
    await add(ml);
    close();
  }

  async function submitGoal() {
    const result = await setWaterGoalMl(Number(text.trim() === '' ? NaN : text.trim()));
    if (!result.ok) return setError('A meta deve ficar entre 500 e 10000 ml');
    close();
  }

  return (
    <Screen title="Água" className="screen--cyan">
      <div ref={host} className="water__host">
      <div className="water__hero">
        <WaterHero
          ratio={ratio} splash={splash} label={formatLiters(Math.round(shownMl))}
          sublabel={`de ${formatLiters(goal)} · ${Math.round(ratio * 100)}%`}
        />
        <p className="water__goal">
          Meta diária: {formatLiters(goal)}
          <button type="button" onClick={() => { setText(String(goal)); setSheet('goal'); }}>Alterar</button>
        </p>
      </div>

      <div className="water__shortcuts">
        {SHORTCUTS.map((ml) => (
          <Button key={ml} className={`water__btn ${ml === 250 ? "water__btn--solid" : ""}`} onClick={(e) => add(ml, e)}>+{ml} ml</Button>
        ))}
        <Button variant="ghost" className="water__other" onClick={() => { setText(''); setSheet('custom'); }}>Outra quantidade</Button>
      </div>

      {logs.length === 0 ? (
        <EmptyState icon="droplet" title="Nenhuma água hoje" text="Toque em um atalho para registrar." />
      ) : (
        <ul className="water__list">
          {logs.map((l) => (
            <li key={l.id} className="water__item">
              <span className="water__time">{hhmm(l.logged_at)}</span>
              <span className="water__ml">{l.ml} ml</span>
              <button
                type="button" className="water__remove" aria-label={`Remover ${l.ml} ml das ${hhmm(l.logged_at)}`}
                onClick={() => removeWater(l.id)}
              >
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      </div>

      <Sheet open={sheet === 'custom'} onClose={close} title="Outra quantidade">
        <div className="stack">
          <Field id="water-ml" label="Quantidade em ml" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button onClick={submitCustom}>Registrar</Button>
        </div>
      </Sheet>

      <Sheet open={sheet === 'goal'} onClose={close} title="Meta diária">
        <div className="stack">
          <Field id="water-goal" label="Meta em ml" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button onClick={submitGoal}>Salvar meta</Button>
        </div>
      </Sheet>
    </Screen>
  );
}
