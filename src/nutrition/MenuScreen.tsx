import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { latestMeasurement } from '../body/body';
import { getMeta, setMeta } from '../db/local';
import type { Meal } from '../db/types';
import { dismissMealPlan, myMealPlans } from '../gym/api';
import { bodyEnabled, getProfile, nutritionEnabled } from '../profile/profile';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Screen } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { localDay } from '../water/water';
import { buildMenu, MENU_MAX_KCAL, MENU_MIN_KCAL, type Budget, type Exclude, type Menu } from './menu';
import { asMenu, MenuOptions, MenuView } from './MenuView';
import { addFood, builtInFood, getGoals, suggestGoals } from './nutrition';
import './nutrition.css';
import './menu.css';

type Prefs = { budget: Budget; excludes: Exclude[] };
const PREFS_KEY = 'menu:prefs';
const LAST_KEY = 'menu:last';

/** Registra uma refeição do cardápio no dia de hoje, uma linha por alimento. */
export async function registerMeal(menu: Menu, meal: Meal): Promise<void> {
  const items = menu.meals.find((m) => m.meal === meal)?.items ?? [];
  for (const i of items) {
    const base = builtInFood(i.slug);
    const per100 = base ?? {
      kcal: (i.kcal * 100) / i.amount, protein_g: (i.protein_g * 100) / i.amount, carbs_g: (i.carbs_g * 100) / i.amount, fat_g: (i.fat_g * 100) / i.amount,
    };
    await addFood({ id: '', name: base?.name ?? i.name, ...per100, unit: i.unit }, i.amount, meal, localDay());
  }
}

interface CoachPlan { id: string; menu: Menu; note: string | null; coach: string; date: string }

export function MenuScreen() {
  const navigate = useNavigate();
  const profile = useLiveQuery(async () => (await getProfile()) ?? null, []);
  const weight = useLiveQuery(async () => (bodyEnabled((await getProfile()) ?? undefined) ? (await latestMeasurement())?.weight_kg ?? null : null), []);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [done, setDone] = useState<Record<string, Meal[]>>({});
  const [plans, setPlans] = useState<CoachPlan[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setPrefs((await getMeta<Prefs>(PREFS_KEY)) ?? { budget: 'economico', excludes: [] });
      setMenu((await getMeta<Menu>(LAST_KEY)) ?? null);
    })();
    // Cardápios do professor só existem online e depois do SQL 0012; sem isso, a seção some.
    void myMealPlans().then((r) => {
      if (!r.ok) return;
      setPlans(r.data.flatMap((p) => {
        const m = asMenu(p.plan);
        return m ? [{ id: p.id, menu: m, note: p.note, coach: p.coach_name, date: p.created_at }] : [];
      }));
    });
  }, []);

  if (profile === undefined || weight === undefined || prefs === null) return <Screen title="Cardápio de exemplo"><Skeleton height="240px" /></Screen>;

  const back = () => navigate('/nutricao');
  if (!nutritionEnabled(profile ?? undefined)) {
    return (
      <Screen title="Cardápio de exemplo" className="screen--orange">
        <EmptyState icon="food" title="Ative Nutrição" text="O cardápio usa a sua meta de Nutrição." action={<Button onClick={back}>Voltar</Button>} />
      </Screen>
    );
  }

  const goals = getGoals(profile);
  const kcal = goals.kcal;
  const protein = kcal ? (goals.protein ?? suggestGoals(kcal, weight).protein) : null;

  async function savePrefs(next: Prefs) {
    setPrefs(next);
    await setMeta(PREFS_KEY, next);
  }

  async function generate() {
    if (!kcal || !protein || !prefs) return;
    try {
      const next = buildMenu({ kcal, protein, budget: prefs.budget, excludes: prefs.excludes, seed: Date.now() % 2147483647 });
      setMenu(next);
      setError(null);
      setDone((d) => ({ ...d, mine: [] }));
      await setMeta(LAST_KEY, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível montar.');
    }
  }

  async function register(key: string, m: Menu, meal: Meal) {
    await registerMeal(m, meal);
    setDone((d) => ({ ...d, [key]: [...(d[key] ?? []), meal] }));
  }

  const outOfRange = kcal !== null && (kcal < MENU_MIN_KCAL || kcal > MENU_MAX_KCAL);

  return (
    <Screen className="screen--orange menu-screen">
      <header className="checkin__bar">
        <button type="button" className="checkin__back" aria-label="Voltar" onClick={back}><Icon name="chevron-left" /></button>
        <span className="checkin__title">Cardápio de exemplo</span>
      </header>

      {plans.map((p) => (
        <GlassCard key={p.id} className="glass--orange menu-coach">
          <p className="eyebrow">Do seu professor</p>
          <h2 className="menu-coach__title">Cardápio de {p.coach}</h2>
          {p.note && <p className="menu-coach__note">“{p.note}”</p>}
          <MenuView menu={p.menu} registered={done[p.id]} onRegister={(meal) => void register(p.id, p.menu, meal)} />
          <p className="form-note">Sugestão do seu professor. Não substitui o acompanhamento de um nutricionista.</p>
          <Button variant="ghost" onClick={async () => { await dismissMealPlan(p.id); setPlans((all) => all.filter((x) => x.id !== p.id)); }}>
            Dispensar este cardápio
          </Button>
        </GlassCard>
      ))}

      <GlassCard className="menu-intro">
        <h1 className="menu-intro__title">Um dia de comida que cabe na sua meta</h1>
        {kcal === null ? (
          <>
            <p className="form-note">O cardápio parte da sua meta de calorias. Defina a meta primeiro: dá para usar a estimativa em Metas.</p>
            <Button onClick={() => navigate('/nutricao?metas=1')}>Definir minha meta</Button>
          </>
        ) : outOfRange ? (
          <p className="form-note">Sua meta é de {kcal} kcal. O exemplo vai de {MENU_MIN_KCAL} a {MENU_MAX_KCAL} kcal por dia; fora disso, converse com um nutricionista.</p>
        ) : (
          <>
            <p className="form-note">
              Montado pelo app com a sua meta de <strong>{kcal} kcal</strong> e <strong>{protein} g de proteína</strong>, com comida simples do dia a dia.
              É um exemplo para inspirar, não é prescrição: para um plano alimentar, procure um nutricionista.
            </p>
            <MenuOptions budget={prefs.budget} excludes={prefs.excludes}
              onBudget={(budget) => void savePrefs({ ...prefs, budget })} onExcludes={(excludes) => void savePrefs({ ...prefs, excludes })} />
            <Button onClick={() => void generate()}><Icon name="sparkle" size={18} /> {menu ? 'Montar outro' : 'Montar cardápio'}</Button>
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </GlassCard>

      {menu && kcal !== null && !outOfRange && menu.input.kcal === kcal && (
        <GlassCard className="menu-result">
          <MenuView menu={menu} registered={done.mine} onRegister={(meal) => void register('mine', menu, meal)} />
        </GlassCard>
      )}
    </Screen>
  );
}
