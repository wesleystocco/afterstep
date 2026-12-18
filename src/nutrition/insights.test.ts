import type { MealEntry } from '../db/types';
import { dayInsights, type InsightInput } from './insights';

let n = 0;
const entry = (name: string, grams: number, kcal: number, carbs = 0, protein = 0, unit?: 'ml'): MealEntry => ({
  id: `e${++n}`, user_id: 'u1', day: '2026-12-18', meal: 'almoco', name, grams, kcal, protein_g: protein, carbs_g: carbs, fat_g: 0,
  food_id: null, updated_at: `2026-12-18T12:00:${String(n % 60).padStart(2, '0')}.000Z`, deleted_at: null, server_seq: null, dirty: 1,
  ...(unit ? { unit } : {}),
});

const base = (over: Partial<InsightInput> = {}): InsightInput => ({
  entries: [], goals: { kcal: 2000, protein: 120, carbs: null, fat: null }, goal: 'emagrecimento',
  waterMl: 2500, waterGoalMl: 2500, isToday: true, hour: 12, daysSinceWorkout: 0, week: null, ...over,
});
const ids = (input: InsightInput) => dayInsights(input).map((i) => i.id);

it('says how much the day went over the calorie goal, in the words of the goal', () => {
  const [first] = dayInsights(base({ entries: [entry('Pizza de muçarela', 800, 2080), entry('Arroz branco, cozido', 200, 256)] }));
  expect(first).toMatchObject({ id: 'acima', tone: 'alerta', title: 'Passou 336 kcal da meta' });
  expect(first.text).toMatch(/emagrecer/);
  const strength = dayInsights(base({ goal: 'forca', entries: [entry('Pizza de muçarela', 900, 2340)] }))[0];
  expect(strength.text).not.toMatch(/emagrecer/);
});

it('ignores small overshoots', () => {
  expect(ids(base({ entries: [entry('Arroz branco, cozido', 1000, 2080)] }))).not.toContain('acima');
});

it('adds up the sugar of sweet drinks and compares it with the WHO limit', () => {
  const soda = entry('Refrigerante de cola', 700, 238, 60.9, 0, 'ml');
  const [sugar] = dayInsights(base({ entries: [soda] }));
  expect(sugar).toMatchObject({ id: 'acucar', tone: 'alerta', title: '61 g de açúcar em bebidas' });
  expect(sugar.text).toMatch(/700 ml/);
  expect(sugar.text).toMatch(/50 g/);
  // Bebida sem açúcar e suco sem açúcar não contam.
  expect(ids(base({ entries: [entry('Refrigerante zero', 700, 0, 0, 0, 'ml'), entry('Suco de uva integral', 200, 140, 34, 0, 'ml')] }))).not.toContain('acucar');
});

it('shows the calories of alcohol', () => {
  const beers = entry('Cerveja pilsen', 1050, 441, 34.7, 3.2, 'ml');
  const alcohol = dayInsights(base({ entries: [beers] })).find((i) => i.id === 'alcool')!;
  expect(alcohol).toMatchObject({ tone: 'alerta', title: '441 kcal em bebida alcoólica' });
  expect(alcohol.text).toMatch(/1,05 L/);
});

it('counts fried food, fast food and ultra-processed items from two up', () => {
  expect(ids(base({ entries: [entry('Coxinha de frango', 80, 226)] }))).not.toContain('frituras');
  const two = dayInsights(base({ entries: [entry('Coxinha de frango', 80, 226), entry('X-bacon', 230, 656)] })).find((i) => i.id === 'frituras')!;
  expect(two.title).toBe('2 itens de fritura, fast food ou ultraprocessado');
});

it('points out missing protein only at the end of the day', () => {
  const low = { entries: [entry('Arroz branco, cozido', 300, 384, 84, 7.5)] };
  expect(ids(base({ ...low, hour: 12 }))).not.toContain('proteina');
  expect(dayInsights(base({ ...low, hour: 20 })).find((i) => i.id === 'proteina')?.title).toBe('Faltaram 113 g de proteína');
  expect(ids(base({ ...low, isToday: false, hour: 9 }))).toContain('proteina');
});

it('for muscle gain, warns when the day ended well below the goal', () => {
  const day = { goal: 'hipertrofia' as const, entries: [entry('Arroz branco, cozido', 500, 640, 140)], hour: 21 };
  expect(dayInsights(base(day)).find((i) => i.id === 'abaixo')?.title).toBe('Faltaram 1.360 kcal da meta');
  expect(ids(base({ ...day, goal: 'emagrecimento' }))).not.toContain('abaixo');
});

it('nudges water and movement, saying why for weight loss', () => {
  const out = dayInsights(base({ waterMl: 1000, daysSinceWorkout: 4 }));
  expect(out.find((i) => i.id === 'agua')?.title).toBe('Faltam 1,5 L de água');
  const move = out.find((i) => i.id === 'mover')!;
  expect(move.title).toBe('Seu último treino foi há 4 dias');
  expect(move.text).toMatch(/emagrecer/);
  expect(dayInsights(base({ daysSinceWorkout: null })).find((i) => i.id === 'mover')?.title).toBe('Que tal mexer o corpo hoje?');
  expect(ids(base({ isToday: false, waterMl: 0 }))).not.toContain('agua');
});

it('looks at the week when there are three or more days recorded', () => {
  const out = dayInsights(base({ week: { daysLogged: 4, avgKcal: 2400 } }));
  expect(out.find((i) => i.id === 'semana')).toMatchObject({ tone: 'alerta', title: 'Semana acima da meta' });
  expect(ids(base({ week: { daysLogged: 2, avgKcal: 3000 } }))).not.toContain('semana');
});

it('praises a day inside the goal and asks for a goal when there is none', () => {
  const good = [entry('Arroz branco, cozido', 300, 600), entry('Peito de frango grelhado', 400, 636, 0, 128), entry('Banana-prata', 700, 686)];
  expect(dayInsights(base({ entries: good, hour: 20 }))[0]).toMatchObject({ id: 'bom', tone: 'bom' });
  expect(ids(base({ goals: { kcal: null, protein: null, carbs: null, fat: null } }))).toContain('sem-meta');
});

it('puts warnings first and shows at most four', () => {
  const messy = [
    entry('Refrigerante de cola', 1000, 340, 87, 0, 'ml'), entry('Cerveja pilsen', 1000, 420, 33, 3, 'ml'),
    entry('X-bacon', 230, 656), entry('Coxinha de frango', 160, 453), entry('Brigadeiro', 100, 400),
  ];
  const out = dayInsights(base({ entries: messy, waterMl: 500, daysSinceWorkout: 5, hour: 21 }));
  expect(out).toHaveLength(4);
  expect(out.slice(0, 3).every((i) => i.tone === 'alerta')).toBe(true);
});
