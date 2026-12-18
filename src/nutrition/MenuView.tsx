import type { Meal } from '../db/types';
import { Button } from '../ui/Button';
import { fmtG, fmtKcal } from './format';
import { BUDGETS, EXCLUDES, type Budget, type Exclude, type Menu, type MenuItem } from './menu';
import { isMeal } from './nutrition';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** Orçamento e o que a pessoa não come: os mesmos controles para o aluno e para o professor. */
export function MenuOptions({ budget, excludes, onBudget, onExcludes }: {
  budget: Budget; excludes: Exclude[]; onBudget: (b: Budget) => void; onExcludes: (e: Exclude[]) => void;
}) {
  return (
    <div className="menu-options">
      <fieldset className="menu-options__group">
        <legend>Quanto dá para gastar com comida</legend>
        <div className="menu-chips" role="radiogroup" aria-label="Orçamento por dia">
          {BUDGETS.map((b) => (
            <button key={b.key} type="button" role="radio" aria-checked={budget === b.key}
              className={`menu-chip${budget === b.key ? ' is-on' : ''}`} onClick={() => onBudget(b.key)}>
              <strong>{b.label}</strong><span>{b.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="menu-options__group">
        <legend>Não come</legend>
        <div className="menu-chips menu-chips--row">
          {EXCLUDES.map((x) => {
            const on = excludes.includes(x.key);
            return (
              <button key={x.key} type="button" aria-pressed={on} className={`menu-chip menu-chip--small${on ? ' is-on' : ''}`}
                onClick={() => onExcludes(on ? excludes.filter((k) => k !== x.key) : [...excludes, x.key])}>
                {x.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

const amountText = (i: MenuItem) => `${fmtG(i.amount)} ${i.unit}${i.units ? ` (${i.units})` : ''}`;

/** O cardápio montado: totais do dia, custo estimado e cada refeição com as porções. */
export function MenuView({ menu, onRegister, registered }: {
  menu: Menu;
  /** Quando existe, cada refeição ganha "Registrar no … de hoje". */
  onRegister?: (meal: Meal) => void;
  registered?: Meal[];
}) {
  return (
    <div className="menu-view">
      <div className="menu-total">
        <p className="menu-total__kcal"><span>{fmtKcal(menu.totals.kcal)}</span> kcal no dia</p>
        <p className="menu-total__macros">
          Proteína {fmtG(menu.totals.protein_g)} g · Carboidratos {fmtG(menu.totals.carbs_g)} g · Gorduras {fmtG(menu.totals.fat_g)} g
        </p>
        <p className="menu-total__cost">Custo estimado: {money.format(menu.cost)} por dia</p>
      </div>
      {menu.meals.map((m) => (
        <section key={m.meal} className="menu-meal" aria-label={m.label}>
          <header className="menu-meal__head">
            <h3>{m.label}</h3>
            <span>{fmtKcal(m.totals.kcal)} kcal</span>
          </header>
          <ul className="menu-meal__items">
            {m.items.map((i) => (
              <li key={i.slug}>
                <span className="menu-meal__name">{i.name}</span>
                <span className="menu-meal__amount">{amountText(i)}</span>
                <span className="menu-meal__kcal">{fmtKcal(i.kcal)} kcal</span>
              </li>
            ))}
          </ul>
          {onRegister && (
            registered?.includes(m.meal)
              ? <p className="form-success menu-meal__done" role="status">Registrado no {m.label.toLowerCase()} de hoje.</p>
              : <Button variant="ghost" className="menu-meal__add" onClick={() => onRegister(m.meal)}>Registrar no {m.label.toLowerCase()} de hoje</Button>
          )}
        </section>
      ))}
      <p className="form-note menu-view__note">Preços médios de mercado: mudam por cidade e época. Troque à vontade por alimentos parecidos.</p>
    </div>
  );
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Confere o cardápio que veio do servidor antes de mostrar: qualquer coisa fora do formato é descartada. */
export function asMenu(raw: unknown): Menu | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<Menu>;
  if (!Array.isArray(m.meals) || !m.totals || !num(m.totals.kcal) || !num(m.cost)) return null;
  for (const meal of m.meals) {
    if (!meal || !isMeal(meal.meal) || typeof meal.label !== 'string' || !Array.isArray(meal.items) || !meal.totals || !num(meal.totals.kcal)) return null;
    for (const i of meal.items) {
      if (!i || typeof i.name !== 'string' || typeof i.slug !== 'string' || !num(i.amount) || !num(i.kcal) || (i.unit !== 'g' && i.unit !== 'ml')) return null;
      if (!num(i.protein_g) || !num(i.carbs_g) || !num(i.fat_g)) return null;
    }
  }
  return m as Menu;
}
