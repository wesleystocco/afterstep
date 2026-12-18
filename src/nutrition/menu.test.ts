import { builtInFood } from './nutrition';
import { buildMenu, MENU_FOODS, MenuError, type MenuInput } from './menu';

const input = (over: Partial<MenuInput> = {}): MenuInput => ({ kcal: 2000, protein: 120, budget: 'medio', excludes: [], seed: 1, ...over });

it('every food of the menu exists in the app base', () => {
  for (const f of MENU_FOODS) expect(builtInFood(f.slug), f.slug).toBeDefined();
});

it('fills the calorie goal within 10% across goals and seeds', () => {
  for (const kcal of [1500, 2000, 2600, 3400]) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const menu = buildMenu(input({ kcal, protein: Math.round(kcal * 0.06), seed }));
      expect(Math.abs(menu.totals.kcal - kcal) / kcal, `${kcal} kcal, seed ${seed}: ${menu.totals.kcal}`).toBeLessThanOrEqual(0.1);
    }
  }
});

it('gets close to the protein goal', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const menu = buildMenu(input({ seed }));
    expect(menu.totals.protein_g, `seed ${seed}`).toBeGreaterThanOrEqual(120 * 0.85);
  }
});

it('has the four meals, lunch with rice and beans, and fruit somewhere in the day', () => {
  const menu = buildMenu(input());
  expect(menu.meals.map((m) => m.meal)).toEqual(['cafe', 'almoco', 'lanche', 'jantar']);
  const lunch = menu.meals[1].items.map((i) => i.role);
  expect(lunch).toEqual(expect.arrayContaining(['carbo', 'leguminosa', 'proteina', 'verdura']));
  expect(menu.meals.flatMap((m) => m.items).some((i) => i.role === 'fruta')).toBe(true);
});

it('the cheap budget uses only cheap foods and stays near R$ 20 a day', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const menu = buildMenu(input({ budget: 'economico', seed }));
    for (const item of menu.meals.flatMap((m) => m.items)) {
      expect(MENU_FOODS.find((f) => f.slug === item.slug)!.tier, item.slug).toBe(1);
    }
    expect(menu.cost, `seed ${seed}`).toBeLessThanOrEqual(22);
  }
});

it('never uses what the person does not eat', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const menu = buildMenu(input({ excludes: ['carne', 'peixe'], seed }));
    for (const item of menu.meals.flatMap((m) => m.items)) {
      const ex = MENU_FOODS.find((f) => f.slug === item.slug)!.excludedBy ?? [];
      expect(ex.includes('carne') || ex.includes('peixe'), item.slug).toBe(false);
    }
    expect(Math.abs(menu.totals.kcal - 2000) / 2000).toBeLessThanOrEqual(0.1);
  }
  const noDairyNoEgg = buildMenu(input({ excludes: ['leite', 'ovo'] }));
  expect(noDairyNoEgg.meals.flatMap((m) => m.items).some((i) => /ovo|leite|iogurte|queijo/i.test(i.name))).toBe(false);
});

it('is the same for the same seed and changes with another', () => {
  expect(buildMenu(input())).toEqual(buildMenu(input()));
  const names = new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(buildMenu(input({ seed })).meals.map((m) => m.items.map((i) => i.slug)))));
  expect(names.size).toBeGreaterThan(1);
});

it('refuses goals below 1200 or above 5000 kcal', () => {
  expect(() => buildMenu(input({ kcal: 1100 }))).toThrow(MenuError);
  expect(() => buildMenu(input({ kcal: 5200 }))).toThrow(MenuError);
});

it('writes portions people understand: eggs in units, drinks in ml', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const item of buildMenu(input({ seed })).meals.flatMap((m) => m.items)) {
      if (item.slug === 'ovo-cozido') expect(item.amount % 50, 'ovo').toBe(0);
      if (item.slug === 'leite-integral') expect(item.unit).toBe('ml');
      expect(item.amount).toBeGreaterThan(0);
    }
  }
});
