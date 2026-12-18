import { db, resetLocalData, setMeta } from '../db/local';
import type { Food } from '../db/types';
import { defaultConsent, getProfile, saveProfile } from '../profile/profile';
import {
  addFood, addManual, byMeal, foodTotals, listDay, MEALS, portion, recentFoods, removeEntry, searchFoods, setGoals,
  suggestGoals, updateGrams, weekDays,
  entryTags,
} from './nutrition';
import { EVERYDAY_FOODS, foodInfo } from './everydayFoods';
import { TACO_FOODS } from './tacoFoods';

const food = (slug: string, name: string, kcal: number, p: number, c: number, f: number): Food => ({
  id: `f-${slug}`, slug, name, kcal, protein_g: p, carbs_g: c, fat_g: f, source: 'TACO', updated_at: '2026-12-16T00:00:00.000Z', deleted_at: null, server_seq: 1,
});
const rice = food('arroz-branco-cozido', 'Arroz branco, cozido', 128, 2.5, 28.1, 0.2);
const chicken = food('frango-peito-grelhado', 'Peito de frango grelhado', 159, 32, 0, 2.5);
const bread = food('pao-frances', 'Pão francês', 300, 8, 58.6, 3.1);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, nutrition: true } } });
  await db.foods.bulkPut([rice, chicken, bread]);
});

it('lists the four meals in the order of the day', () => {
  expect(MEALS.map((m) => m.label)).toEqual(['Café da manhã', 'Almoço', 'Lanche', 'Jantar']);
});

it('scales per-100 g values to the portion, one decimal', () => {
  expect(portion(rice, 150)).toEqual({ kcal: 192, protein_g: 3.8, carbs_g: 42.2, fat_g: 0.3 });
});

it('saves a copy of the values, so editing the base later never changes history', async () => {
  const e = await addFood(rice, 150, 'almoco', '2026-12-16');
  await db.foods.put({ ...rice, kcal: 999 });
  const [saved] = await listDay('2026-12-16');
  expect(saved).toMatchObject({ id: e.id, name: 'Arroz branco, cozido', grams: 150, kcal: 192, food_id: rice.id, meal: 'almoco' });
});

it('refuses portions outside 1 g to 5 kg', async () => {
  await expect(addFood(rice, 0, 'almoco', '2026-12-16')).rejects.toThrow('gramas');
  await expect(addFood(rice, 5001, 'almoco', '2026-12-16')).rejects.toThrow('gramas');
});

it('creates a manual food with the values of the portion typed', async () => {
  const e = await addManual({ name: '  Tapioca da esquina ', grams: 80, kcal: 210, protein_g: 0.5, carbs_g: 52, fat_g: 0 }, 'cafe', '2026-12-16');
  expect(e).toMatchObject({ name: 'Tapioca da esquina', grams: 80, kcal: 210, food_id: null });
  await expect(addManual({ name: ' ', grams: 80, kcal: 1, protein_g: 0, carbs_g: 0, fat_g: 0 }, 'cafe', '2026-12-16')).rejects.toThrow('nome');
});

it('changing the grams scales the copied values', async () => {
  const e = await addFood(chicken, 100, 'jantar', '2026-12-16');
  const u = await updateGrams(e, 150);
  expect(u).toMatchObject({ grams: 150, kcal: 238.5, protein_g: 48, fat_g: 3.8 });
});

it('totals the day and groups by meal, ignoring removed entries', async () => {
  await addFood(rice, 100, 'almoco', '2026-12-16');
  await addFood(chicken, 100, 'almoco', '2026-12-16');
  const gone = await addFood(bread, 50, 'cafe', '2026-12-16');
  await addFood(bread, 50, 'cafe', '2026-12-15');
  await removeEntry(gone.id);
  const day = await listDay('2026-12-16');
  expect(foodTotals(day)).toEqual({ kcal: 287, protein_g: 34.5, carbs_g: 28.1, fat_g: 2.7 });
  const groups = byMeal(day);
  expect(groups.almoco).toHaveLength(2);
  expect(groups.cafe).toHaveLength(0);
});

it('finds foods ignoring accents, case and word order', async () => {
  expect((await searchFoods('pao')).map((f) => f.slug)[0]).toBe('pao-frances');
  expect((await searchFoods('FRANGO peito grelhado')).map((f) => f.slug)[0]).toBe('frango-peito-grelhado');
  expect(await searchFoods('   ')).toEqual([]);
});

it('lists recent foods newest first, one per name, with values per 100 g', async () => {
  await addFood(rice, 200, 'almoco', '2026-12-14');
  await addFood(chicken, 120, 'almoco', '2026-12-15');
  await addFood(rice, 150, 'jantar', '2026-12-16');
  const recent = await recentFoods();
  expect(recent.map((r) => r.name)).toEqual(['Arroz branco, cozido', 'Peito de frango grelhado']);
  expect(recent[0]).toMatchObject({ lastGrams: 150, kcal: 128, food_id: rice.id });
});

it('builds the Monday-to-Sunday week of a day', () => {
  expect(weekDays('2026-12-16')).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  expect(weekDays('2026-12-20')[0]).toBe('2026-12-14');
});

it('saves goals the person typed and refuses values out of range', async () => {
  await setGoals({ kcal: 2200, protein: 140, carbs: 250, fat: 70 });
  expect(await getProfile()).toMatchObject({ kcal_goal: 2200, protein_goal_g: 140, carbs_goal_g: 250, fat_goal_g: 70 });
  await expect(setGoals({ kcal: 100, protein: null, carbs: null, fat: null })).rejects.toThrow('calorias');
});

it('suggests protein from weight and splits the rest of the calories', () => {
  expect(suggestGoals(2200, 70)).toEqual({ protein: 126, fat: 61, carbs: 287 });
  expect(suggestGoals(2000, null)).toEqual({ protein: 100, fat: 56, carbs: 274 });
});

describe('built-in food base', () => {
  it('finds TACO foods even before the server base arrives', async () => {
    await db.foods.clear();
    const hits = await searchFoods('banana');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].name).toMatch(/Banana/);
    expect((await searchFoods('feijao')).length).toBeGreaterThan(0);
  });
  it('prefers the synced row, keeping its server id', async () => {
    const hits = await searchFoods('arroz branco');
    expect(hits.filter((f) => f.slug === 'arroz-branco-cozido')).toEqual([rice]);
  });
  it('records a built-in food without a server reference', async () => {
    await db.foods.clear();
    const [banana] = await searchFoods('banana');
    const entry = await addFood(banana, 120, 'lanche', '2026-12-16');
    expect(entry.food_id).toBeNull();
    expect(entry.kcal).toBeGreaterThan(0);
  });
});

describe('comidas e bebidas do dia a dia', () => {
  it('finds beer, soda and pizza, with drinks in ml and their usual portions', async () => {
    await db.foods.clear();
    const [beer] = await searchFoods('cerveja pilsen');
    expect(beer.name).toBe('Cerveja pilsen');
    expect(foodInfo(beer.slug)).toMatchObject({ unit: 'ml', tags: ['alcool'] });
    expect(foodInfo(beer.slug).portions).toContainEqual({ label: 'Lata', amount: 350 });
    expect(foodInfo('refrigerante-cola')).toMatchObject({ unit: 'ml', tags: ['acucar'] });
    expect((await searchFoods('pizza')).length).toBeGreaterThanOrEqual(3);
    expect(foodInfo('arroz-branco-cozido').unit).toBe('g');
  });

  it('records a drink in ml and keeps the unit when the portion changes', async () => {
    await db.foods.clear();
    const [soda] = await searchFoods('refrigerante de cola');
    const e = await addFood({ ...soda, unit: 'ml' }, 350, 'almoco', '2026-12-16');
    expect(e).toMatchObject({ grams: 350, unit: 'ml', kcal: 119 });
    expect((await updateGrams(e, 600)).unit).toBe('ml');
    const [recent] = await recentFoods();
    expect(recent).toMatchObject({ name: 'Refrigerante de cola', unit: 'ml', lastGrams: 600 });
  });

  it('leaves the unit out for foods in grams, so the server row stays the same', async () => {
    const e = await addFood(rice, 100, 'almoco', '2026-12-16');
    expect('unit' in e).toBe(false);
  });

  it('creates a manual drink in ml', async () => {
    const e = await addManual({ name: 'Suco da casa', grams: 300, kcal: 120, protein_g: 0, carbs_g: 30, fat_g: 0, unit: 'ml' }, 'lanche', '2026-12-16');
    expect(e.unit).toBe('ml');
  });

  it('every built-in food has sane values, a unique name and portions within 1 to 5000', () => {
    const names = new Set<string>();
    for (const [slug, name, kcal, p, c, f, unit, , portions] of EVERYDAY_FOODS) {
      expect(names.has(name), name).toBe(false);
      names.add(name);
      expect(kcal, slug).toBeGreaterThanOrEqual(0);
      expect(kcal, slug).toBeLessThanOrEqual(1000);
      const fromMacros = 4 * p + 4 * c + 9 * f;
      // Nas alcoólicas o álcool soma calorias que não estão nos macros; nas outras, os macros explicam as calorias.
      if (foodInfo(slug).tags.includes('alcool')) expect(kcal, slug).toBeGreaterThanOrEqual(fromMacros - 5);
      else expect(Math.abs(kcal - fromMacros), slug).toBeLessThanOrEqual(Math.max(15, kcal * 0.15));
      expect(['g', 'ml']).toContain(unit);
      for (const part of portions.split('|')) {
        const n = Number(part.split(':')[1]);
        expect(n, `${slug} ${part}`).toBeGreaterThan(0);
        expect(n, `${slug} ${part}`).toBeLessThanOrEqual(5000);
      }
    }
    expect(EVERYDAY_FOODS.length).toBeGreaterThanOrEqual(90);
  });

  it('knows the marks of a recorded entry by its name', () => {
    expect(entryTags('Cerveja pilsen')).toEqual(['alcool']);
    expect(entryTags('Caipirinha')).toEqual(['alcool', 'acucar']);
    expect(entryTags('Arroz branco, cozido')).toEqual([]);
    expect(entryTags('Algo que a pessoa criou')).toEqual([]);
  });

  it('marks foods from the extended base by name, so the day alerts still see them', () => {
    expect(entryTags('Vinho')).toContain('alcool');
    expect(entryTags('Rum')).toContain('alcool');
    expect(entryTags('Cerveja, pilsen 2')).toContain('alcool');
    expect(entryTags('Levedo de cerveja')).not.toContain('alcool');
    expect(entryTags('Refrigerante de guaraná comum')).toContain('acucar');
    expect(entryTags('Refrigerante, tipo cola, diet')).not.toContain('acucar');
    expect(entryTags('Bolo, pronto, coco')).toContain('doce');
    expect(entryTags('Amendoim achocolatado')).toContain('doce');
    expect(entryTags('Caqui, chocolate, cru')).toEqual([]);
    expect(entryTags('Pastel, de queijo, frito')).toContain('frito');
    expect(entryTags('Pastel, massa, crua')).toEqual([]);
    expect(entryTags('Batata, frita, tipo chips, industrializada')).toContain('frito');
    expect(entryTags('Manteiga, batida, com sal')).toEqual([]);
    expect(entryTags('Batida de coco')).toContain('alcool');
    expect(entryTags('Groselha, crua')).toEqual([]);
    expect(entryTags('Gaseificado, baixa caloria, refrigerante de cola, com aspartame')).not.toContain('acucar');
    expect(entryTags('Dourada de água doce, fresca')).toEqual([]);
    expect(entryTags('Milho, doce, amarelo, enlatado')).toEqual([]);
    expect(entryTags('Bolo de carne vegetariano')).toEqual([]);
    expect(entryTags('Batata frita na air fryer sem óleo')).not.toContain('frito');
  });
});

describe('alimentos básicos', () => {
  it('finds the everyday basics people look for', async () => {
    const basics = [
      'limão', 'ameixa', 'pêssego', 'caqui', 'banana-da-terra', 'uva-passa', 'tâmara', 'mirtilo',
      'espinafre', 'berinjela', 'quiabo', 'milho verde', 'mandioquinha', 'inhame', 'champignon', 'palmito', 'alho', 'agrião',
      'quinoa', 'arroz parboilizado', 'macarrão integral', 'chia', 'farelo de aveia', 'pão de hambúrguer', 'pão sírio', 'rap10',
      'iogurte grego', 'cottage', 'kefir', 'leite em pó desnatado',
      'alcatra', 'fraldinha', 'cupim', 'carne seca', 'fígado', 'sardinha', 'atum em água', 'frango desfiado', 'peito de peru',
      'purê de batata', 'arroz com feijão', 'baião de dois', 'mandioca frita', 'sanduíche natural', 'sopa de feijão',
      'açúcar mascavo', 'adoçante', 'geleia', 'shoyu', 'mostarda', 'creatina', 'albumina',
    ];
    const missing: string[] = [];
    for (const q of basics) if ((await searchFoods(q)).length === 0) missing.push(q);
    expect(missing).toEqual([]);
  });

  it('never repeats a slug or a name of the TACO table', () => {
    const taco = new Set(TACO_FOODS.flatMap(([slug, name]) => [slug, name.toLowerCase()]));
    for (const [slug, name] of EVERYDAY_FOODS) {
      expect(taco.has(slug), slug).toBe(false);
      expect(taco.has(name.toLowerCase()), name).toBe(false);
    }
  });
});
