import type { Meal } from '../db/types';
import { foodInfo, type FoodUnit } from './everydayFoods';
import { builtInFood, MEALS, portion, type Macros } from './nutrition';

/**
 * Cardápio de exemplo, montado no aparelho por regras simples a partir da meta de calorias e proteína
 * da própria pessoa (ou do professor), do orçamento e do que ela não come.
 * É um exemplo para inspirar, não uma prescrição: não usa doenças, remédios nem exames.
 */
export type Budget = 'economico' | 'medio' | 'livre';
export type Exclude = 'carne' | 'peixe' | 'leite' | 'ovo';
type Role = 'carbo' | 'leguminosa' | 'proteina' | 'laticinio' | 'fruta' | 'verdura' | 'gordura';

export const BUDGETS: Array<{ key: Budget; label: string; hint: string }> = [
  { key: 'economico', label: 'Até R$ 20 por dia', hint: 'arroz, feijão, frango, ovos e frutas da estação' },
  { key: 'medio', label: 'Até R$ 40 por dia', hint: 'mais variedade de carnes e laticínios' },
  { key: 'livre', label: 'Sem limite', hint: 'peixes, cortes nobres e frutas caras entram' },
];
export const EXCLUDES: Array<{ key: Exclude; label: string }> = [
  { key: 'carne', label: 'Carne e frango' }, { key: 'peixe', label: 'Peixe' }, { key: 'leite', label: 'Leite e derivados' }, { key: 'ovo', label: 'Ovo' },
];

export interface MenuFood {
  slug: string;
  role: Role;
  meals: Meal[];
  /** 1 econômico, 2 médio, 3 caro. */
  tier: 1 | 2 | 3;
  /** Preço médio de mercado em R$ por kg (ou litro) já pronto para comer: estimativa que muda por cidade. */
  price: number;
  min: number;
  max: number;
  step: number;
  excludedBy?: Exclude[];
}

const M = (slug: string, role: Role, meals: Meal[], tier: 1 | 2 | 3, price: number, min: number, max: number, step: number, excludedBy?: Exclude[]): MenuFood =>
  ({ slug, role, meals, tier, price, min, max, step, ...(excludedBy ? { excludedBy } : {}) });
const MAIN: Meal[] = ['almoco', 'jantar'];
const LIGHT: Meal[] = ['cafe', 'lanche'];

export const MENU_FOODS: MenuFood[] = [
  M('arroz-branco-cozido', 'carbo', MAIN, 1, 3, 90, 400, 10),
  M('arroz-integral-cozido', 'carbo', MAIN, 2, 4, 90, 400, 10),
  M('macarrao-cozido', 'carbo', MAIN, 1, 4.5, 110, 400, 10),
  M('batata-doce-cozida', 'carbo', MAIN, 1, 6, 100, 350, 10),
  M('mandioca-cozida', 'carbo', MAIN, 1, 6, 80, 300, 10),
  M('batata-cozida', 'carbo', MAIN, 1, 6, 100, 350, 10),
  M('cuscuz-milho', 'carbo', ['cafe', 'jantar'], 1, 3, 100, 400, 10),
  M('pao-frances', 'carbo', LIGHT, 1, 16, 50, 150, 50),
  M('pao-forma-integral', 'carbo', LIGHT, 2, 20, 50, 150, 25),
  M('aveia-flocos', 'carbo', LIGHT, 1, 15, 30, 100, 10),
  M('tapioca-goma', 'carbo', LIGHT, 1, 14, 50, 150, 10),
  M('feijao-carioca', 'leguminosa', MAIN, 1, 3.5, 140, 280, 10),
  M('feijao-preto', 'leguminosa', MAIN, 1, 3.5, 140, 280, 10),
  M('lentilha', 'leguminosa', MAIN, 2, 6, 140, 280, 10),
  M('frango-peito-grelhado', 'proteina', MAIN, 1, 32, 80, 300, 10, ['carne']),
  M('frango-coxa-cozida', 'proteina', MAIN, 1, 20, 80, 300, 10, ['carne']),
  M('carne-moida', 'proteina', MAIN, 2, 48, 80, 300, 10, ['carne']),
  M('lombo-porco-assado', 'proteina', MAIN, 2, 38, 80, 300, 10, ['carne']),
  M('patinho-grelhado', 'proteina', MAIN, 3, 62, 80, 300, 10, ['carne']),
  M('tilapia-grelhada', 'proteina', MAIN, 3, 55, 80, 300, 10, ['peixe']),
  M('atum-oleo', 'proteina', MAIN, 2, 60, 60, 200, 10, ['peixe']),
  M('salmao-grelhado', 'proteina', MAIN, 3, 110, 80, 250, 10, ['peixe']),
  M('tofu', 'proteina', MAIN, 2, 35, 100, 300, 10),
  M('ovo-cozido', 'proteina', ['cafe', 'lanche', 'almoco', 'jantar'], 1, 17, 50, 200, 50, ['ovo']),
  M('iogurte-natural', 'laticinio', LIGHT, 1, 18, 100, 200, 10, ['leite']),
  M('leite-integral', 'laticinio', LIGHT, 1, 5.5, 200, 400, 50, ['leite']),
  M('queijo-minas-frescal', 'laticinio', LIGHT, 2, 42, 30, 90, 10, ['leite']),
  M('whey', 'laticinio', LIGHT, 3, 150, 30, 60, 30, ['leite']),
  M('banana-prata', 'fruta', LIGHT, 1, 6, 70, 210, 70),
  M('maca', 'fruta', LIGHT, 1, 10, 130, 260, 130),
  M('laranja-pera', 'fruta', LIGHT, 1, 4, 150, 300, 150),
  M('mamao-papaia', 'fruta', LIGHT, 1, 8, 150, 300, 50),
  M('melancia', 'fruta', LIGHT, 1, 3, 200, 400, 100),
  M('manga', 'fruta', LIGHT, 1, 7, 150, 300, 50),
  M('uva', 'fruta', LIGHT, 2, 12, 100, 200, 50),
  M('morango', 'fruta', LIGHT, 3, 25, 100, 200, 50),
  M('alface-crespa', 'verdura', MAIN, 1, 12, 40, 80, 20),
  M('tomate', 'verdura', MAIN, 1, 8, 80, 160, 20),
  M('cenoura-cozida', 'verdura', MAIN, 1, 5, 80, 160, 20),
  M('beterraba-cozida', 'verdura', MAIN, 1, 6, 80, 160, 20),
  M('abobrinha-cozida', 'verdura', MAIN, 1, 7, 80, 160, 20),
  M('repolho', 'verdura', MAIN, 1, 5, 60, 120, 20),
  M('brocolis-cozido', 'verdura', MAIN, 2, 15, 80, 160, 20),
  M('amendoim', 'gordura', ['lanche'], 1, 25, 20, 60, 10),
  M('pasta-amendoim', 'gordura', ['lanche'], 2, 40, 15, 45, 15),
];

export interface MenuInput {
  kcal: number;
  protein: number;
  budget: Budget;
  excludes: Exclude[];
  seed: number;
}

export interface MenuItem extends Macros {
  slug: string;
  name: string;
  role: Role;
  amount: number;
  unit: FoodUnit;
  /** "2 ovos", "1 pão": só quando a unidade ajuda. */
  units: string | null;
  cost: number;
}
export interface MenuMeal { meal: Meal; label: string; items: MenuItem[]; totals: Macros }
export interface Menu { input: MenuInput; meals: MenuMeal[]; totals: Macros; cost: number }

export class MenuError extends Error {}

export const MENU_MIN_KCAL = 1200;
export const MENU_MAX_KCAL = 5000;

const KCAL_SHARE: Record<Meal, number> = { cafe: 0.25, almoco: 0.35, lanche: 0.12, jantar: 0.28 };
const PROTEIN_SHARE: Record<Meal, number> = { cafe: 0.2, almoco: 0.35, lanche: 0.15, jantar: 0.3 };
const TIER_OF: Record<Budget, number> = { economico: 1, medio: 2, livre: 3 };

/** Gerador pequeno e determinístico: a mesma semente dá o mesmo cardápio. */
function random(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const UNIT_WORDS: Record<string, [string, string, number]> = {
  'ovo-cozido': ['ovo', 'ovos', 50], 'pao-frances': ['pão', 'pães', 50], 'banana-prata': ['banana', 'bananas', 70],
  maca: ['maçã', 'maçãs', 130], 'laranja-pera': ['laranja', 'laranjas', 150], 'pao-forma-integral': ['fatia', 'fatias', 25],
};

interface Slot { food: MenuFood; amount: number }

const per = (food: MenuFood) => builtInFood(food.slug)!;
const clamp = (food: MenuFood, v: number) => Math.min(food.max, Math.max(food.min, Math.round(v / food.step) * food.step));
const macrosOf = (s: Slot) => portion(per(s.food), s.amount);

export function buildMenu(input: MenuInput): Menu {
  if (!Number.isFinite(input.kcal) || input.kcal < MENU_MIN_KCAL || input.kcal > MENU_MAX_KCAL) {
    throw new MenuError(`O cardápio de exemplo vai de ${MENU_MIN_KCAL} a ${MENU_MAX_KCAL} kcal por dia.`);
  }
  const rnd = random(input.seed);
  const tier = TIER_OF[input.budget];
  const used = new Set<string>();
  const options = (role: Role, meal: Meal) => MENU_FOODS.filter((f) =>
    f.role === role && f.meals.includes(meal) && f.tier <= tier && !(f.excludedBy ?? []).some((e) => input.excludes.includes(e)));
  const pick = (role: Role, meal: Meal): MenuFood | null => {
    const all = options(role, meal);
    const fresh = all.filter((f) => !used.has(f.slug));
    const list = fresh.length ? fresh : all;
    if (!list.length) return null;
    const food = list[Math.floor(rnd() * list.length)];
    used.add(food.slug);
    return food;
  };

  const days: Array<{ meal: Meal; slots: Slot[] }> = [];
  for (const { key: meal } of MEALS) {
    const slots: Slot[] = [];
    const put = (food: MenuFood | null) => { if (food) slots.push({ food, amount: food.min }); return food; };
    const kcalGoal = input.kcal * KCAL_SHARE[meal];
    const proteinGoal = input.protein * PROTEIN_SHARE[meal];

    const carbo = put(pick('carbo', meal));
    if (meal === 'almoco' || meal === 'jantar') {
      if (meal === 'almoco') put(pick('leguminosa', meal));
      const main = put(pick('proteina', meal));
      // Sem carne, peixe, ovo ou tofu no orçamento, o feijão vem dobrado no lugar da proteína.
      if (!main) put(pick('leguminosa', meal));
      put(pick('verdura', meal));
      if (meal === 'almoco') put(pick('verdura', meal));
    } else {
      const lightProtein = rnd() < 0.5 ? (pick('laticinio', meal) ?? pick('proteina', meal)) : (pick('proteina', meal) ?? pick('laticinio', meal));
      put(lightProtein);
      put(pick('fruta', meal));
    }

    // Proteína da refeição primeiro, depois o carboidrato completa as calorias.
    const proteinSlot = slots.find((s) => s.food.role === 'proteina' || s.food.role === 'laticinio');
    if (proteinSlot) {
      const others = slots.filter((s) => s !== proteinSlot).reduce((a, s) => a + macrosOf(s).protein_g, 0);
      const perGram = per(proteinSlot.food).protein_g / 100;
      proteinSlot.amount = clamp(proteinSlot.food, Math.max(0, proteinGoal - others) / perGram);
    }
    const carboSlot = carbo ? slots.find((s) => s.food === carbo)! : null;
    if (carboSlot) {
      const others = slots.filter((s) => s !== carboSlot).reduce((a, s) => a + macrosOf(s).kcal, 0);
      carboSlot.amount = clamp(carboSlot.food, (kcalGoal - others) / (per(carboSlot.food).kcal / 100));
    }
    days.push({ meal, slots });
  }

  // Ajuste do dia: cresce ou encolhe em passos até ficar perto da meta.
  const total = () => days.reduce((a, d) => a + d.slots.reduce((b, s) => b + macrosOf(s).kcal, 0), 0);
  const growOrder: Role[] = ['carbo', 'leguminosa', 'fruta', 'laticinio', 'gordura', 'proteina'];
  const shrinkOrder: Role[] = ['carbo', 'gordura', 'fruta', 'leguminosa', 'laticinio', 'proteina'];
  const lanche = days.find((d) => d.meal === 'lanche')!;
  for (let guard = 0; guard < 400 && total() < input.kcal * 0.97; guard++) {
    const slot = growOrder.flatMap((r) => days.flatMap((d) => d.slots.filter((s) => s.food.role === r && s.amount < s.food.max)))[0];
    if (slot) { slot.amount = Math.min(slot.food.max, slot.amount + slot.food.step); continue; }
    if (!lanche.slots.some((s) => s.food.role === 'gordura')) {
      const fat = pick('gordura', 'lanche');
      if (fat) { lanche.slots.push({ food: fat, amount: fat.min }); continue; }
    }
    break;
  }
  for (let guard = 0; guard < 400 && total() > input.kcal * 1.03; guard++) {
    const slot = shrinkOrder.flatMap((r) => days.flatMap((d) => d.slots.filter((s) => s.food.role === r && s.amount > s.food.min)))[0];
    if (!slot) break;
    slot.amount = Math.max(slot.food.min, slot.amount - slot.food.step);
  }

  const meals: MenuMeal[] = days.map(({ meal, slots }) => {
    const items = slots.map((s): MenuItem => {
      const food = per(s.food);
      const words = UNIT_WORDS[s.food.slug];
      const count = words ? Math.round(s.amount / words[2]) : 0;
      return {
        slug: s.food.slug, name: food.name, role: s.food.role, amount: s.amount, unit: foodInfo(s.food.slug).unit,
        units: words && count > 0 ? `${count} ${count === 1 ? words[0] : words[1]}` : null,
        cost: Math.round(((s.amount * s.food.price) / 1000) * 100) / 100,
        ...portion(food, s.amount),
      };
    });
    return { meal, label: MEALS.find((m) => m.key === meal)!.label, items, totals: sumMacros(items) };
  });
  const all = meals.flatMap((m) => m.items);
  return { input, meals, totals: sumMacros(all), cost: Math.round(all.reduce((a, i) => a + i.cost, 0) * 100) / 100 };
}

function sumMacros(list: Macros[]): Macros {
  const r = (v: number) => Math.round(v * 10) / 10;
  const t = list.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein_g: a.protein_g + e.protein_g, carbs_g: a.carbs_g + e.carbs_g, fat_g: a.fat_g + e.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
  return { kcal: r(t.kcal), protein_g: r(t.protein_g), carbs_g: r(t.carbs_g), fat_g: r(t.fat_g) };
}
