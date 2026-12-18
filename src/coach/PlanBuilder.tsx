import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BodyTypePicker, bodyTypeTitle } from '../body/BodyTypePicker';
import { latestMeasurement } from '../body/body';
import { db } from '../db/local';
import type { BodyType, Exercise, Goal, Preferences, TrainPlace } from '../db/types';
import { GOAL_OPTIONS } from '../profile/goals';
import { ageFrom, bodyEnabled, getProfile, saveProfile } from '../profile/profile';
import { DAY_SHORT } from '../train/days';
import { estimateMinutes } from '../train/routines';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon, type IconName } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { NeuralNet } from './NeuralNet';
import { applyPlan, buildPlan, type PlanInput, type PlanResult } from './plan';
import { ACTIVITY_LABEL, cardioPlan, easyStartFor, type CardioPlan, type EasyStart } from './cardio';
import { SafetyNote } from './SafetyNote';
import './plan.css';

const GOAL_ICON: Record<Goal, IconName> = { hipertrofia: 'dumbbell', forca: 'bolt', emagrecimento: 'target', condicionamento: 'run', saude: 'heart' };
const GOALS: Array<{ value: Goal; label: string; icon: IconName }> = GOAL_OPTIONS.map((o) => ({ value: o.value, label: o.title, icon: GOAL_ICON[o.value] }));
const DAYS = [2, 3, 4, 5, 6];
const MINUTES = [30, 45, 60, 75];
const PLACES: Array<{ value: TrainPlace; label: string; hint: string; icon: IconName }> = [
  { value: 'academia', label: 'Academia', hint: 'Barras, máquinas e cabos', icon: 'dumbbell' },
  { value: 'casa', label: 'Casa', hint: 'Peso do corpo e halteres', icon: 'home' },
];

const reducedMotion = () =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Choice<T extends string | number>({
  label, options, value, onChange, className = '',
}: {
  label: string; value: T; onChange: (v: T) => void; className?: string;
  options: Array<{ value: T; label: string; hint?: string; icon?: IconName }>;
}) {
  return (
    <div className={`choice ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value}
          className={`choice__opt${value === o.value ? ' choice__opt--on' : ''}`} onClick={() => onChange(o.value)}>
          {o.icon && <Icon name={o.icon} size={22} weight={value === o.value ? 'fill' : 'regular'} />}
          <strong>{o.label}</strong>
          {o.hint && <span>{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

type Step = 'ask' | 'build' | 'result';

export function PlanBuilder({ animationMs = 3200 }: { animationMs?: number }) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [bodyOn, setBodyOn] = useState(false);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [input, setInput] = useState<PlanInput>({
    goal: 'hipertrofia', days: 3, minutes: 45, place: 'academia', bodyType: null, heightCm: null, weightKg: null,
  });
  const [step, setStep] = useState<Step>('ask');
  const [result, setResult] = useState<PlanResult | null>(null);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [cardio, setCardio] = useState<CardioPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [easy, setEasy] = useState<EasyStart | undefined>();

  useEffect(() => {
    void (async () => {
      const p = await getProfile();
      const body = bodyEnabled(p);
      const weight = body ? (await latestMeasurement())?.weight_kg ?? null : null;
      setBodyOn(body);
      setPrefs(p?.preferences ?? null);
      setLibrary(await db.exercises.toArray());
      setInput((cur) => ({
        ...cur,
        goal: p?.goal ?? cur.goal,
        days: Math.min(6, Math.max(2, p?.days_per_week ?? cur.days)),
        minutes: p?.session_minutes ?? cur.minutes,
        place: p?.train_place ?? cur.place,
        bodyType: body ? p?.body_type ?? null : null,
        heightCm: body ? p?.height_cm ?? null : null,
        weightKg: weight,
        sex: p?.sex ?? null,
        age: ageFrom(p?.birth_year),
        fitness: p?.fitness ?? null,
        focus: p?.preferences?.focus ?? null,
      }));
      setEasy(easyStartFor(p));
      setReady(true);
    })();
  }, []);

  const set = <K extends keyof PlanInput>(k: K, v: PlanInput[K]) => setInput((cur) => ({ ...cur, [k]: v }));
  const nameOf = (slug: string) => library.find((e) => e.slug === slug)?.name ?? slug;

  function build() {
    const r = buildPlan({ ...input, secondary: prefs?.secondary_goal ?? null }, library);
    setResult(r);
    setCardio(cardioPlan({ goal: input.goal, days: input.days, preferences: prefs, easyStart: easy }));
    const ms = reducedMotion() ? 0 : animationMs;
    if (ms <= 0) { setStep('result'); return; }
    setStep('build');
    window.setTimeout(() => setStep('result'), ms);
  }

  async function use() {
    if (!result) return;
    setSaving(true);
    await applyPlan(result.routines);
    await saveProfile({
      goal: input.goal, days_per_week: input.days, session_minutes: input.minutes, train_place: input.place,
      ...(bodyOn && input.bodyType ? { body_type: input.bodyType } : {}),
    });
    navigate('/treino', { replace: true });
  }

  const head = (title: string, back: () => void) => (
    <header className="ficha__head">
      <button type="button" className="icon-btn" aria-label="Voltar" onClick={back}><Icon name="chevron-left" size={20} /></button>
      <h1 className="screen__title">{title}</h1>
      <span className="ficha-edit__spacer" aria-hidden="true" />
    </header>
  );

  if (!ready) return <Screen><p className="form-note">Carregando…</p></Screen>;
  if (library.length === 0) {
    return (
      <Screen className="planb">
        {head('Montar meu treino', () => navigate(-1))}
        <p className="form-note">A biblioteca de exercícios ainda não foi baixada. Conecte-se à internet uma vez e volte aqui.</p>
      </Screen>
    );
  }

  if (step === 'build' && result) {
    const inputs = [
      GOALS.find((g) => g.value === input.goal)!.label, `${input.days} dias`, `${input.minutes} min`,
      input.place === 'casa' ? 'Casa' : 'Academia', ...(input.bodyType ? [bodyTypeTitle(input.bodyType).replace('Com gordura acumulada', 'Gordura acumulada')] : []),
    ];
    return (
      <Screen className="planb planb--build">
        <h1 className="planb__build-title">Montando sua semana</h1>
        <NeuralNet inputs={inputs} outputs={result.routines.map((r) => r.name)} durationMs={animationMs} />
      </Screen>
    );
  }

  if (step === 'result' && result) {
    return (
      <Screen className="planb">
        {head('Sua semana', () => setStep('ask'))}
        <p className="planb__lede">Montado a partir das suas respostas. Você ajusta qualquer ficha depois.</p>
        <ul className="planb__list" aria-label="Fichas do plano">
          {result.routines.map((r, i) => (
            <li key={r.name} className="planb__routine" style={{ animationDelay: `${i * 70}ms` }}>
              <span className="planb__day">{r.dayOfWeek === null ? '—' : DAY_SHORT[r.dayOfWeek]}</span>
              <div className="planb__routine-main">
                <strong>{r.name}</strong>
                <span className="form-note">
                  {r.exercises.length} exercícios, cerca de {estimateMinutes(r.exercises)} min
                </span>
                <p className="planb__ex">{r.exercises.map((e) => nameOf(e.slug)).join(', ')}</p>
              </div>
            </li>
          ))}
        </ul>
        {cardio && (
          <section className="planb__cardio" aria-label="Aeróbico da semana">
            <h2>Aeróbico da semana</h2>
            <ul>
              {cardio.sessions.map((s) => (
                <li key={s.day}>
                  <span className="planb__day">{DAY_SHORT[s.day]}</span>
                  <strong>{ACTIVITY_LABEL[cardio.activity]}</strong>
                  <span className="form-note">{s.minutes} min{s.afterStrength ? ' depois do treino' : ''}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="planb__why" aria-label="Por que assim">
          <h2>Por que assim</h2>
          <ul>{[...result.reasons, ...(cardio?.reasons ?? [])].map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
        <SafetyNote />
        <div className="planb__actions">
          <Button className="btn--cta" onClick={use} disabled={saving}>
            Usar este plano
            <span className="btn__chip"><Icon name="check" size={18} weight="bold" /></span>
          </Button>
          <Button variant="ghost" onClick={() => setStep('ask')}>Ajustar respostas</Button>
          <p className="form-note planb__keep">As fichas que você criou à mão continuam. Só as montadas pelo app são trocadas.</p>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="planb">
      <header className="ficha__head">
        <Link to="/treino" className="icon-btn" aria-label="Voltar para Treino"><Icon name="chevron-left" size={20} /></Link>
        <h1 className="screen__title">Montar meu treino</h1>
        <span className="ficha-edit__spacer" aria-hidden="true" />
      </header>
      <p className="planb__lede">Responda e o app monta a semana inteira, com o motivo de cada escolha.</p>

      <section className="planb__q">
        <h2>Objetivo</h2>
        <Choice label="Objetivo" className="choice--grid" value={input.goal} onChange={(v) => set('goal', v)}
          options={GOALS.map((g) => ({ value: g.value, label: g.label, icon: g.icon }))} />
      </section>
      <section className="planb__q">
        <h2>Dias por semana</h2>
        <Choice label="Dias por semana" className="choice--seg" value={input.days} onChange={(v) => set('days', v)}
          options={DAYS.map((d) => ({ value: d, label: String(d) }))} />
      </section>
      <section className="planb__q">
        <h2>Tempo por treino</h2>
        <Choice label="Tempo por treino" className="choice--seg" value={input.minutes} onChange={(v) => set('minutes', v)}
          options={MINUTES.map((m) => ({ value: m, label: `${m} min` }))} />
      </section>
      <section className="planb__q">
        <h2>Onde você treina</h2>
        <Choice label="Onde você treina" className="choice--grid" value={input.place} onChange={(v) => set('place', v)}
          options={PLACES} />
      </section>
      {bodyOn && (
        <section className="planb__q">
          <h2>Seu físico</h2>
          <BodyTypePicker value={input.bodyType} onChange={(t: BodyType) => set('bodyType', t)} />
        </section>
      )}
      {!bodyOn && (
        <GlassCard className="note-card">
          Com a permissão Medidas ligada, o plano também se ajusta ao seu físico. Ligue em Perfil, Privacidade.
        </GlassCard>
      )}

      <div className="planb__actions planb__actions--sticky">
        <Button className="btn--cta" onClick={build}>
          Montar meu treino
          <span className="btn__chip"><Icon name="sparkle" size={18} weight="fill" /></span>
        </Button>
      </div>
    </Screen>
  );
}
