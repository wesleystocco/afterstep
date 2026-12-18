import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { latestMeasurement } from '../body/body';
import { db } from '../db/local';
import type { MealEntry } from '../db/types';
import { useCountUp } from '../fx/useCountUp';
import { formatLiters } from '../lib/format';
import { bodyEnabled, getProfile, nutritionEnabled, setNutritionConsent } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { addWater, listWater, localDay, sumMl } from '../water/water';
import {
  byMeal, copyEntries, foodTotals, getGoals, listDay, MEALS, removeEntry, setGoals, shiftDay, suggestGoals, updateGrams, weekDays,
} from './nutrition';
import { dayTitle, fmtG, fmtKcal, parseGrams, WEEKDAY_SHORT } from './format';
import { dayInsights, type Insight } from './insights';
import { myMealPlans } from '../gym/api';
import './nutrition.css';

type GoalText = { kcal: string; protein: string; carbs: string; fat: string };
const toText = (n: number | null) => (n === null ? '' : String(n));
const toInt = (t: string): number | null | 'bad' => {
  const s = t.trim();
  if (s === '') return null;
  return /^\d+$/.test(s) ? Number(s) : 'bad';
};

/**
 * Com meta, a barra mostra quanto da meta já foi. Sem meta, mostra a parte das calorias do dia que veio
 * deste nutriente (4 kcal por grama de proteína e carboidrato, 9 de gordura), para a barra não ficar vazia.
 */
function MacroBar({ label, value, goal, tone, kcalPerG, kcal }: {
  label: string; value: number; goal: number | null; tone: string; kcalPerG: number; kcal: number;
}) {
  const share = kcal > 0 ? Math.min((value * kcalPerG) / kcal, 1) : 0;
  const ratio = goal ? Math.min(value / goal, 1) : Math.round(share * 1000) / 1000;
  return (
    <div className="macro" style={{ ['--tone' as string]: tone }}>
      <span className="macro__label">{label}</span>
      <span className="macro__value">{goal ? `${fmtG(value)} de ${goal} g` : `${fmtG(value)} g · ${Math.round(share * 100)}%`}</span>
      <span className="macro__track" aria-hidden="true"><span className="macro__fill" style={{ transform: `scaleX(${ratio})` }} /></span>
    </div>
  );
}

const ICON_OF: Record<Insight['tone'], 'alert' | 'check' | 'sparkle'> = { alerta: 'alert', bom: 'check', dica: 'sparkle' };

const dayNumber = (d: string) => { const [y, m, n] = d.split('-').map(Number); return Math.round(new Date(y, m - 1, n).getTime() / 86400000); };

/** "Seu dia": o que os registros dizem em relação à meta e ao objetivo da pessoa. */
function DayInsights({ list }: { list: Insight[] }) {
  if (list.length === 0) return null;
  return (
    <section className="glass insights" aria-label="Seu dia">
      <h2 className="insights__title">Seu dia</h2>
      <ul className="insights__list">
        {list.map((i) => (
          <li key={i.id} className={`insight insight--${i.tone}`}>
            <span className="insight__icon" aria-hidden="true"><Icon name={ICON_OF[i.tone]} size={18} weight="bold" /></span>
            <div><strong>{i.title}</strong><p>{i.text}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NutritionScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const today = localDay();
  const [day, setDay] = useState(today);
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const entries = useLiveQuery(() => listDay(day), [day]);
  const previous = useLiveQuery(() => listDay(shiftDay(day, -1)), [day]);
  const week = weekDays(day);
  const filled = useLiveQuery(
    async () => new Set((await db.meal_entries.where('day').anyOf(week).toArray()).filter((e) => e.deleted_at === null).map((e) => e.day)),
    [week.join()],
  );
  const water = useLiveQuery(async () => sumMl(await listWater(day)), [day]);
  const lastWorkout = useLiveQuery(async () => {
    const done = (await db.workout_sessions.toArray()).filter((s) => s.deleted_at === null && s.status === 'finished').map((s) => s.started_at).sort();
    return done.length ? localDay(new Date(done[done.length - 1])) : null;
  }, []);
  const weekKcal = useLiveQuery(async () => {
    const days = week.filter((d) => d <= today);
    const rows = (await db.meal_entries.where('day').anyOf(days).toArray()).filter((e) => e.deleted_at === null);
    const byDay = new Map<string, number>();
    for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.kcal);
    return byDay.size ? { daysLogged: byDay.size, avgKcal: [...byDay.values()].reduce((a, b) => a + b, 0) / byDay.size } : null;
  }, [week.join(), today]);
  const [coachPlans, setCoachPlans] = useState(0);
  useEffect(() => { void myMealPlans().then((r) => setCoachPlans(r.ok ? r.data.length : 0)); }, []);
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [grams, setGrams] = useState('');
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalText, setGoalText] = useState<GoalText>({ kcal: '', protein: '', carbs: '', fat: '' });
  const [error, setError] = useState<string | null>(null);
  const totals = foodTotals(entries ?? []);
  const shownKcal = useCountUp(totals.kcal);
  useEffect(() => {
    if (params.get('metas') !== '1' || profile === undefined) return;
    const g = getGoals(profile);
    setGoalText({ kcal: toText(g.kcal), protein: toText(g.protein), carbs: toText(g.carbs), fat: toText(g.fat) });
    setGoalsOpen(true);
    setParams({}, { replace: true });
  }, [params, profile, setParams]);

  if (profile === undefined || entries === undefined) {
    return <Screen title="Nutrição"><Skeleton height="220px" /></Screen>;
  }

  if (!nutritionEnabled(profile ?? undefined)) {
    return (
      <Screen title="Nutrição" className="screen--orange">
        <GlassCard>
          <EmptyState
            icon="food" title="Ative Nutrição"
            text="Para registrar refeições e água, ative a permissão Nutrição. As metas são suas: o app não prescreve dieta. Você pode desligar quando quiser."
            action={<Button onClick={() => setNutritionConsent(true)}>Ativar</Button>}
          />
        </GlassCard>
      </Screen>
    );
  }

  const goals = getGoals(profile);
  const groups = byMeal(entries);
  const yesterday = byMeal(previous ?? []);
  const left = goals.kcal !== null ? Math.round(goals.kcal - totals.kcal) : null;
  const waterGoal = profile?.water_goal_ml ?? 2500;
  const insights = dayInsights({
    entries, goals, goal: profile?.goal ?? null, waterMl: water ?? 0, waterGoalMl: waterGoal,
    isToday: day === today, hour: new Date().getHours(),
    daysSinceWorkout: lastWorkout ? dayNumber(today) - dayNumber(lastWorkout) : null,
    week: weekKcal ?? null,
  });

  function openGoals() {
    setGoalText({ kcal: toText(goals.kcal), protein: toText(goals.protein), carbs: toText(goals.carbs), fat: toText(goals.fat) });
    setError(null);
    setGoalsOpen(true);
  }

  async function suggest() {
    const kcal = toInt(goalText.kcal);
    if (typeof kcal !== 'number' || kcal < 500 || kcal > 10000) return setError('Digite primeiro a meta de calorias (500 a 10000 kcal).');
    const weight = bodyEnabled(profile ?? undefined) ? (await latestMeasurement())?.weight_kg ?? null : null;
    const s = suggestGoals(kcal, weight);
    setError(null);
    setGoalText({ kcal: String(kcal), protein: String(s.protein), carbs: String(s.carbs), fat: String(s.fat) });
  }

  async function saveGoals() {
    const g = { kcal: toInt(goalText.kcal), protein: toInt(goalText.protein), carbs: toInt(goalText.carbs), fat: toInt(goalText.fat) };
    if (Object.values(g).includes('bad')) return setError('Use números inteiros.');
    try {
      await setGoals(g as { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null });
      setGoalsOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      setError(msg.includes(':') ? `${msg[0].toUpperCase()}${msg.slice(1).replace(':', ' —')}.` : 'Não foi possível salvar.');
    }
  }

  function edit(e: MealEntry) {
    setEditing(e);
    setGrams(String(e.grams).replace('.', ','));
    setError(null);
  }

  async function saveGrams() {
    const g = parseGrams(grams);
    if (!editing || g === null) return setError(`Use de 1 a 5000 ${editing?.unit === 'ml' ? 'ml' : 'g'}.`);
    await updateGrams(editing, g);
    setEditing(null);
  }

  return (
    <Screen className="screen--orange nutrition">
      <header className="nutrition__head">
        <div>
          <span className="form-note">{dayTitle(day, today)}</span>
          <h1 className="screen__title">Nutrição</h1>
        </div>
        <button type="button" className="icon-btn" aria-label={goals.kcal === null ? 'Metas' : 'Editar metas'} onClick={openGoals}>
          <Icon name="target" size={22} />
        </button>
      </header>

      <GlassCard className="nutrition__week">
        <button type="button" className="icon-btn icon-btn--sm" aria-label="Semana anterior" onClick={() => setDay(shiftDay(day, -7))}>
          <Icon name="chevron-left" size={18} />
        </button>
        <ol className="nutrition__days" aria-label="Dias da semana">
          {week.map((d, i) => (
            <li key={d}>
              <button
                type="button" aria-label={dayTitle(d, today)} aria-pressed={d === day}
                className={`nday${d === day ? ' is-on' : ''}${d === today ? ' is-today' : ''}`}
                onClick={() => setDay(d)}
              >
                <span className="nday__name">{WEEKDAY_SHORT[i]}</span>
                <span className="nday__num">{Number(d.slice(8))}</span>
                <span className={`nday__dot${filled?.has(d) ? ' is-filled' : ''}`} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="icon-btn icon-btn--sm" aria-label="Próxima semana" onClick={() => setDay(shiftDay(day, 7))}>
          <Icon name="chevron-right" size={18} />
        </button>
      </GlassCard>

      <div className="nutrition__grid">
        <GlassCard className="glass--orange nutrition__hero">
          <Ring
            value={goals.kcal ? totals.kcal / goals.kcal : 0} size={132} stroke={12} ariaLabel="Calorias de hoje"
            label={fmtKcal(shownKcal)} sublabel={goals.kcal ? `de ${fmtKcal(goals.kcal)} kcal` : 'kcal'}
          />
          <div className="nutrition__hero-side">
            <span className="eyebrow">Consumido</span>
            {left === null ? (
              <>
                <strong className="nutrition__left">{fmtKcal(totals.kcal)} kcal</strong>
                <Button variant="ghost" className="nutrition__goal-btn" onClick={openGoals}>Definir metas</Button>
              </>
            ) : (
              <strong className="nutrition__left">
                <span className="nutrition__left-num">{fmtKcal(Math.abs(left))}</span>
                {left >= 0 ? ' kcal restantes' : ' kcal acima da meta'}
              </strong>
            )}
            <div className="nutrition__macros">
              <MacroBar label="Proteína" value={totals.protein_g} goal={goals.protein} tone="var(--lime)" kcalPerG={4} kcal={totals.kcal} />
              <MacroBar label="Carboidratos" value={totals.carbs_g} goal={goals.carbs} tone="var(--orange)" kcalPerG={4} kcal={totals.kcal} />
              <MacroBar label="Gorduras" value={totals.fat_g} goal={goals.fat} tone="var(--violet-light)" kcalPerG={9} kcal={totals.kcal} />
            </div>
          </div>
        </GlassCard>

        <GlassCard className="glass--cyan nutrition__water">
          <Link to="/agua" className="nutrition__water-link">
            <span className="nutrition__water-icon" aria-hidden="true"><Icon name="droplet" size={22} weight="duotone" /></span>
            <span><span className="eyebrow eyebrow--cyan">Água</span><strong>{formatLiters(water ?? 0)} de {formatLiters(waterGoal)}</strong></span>
          </Link>
          {day === today && <Button variant="ghost" className="nutrition__water-btn" onClick={() => addWater(250)}>+250 ml</Button>}
        </GlassCard>

        <Link to="/nutricao/cardapio" className="glass nutrition__menu-link">
          <span className="nutrition__menu-icon" aria-hidden="true"><Icon name="list" size={22} weight="duotone" /></span>
          <span className="nutrition__menu-text">
            <strong>{coachPlans > 0 ? 'Seu professor mandou um cardápio' : 'Cardápio de exemplo'}</strong>
            <span>{coachPlans > 0 ? 'Veja e registre as refeições com um toque.' : 'Um dia de comida na sua meta e no seu orçamento.'}</span>
          </span>
          <Icon name="chevron-right" size={18} />
        </Link>

        <Link to="/formulas" className="glass nutrition__menu-link nutrition__formulas-link">
          <span className="nutrition__menu-icon" aria-hidden="true"><Icon name="target" size={22} weight="duotone" /></span>
          <span className="nutrition__menu-text">
            <strong>Fórmulas</strong>
            <span>IMC, gasto do dia, calorias para emagrecer ou ganhar massa.</span>
          </span>
          <Icon name="chevron-right" size={18} />
        </Link>

        <DayInsights list={insights} />

        {MEALS.map((meal, mi) => {
          const items = groups[meal.key];
          const prev = yesterday[meal.key];
          const t = foodTotals(items);
          return (
            <section key={meal.key} className="glass meal" aria-label={meal.label} style={{ animationDelay: `${120 + mi * 50}ms` }}>
              <header className="meal__head">
                <div>
                  <h2>{meal.label}</h2>
                  <span className="form-note">{items.length ? `${fmtKcal(t.kcal)} kcal · P ${fmtG(t.protein_g)} · C ${fmtG(t.carbs_g)} · G ${fmtG(t.fat_g)}` : 'Nada registrado'}</span>
                </div>
                <button
                  type="button" className="meal__add" aria-label={`Adicionar em ${meal.label}`}
                  onClick={() => navigate(`/nutricao/adicionar/${meal.key}?dia=${day}`)}
                >
                  <Icon name="plus" size={20} weight="bold" />
                </button>
              </header>
              {items.length === 0 && prev.length > 0 && (
                <button type="button" className="meal__repeat" onClick={() => copyEntries(prev, meal.key, day)}>
                  <Icon name="sync" size={16} />
                  Repetir de ontem
                  <span className="form-note">{prev.length} {prev.length === 1 ? 'item' : 'itens'} · {fmtKcal(foodTotals(prev).kcal)} kcal</span>
                </button>
              )}
              {items.length > 0 && (
                <ul className="meal__list">
                  {items.map((e) => (
                    <li key={e.id}>
                      <button type="button" className="meal__item" aria-label={`Editar ${e.name}`} onClick={() => edit(e)}>
                        <span className="meal__name"><strong>{e.name}</strong><span>{fmtG(e.grams)} {e.unit === 'ml' ? 'ml' : 'g'}</span></span>
                        <span className="meal__kcal">{fmtKcal(e.kcal)} kcal</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.name ?? ''}>
        {editing && (
          <div className="stack">
            <Field id="entry-grams" label={`Porção (${editing.unit === 'ml' ? 'ml' : 'g'})`} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
            {(() => {
              const g = parseGrams(grams);
              return g !== null && <p className="portion__kcal">{fmtKcal((editing.kcal * g) / editing.grams)} kcal</p>;
            })()}
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button onClick={saveGrams}>Salvar</Button>
            <Button variant="danger" onClick={async () => { await removeEntry(editing.id); setEditing(null); }}>Remover</Button>
          </div>
        )}
      </Sheet>

      <Sheet open={goalsOpen} onClose={() => setGoalsOpen(false)} title="Metas do dia">
        <div className="stack">
          <p className="form-note">As metas são suas: digite o que combinou com você ou com seu profissional.</p>
          <Field id="goal-kcal" label="Calorias (kcal)" inputMode="numeric" value={goalText.kcal} onChange={(e) => setGoalText({ ...goalText, kcal: e.target.value })} />
          <div className="goal-grid">
            <Field id="goal-p" label="Proteína (g)" inputMode="numeric" value={goalText.protein} onChange={(e) => setGoalText({ ...goalText, protein: e.target.value })} />
            <Field id="goal-c" label="Carboidratos (g)" inputMode="numeric" value={goalText.carbs} onChange={(e) => setGoalText({ ...goalText, carbs: e.target.value })} />
            <Field id="goal-f" label="Gorduras (g)" inputMode="numeric" value={goalText.fat} onChange={(e) => setGoalText({ ...goalText, fat: e.target.value })} />
          </div>
          <Button variant="ghost" onClick={() => void suggest()}><Icon name="sparkle" size={18} /> Sugerir</Button>
          <p className="form-note goal-note">
            Sugerir é uma estimativa, não é orientação nutricional: proteína 1,8 g por kg (com o peso de Medidas), gorduras 25% das calorias e o resto em carboidratos.
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button onClick={() => void saveGoals()}>Salvar metas</Button>
        </div>
      </Sheet>
    </Screen>
  );
}
