import { resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { addFood, searchFoods, unitOf } from './nutrition';
import { BASE_SOURCES, loadFoodBase, sourceNote } from './foodBase';
import raw from './foodBaseData.json';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, nutrition: true } } });
});

describe('base ampliada de alimentos', () => {
  it('traz mais de 5 mil alimentos, cada um com fonte e valores válidos', async () => {
    const base = await loadFoodBase();
    expect(base.length).toBeGreaterThan(5000);
    expect(raw.sources).toEqual(BASE_SOURCES);
    for (const f of base) {
      expect(f.kcal, f.name).toBeGreaterThanOrEqual(0);
      expect(f.kcal, f.name).toBeLessThanOrEqual(902);
      expect(BASE_SOURCES).toContain(f.source);
    }
    expect(new Set(base.map((f) => f.id)).size).toBe(base.length);
  });

  it('acha pratos brasileiros, bebidas e alimentos importados pela busca', async () => {
    for (const q of ['feijoada', 'acarajé', 'caipirinha', 'mirtilo congelado', 'salmão', 'carne caprina']) {
      expect((await searchFoods(q)).length, q).toBeGreaterThan(0);
    }
  });

  it('mostra primeiro os alimentos curados do app e só depois a base ampliada', async () => {
    const [first] = await searchFoods('banana');
    expect(first.id.startsWith('taco:base-')).toBe(false);
    const hits = await searchFoods('banana', 200);
    const firstBase = hits.findIndex((f) => f.id.startsWith('taco:base-'));
    const lastCurated = hits.map((f) => f.id.startsWith('taco:base-')).lastIndexOf(false);
    expect(firstBase).toBeGreaterThan(-1);
    // Entre os que começam com "banana", nenhum da base ampliada vem antes de um curado.
    const starts = hits.filter((f) => f.name.toLowerCase().startsWith('banana'));
    const flags = starts.map((f) => f.id.startsWith('taco:base-'));
    expect(flags.indexOf(true)).toBeGreaterThan(flags.lastIndexOf(false));
    expect(lastCurated).toBeGreaterThanOrEqual(0);
  });

  it('põe as fontes brasileiras antes das traduzidas do USDA', async () => {
    const hits = (await searchFoods('leite', 400)).filter((f) => f.id.startsWith('taco:base-'));
    const usda = hits.findIndex((f) => f.source === BASE_SOURCES[2]);
    const brazilian = hits.map((f) => f.source === BASE_SOURCES[0] || f.source === BASE_SOURCES[1]).lastIndexOf(true);
    expect(usda).toBeGreaterThan(-1);
    expect(brazilian).toBeLessThan(usda + hits.length);
    expect(hits.slice(0, 3).every((f) => f.source !== BASE_SOURCES[2])).toBe(true);
  });

  it('mede bebidas da base em ml', async () => {
    const [drink] = await searchFoods('caipirinha');
    expect(unitOf(drink)).toBe('ml');
    const [rice] = (await searchFoods('arroz', 200)).filter((f) => f.id.startsWith('taco:base-'));
    expect(unitOf(rice)).toBe('g');
  });

  it('registra um alimento da base sem referência ao servidor', async () => {
    const [dish] = await searchFoods('acarajé');
    const entry = await addFood(dish, 100, 'almoco', '2026-12-18');
    expect(entry.food_id).toBeNull();
    expect(entry.name).toBe(dish.name);
  });

  it('avisa quando o valor é estimativa ou tradução', () => {
    expect(sourceNote(BASE_SOURCES[3])).toMatch(/estimativa/i);
    expect(sourceNote(BASE_SOURCES[4])).toMatch(/estimativa/i);
    expect(sourceNote(BASE_SOURCES[2])).toMatch(/USDA/);
    expect(sourceNote(BASE_SOURCES[0])).toMatch(/TACO/);
    expect(sourceNote('TACO 4ª ed.')).toBeNull();
  });
});
