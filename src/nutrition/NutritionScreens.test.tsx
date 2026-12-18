import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import type { Food } from '../db/types';
import { defaultConsent, getProfile, saveProfile, setOptional } from '../profile/profile';
import { localDay } from '../water/water';
import { addFood } from './nutrition';
import { FoodSearch } from './FoodSearch';
import { NutritionScreen } from './NutritionScreen';

const Where = () => <p data-testid="where">{useLocation().pathname + useLocation().search}</p>;
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/nutricao" element={<NutritionScreen />} />
        <Route path="/nutricao/adicionar/:meal" element={<FoodSearch />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

const rice: Food = {
  id: 'f-rice', slug: 'arroz-branco-cozido', name: 'Arroz branco, cozido', kcal: 128, protein_g: 2.5, carbs_g: 28.1, fat_g: 0.2,
  source: 'TACO 4ª ed.: Arroz, tipo 1, cozido', updated_at: '2026-12-16T00:00:00.000Z', deleted_at: null, server_seq: 1,
};
const today = localDay();

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
  await db.foods.put(rice);
});

describe('Nutrição: barras sem metas', () => {
  it('shows each macro as its share of the calories eaten', async () => {
    await setOptional('nutrition', true);
    await addFood(rice, 100, 'almoco', today);
    const { container } = renderAt('/nutricao');
    await screen.findByText('2,5 g · 8%');
    const fills = [...container.querySelectorAll<HTMLElement>('.macro__fill')].map((el) => el.style.transform);
    expect(fills[0]).toBe('scaleX(0.078)');
    expect(fills[1]).toBe('scaleX(0.878)');
  });
});

describe('Nutrição', () => {
  it('asks for the Nutrição permission first and records nothing', async () => {
    renderAt('/nutricao');
    expect(await screen.findByText('Ative Nutrição')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Adicionar em/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ativar' }));
    expect(await screen.findByRole('button', { name: 'Adicionar em Almoço' })).toBeTruthy();
    expect(await db.meal_entries.count()).toBe(0);
  });

  it('shows consumed of the goal, what is left and the four meals with totals', async () => {
    await setOptional('nutrition', true);
    await saveProfile({ kcal_goal: 2000, protein_goal_g: 120, carbs_goal_g: 250, fat_goal_g: 60 });
    await addFood(rice, 150, 'almoco', today);
    renderAt('/nutricao');
    const left = await screen.findByText('1.808');
    expect(left.closest('strong')!.textContent).toBe('1.808 kcal restantes');
    expect(screen.getByRole('progressbar', { name: 'Calorias de hoje' }).getAttribute('aria-valuenow')).toBe('10');
    const lunch = screen.getByRole('region', { name: 'Almoço' });
    expect(within(lunch).getByText('Arroz branco, cozido')).toBeTruthy();
    expect(within(lunch).getByText('192 kcal')).toBeTruthy();
    expect(screen.getByText('3,8 de 120 g')).toBeTruthy();
    for (const meal of ['Café da manhã', 'Almoço', 'Lanche', 'Jantar']) expect(screen.getByRole('region', { name: meal })).toBeTruthy();
  });

  it('without goals asks the person to type them, and Sugerir only estimates', async () => {
    await setOptional('nutrition', true);
    await setOptional('body', true); // o peso só é usado com a permissão Medidas corporais ligada
    await db.body_measurements.put({
      id: 'm1', user_id: 'u1', measured_on: today, weight_kg: 70, source: 'Manual', body_fat_pct: null, waist_cm: null, arm_cm: null, thigh_cm: null,
      updated_at: new Date().toISOString(), deleted_at: null, server_seq: null, dirty: 0,
    });
    renderAt('/nutricao');
    fireEvent.click(await screen.findByRole('button', { name: 'Definir metas' }));
    const dialog = await screen.findByRole('dialog', { name: 'Metas do dia' });
    expect(within(dialog).getByText(/estimativa, não é orientação nutricional/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText('Calorias (kcal)'), { target: { value: '2200' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sugerir' }));
    await waitFor(() => expect((within(dialog).getByLabelText('Proteína (g)') as HTMLInputElement).value).toBe('126'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar metas' }));
    await waitFor(async () => expect((await getProfile())?.kcal_goal).toBe(2200));
    expect((await getProfile())?.protein_goal_g).toBe(126);
  });

  it('opens the food search for the meal and day', async () => {
    await setOptional('nutrition', true);
    renderAt('/nutricao');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar em Jantar' }));
    expect(screen.getByTestId('where').textContent).toBe(`/nutricao/adicionar/jantar?dia=${today}`);
  });

  it('changes the portion of an entry and removes it', async () => {
    await setOptional('nutrition', true);
    await addFood(rice, 100, 'almoco', today);
    renderAt('/nutricao');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Arroz branco, cozido' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Porção (g)'), { target: { value: '200' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('256 kcal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Editar Arroz branco, cozido' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(screen.queryByText('Arroz branco, cozido')).toBeNull(), { timeout: 3000 });
  });
});

describe('Busca de alimento', () => {
  beforeEach(async () => { await setOptional('nutrition', true); });

  it('finds a food, adjusts the portion in grams and adds it to the meal', async () => {
    renderAt(`/nutricao/adicionar/almoco?dia=${today}`);
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar alimento' }), { target: { value: 'arroz' } });
    fireEvent.click(await screen.findByRole('button', { name: /Arroz branco, cozido/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Arroz branco, cozido' });
    fireEvent.change(within(dialog).getByLabelText('Porção (g)'), { target: { value: '150' } });
    expect(within(dialog).getByText('192 kcal')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar ao Almoço' }));
    await waitFor(async () => expect(await db.meal_entries.count()).toBe(1));
    const [e] = await db.meal_entries.toArray();
    expect(e).toMatchObject({ meal: 'almoco', day: today, grams: 150, kcal: 192, food_id: 'f-rice' });
    expect(screen.getByTestId('where').textContent).toBe('/nutricao');
  });

  it('shows recent foods in their own tab with the last portion', async () => {
    await addFood(rice, 180, 'cafe', '2026-12-10');
    renderAt(`/nutricao/adicionar/lanche?dia=${today}`);
    fireEvent.click(await screen.findByRole('tab', { name: 'Recentes' }));
    fireEvent.click(await screen.findByRole('button', { name: /Arroz branco, cozido/ }));
    const dialog = await screen.findByRole('dialog');
    expect((within(dialog).getByLabelText('Porção (g)') as HTMLInputElement).value).toBe('180');
  });

  it('creates a food manually with the values of the portion', async () => {
    renderAt(`/nutricao/adicionar/cafe?dia=${today}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Criar alimento manualmente' }));
    const dialog = await screen.findByRole('dialog', { name: 'Criar alimento' });
    fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Tapioca' } });
    fireEvent.change(within(dialog).getByLabelText('Porção (g)'), { target: { value: '80' } });
    fireEvent.change(within(dialog).getByLabelText('Calorias (kcal)'), { target: { value: '210' } });
    fireEvent.change(within(dialog).getByLabelText('Carboidratos (g)'), { target: { value: '52' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar ao Café da manhã' }));
    await waitFor(async () => expect(await db.meal_entries.count()).toBe(1));
    expect((await db.meal_entries.toArray())[0]).toMatchObject({ name: 'Tapioca', grams: 80, kcal: 210, carbs_g: 52, protein_g: 0, food_id: null });
  });

  it('credits the food tables and says which values are estimates', async () => {
    renderAt(`/nutricao/adicionar/almoco?dia=${today}`);
    const credit = await screen.findByText(/TACO 4ª edição \(NEPA\/UNICAMP, 2011\)/);
    expect(credit.textContent).toMatch(/POF 2008-2009 \(IBGE\)/);
    expect(credit.textContent).toMatch(/USDA FoodData Central/);
    expect(credit.textContent).toMatch(/Estimativa/);
  });
});

describe('Busca sem texto', () => {
  it('shows the most common foods before anything is typed, even with no synced base', async () => {
    await setOptional('nutrition', true);
    await db.foods.clear();
    renderAt(`/nutricao/adicionar/almoco?dia=${today}`);
    expect(await screen.findByText('Mais comuns')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Feijão carioca, cozido/ })).toBeTruthy();
    expect(screen.queryByText(/ainda não chegou/)).toBeNull();
  });
});

describe('bebidas em ml e Seu dia', () => {
  beforeEach(async () => { await setOptional('nutrition', true); });

  it('records a beer in ml using the can portion', async () => {
    renderAt(`/nutricao/adicionar/jantar?dia=${today}`);
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar alimento' }), { target: { value: 'cerveja pilsen' } });
    const row = await screen.findByRole('button', { name: /Cerveja pilsen/ });
    expect(row.textContent).toMatch(/100 ml/);
    fireEvent.click(row);
    const dialog = await screen.findByRole('dialog', { name: 'Cerveja pilsen' });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Lata/ }));
    expect((within(dialog).getByLabelText('Porção (ml)') as HTMLInputElement).value).toBe('350');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar ao Jantar' }));
    await waitFor(async () => expect(await db.meal_entries.count()).toBe(1));
    expect((await db.meal_entries.toArray())[0]).toMatchObject({ name: 'Cerveja pilsen', grams: 350, unit: 'ml', kcal: 147 });
  });

  it('lists drinks in ml and says when the day passed the goal', async () => {
    await saveProfile({ goal: 'emagrecimento', kcal_goal: 2000 });
    await addFood(rice, 1500, 'almoco', today);
    await addFood({ id: '', name: 'Refrigerante de cola', kcal: 34, protein_g: 0, carbs_g: 8.7, fat_g: 0, unit: 'ml' }, 600, 'almoco', today);
    renderAt('/nutricao');
    const lunch = await screen.findByRole('region', { name: 'Almoço' });
    expect(within(lunch).getByText('600 ml')).toBeTruthy();
    const day = await screen.findByRole('region', { name: 'Seu dia' });
    expect(within(day).getByText('Passou 124 kcal da meta')).toBeTruthy();
    expect(within(day).getByText('52 g de açúcar em bebidas')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Cardápio de exemplo/ }).getAttribute('href')).toBe('/nutricao/cardapio');
    expect(screen.getByRole('link', { name: /Fórmulas/ }).getAttribute('href')).toBe('/formulas');
  });
});

describe('Nutrição: repetir a refeição de ontem', () => {
  it('copies yesterday\'s lunch into today with one tap, keeping ml and values', async () => {
    await setOptional('nutrition', true);
    const { shiftDay } = await import('./nutrition');
    const yesterday = shiftDay(today, -1);
    await addFood(rice, 150, 'almoco', yesterday);
    await addFood({ id: '', name: 'Suco de laranja', kcal: 45, protein_g: 0.7, carbs_g: 10, fat_g: 0.1, unit: 'ml' }, 300, 'almoco', yesterday);
    renderAt('/nutricao');
    const lunch = await screen.findByRole('region', { name: 'Almoço' });
    const repeat = await within(lunch).findByRole('button', { name: /Repetir de ontem/ });
    expect(repeat.textContent).toContain('2 itens');
    // Café da manhã não tinha nada ontem: sem botão.
    expect(within(screen.getByRole('region', { name: 'Café da manhã' })).queryByRole('button', { name: /Repetir de ontem/ })).toBeNull();
    fireEvent.click(repeat);
    await waitFor(async () => {
      const rows = (await db.meal_entries.where('day').equals(today).toArray()).filter((r) => r.meal === 'almoco');
      expect(rows.map((r) => [r.name, r.grams, r.unit ?? 'g']).sort()).toEqual([['Arroz branco, cozido', 150, 'g'], ['Suco de laranja', 300, 'ml']]);
    });
    // Com algo registrado hoje, o botão some.
    await waitFor(() => expect(within(lunch).queryByRole('button', { name: /Repetir de ontem/ })).toBeNull());
  });
});
