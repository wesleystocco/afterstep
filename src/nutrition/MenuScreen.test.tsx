import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile, setOptional } from '../profile/profile';
import { localDay } from '../water/water';
import { MenuScreen } from './MenuScreen';
import { buildMenu } from './menu';

const api = vi.hoisted(() => ({ myMealPlans: vi.fn(), dismissMealPlan: vi.fn() }));
vi.mock('../gym/api', () => api);

const Where = () => <p data-testid="where">{useLocation().pathname + useLocation().search}</p>;
const renderMenu = () => render(
  <MemoryRouter initialEntries={['/nutricao/cardapio']}>
    <Routes><Route path="/nutricao/cardapio" element={<MenuScreen />} /><Route path="/nutricao" element={<p>Nutrição</p>} /></Routes>
    <Where />
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
  await setOptional('nutrition', true);
  api.myMealPlans.mockReset().mockResolvedValue({ ok: false, error: 'offline' });
  api.dismissMealPlan.mockReset().mockResolvedValue({ ok: true, data: undefined });
});

it('without a calorie goal, sends the person to set it first', async () => {
  renderMenu();
  fireEvent.click(await screen.findByRole('button', { name: 'Definir minha meta' }));
  expect(screen.getByTestId('where').textContent).toBe('/nutricao?metas=1');
});

it('builds a menu from the goal and budget, says it is an example, and records a meal for today', async () => {
  await saveProfile({ kcal_goal: 2000, protein_goal_g: 120 });
  renderMenu();
  expect(await screen.findByText(/não é prescrição/)).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: /Até R\$ 20/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Carne e frango' }));
  fireEvent.click(screen.getByRole('button', { name: /Montar cardápio/ }));
  for (const meal of ['Café da manhã', 'Almoço', 'Lanche', 'Jantar']) expect(await screen.findByRole('region', { name: meal })).toBeTruthy();
  expect(screen.getByText(/Custo estimado/)).toBeTruthy();
  const foods = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'].flatMap((m) => within(screen.getByRole('region', { name: m })).getAllByRole('listitem').map((li) => li.textContent ?? ''));
  expect(foods.filter((t) => /frango|patinho|carne|lombo/i.test(t))).toEqual([]);

  const lunch = screen.getByRole('region', { name: 'Almoço' });
  const items = within(lunch).getAllByRole('listitem').length;
  fireEvent.click(within(lunch).getByRole('button', { name: 'Registrar no almoço de hoje' }));
  await waitFor(async () => expect(await db.meal_entries.count()).toBe(items));
  expect((await db.meal_entries.toArray()).every((e) => e.meal === 'almoco' && e.day === localDay())).toBe(true);
  expect(await within(lunch).findByText('Registrado no almoço de hoje.')).toBeTruthy();
});

it('keeps the budget and food choices for next time', async () => {
  await saveProfile({ kcal_goal: 2000 });
  const first = renderMenu();
  fireEvent.click(await screen.findByRole('radio', { name: /Sem limite/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Peixe' }));
  first.unmount();
  renderMenu();
  expect((await screen.findByRole('radio', { name: /Sem limite/ })).getAttribute('aria-checked')).toBe('true');
  expect(screen.getByRole('button', { name: 'Peixe' }).getAttribute('aria-pressed')).toBe('true');
});

it('shows the menu the coach sent, with the note, and lets the student dismiss it; broken plans are ignored', async () => {
  const plan = buildMenu({ kcal: 2200, protein: 130, budget: 'medio', excludes: [], seed: 7 });
  api.myMealPlans.mockResolvedValue({ ok: true, data: [
    { id: 'p1', plan, note: 'Capriche no almoço', created_at: '2026-12-18T10:00:00Z', coach_name: 'Prof Beto' },
    { id: 'p2', plan: { meals: 'nada' }, note: null, created_at: '2026-12-18T09:00:00Z', coach_name: 'Outro' },
  ] });
  renderMenu();
  expect(await screen.findByRole('heading', { name: 'Cardápio de Prof Beto' })).toBeTruthy();
  expect(screen.getByText('“Capriche no almoço”')).toBeTruthy();
  expect(screen.queryByText('Cardápio de Outro')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Dispensar este cardápio' }));
  await waitFor(() => expect(api.dismissMealPlan).toHaveBeenCalledWith('p1'));
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Cardápio de Prof Beto' })).toBeNull());
});
