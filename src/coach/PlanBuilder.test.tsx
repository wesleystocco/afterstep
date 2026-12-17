import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { defaultConsent, getProfile, saveProfile, setOptional } from '../profile/profile';
import { PlanBuilder } from './PlanBuilder';
import { library } from './testLibrary';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const at = () => render(
  <MemoryRouter initialEntries={['/treino/montar']}>
    <Routes>
      <Route path="/treino/montar" element={<PlanBuilder animationMs={0} />} />
      <Route path="*" element={null} />
    </Routes>
    <Where />
  </MemoryRouter>,
);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent(), goal: 'hipertrofia' });
  await db.exercises.bulkPut(library);
});

describe('Montar meu treino', () => {
  it('asks, shows the week with the reasons and saves the plan and the answers', async () => {
    await setOptional('body', true);
    await saveRow('routines', { id: 'mine', name: 'Minha ficha', day_of_week: null, origin: 'manual', position: 0 });
    at();
    fireEvent.click(within(await screen.findByRole('radiogroup', { name: 'Dias por semana' })).getByRole('radio', { name: '4' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Onde você treina' })).getByRole('radio', { name: /Casa/ }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Seu físico' })).getByRole('radio', { name: /Definido/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Montar meu treino' }));

    expect(await screen.findByRole('heading', { name: 'Sua semana' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Fichas do plano' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    const why = screen.getByRole('region', { name: 'Por que assim' });
    expect(why.textContent).toContain('Em casa');
    expect(why.textContent).toContain('Físico definido');

    fireEvent.click(screen.getByRole('button', { name: 'Usar este plano' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino'));
    const live = (await db.routines.toArray()).filter((r) => r.deleted_at === null);
    expect(live.filter((r) => r.origin === 'regras')).toHaveLength(4);
    expect(live.some((r) => r.name === 'Minha ficha')).toBe(true);
    expect(await getProfile()).toMatchObject({ days_per_week: 4, session_minutes: 45, train_place: 'casa', body_type: 'definido' });
  });

  it('without Medidas it does not ask about the body', async () => {
    at();
    expect(await screen.findByRole('radiogroup', { name: 'Dias por semana' })).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Seu físico' })).toBeNull();
  });

  it('"Ajustar respostas" goes back to the questions keeping the choices', async () => {
    at();
    fireEvent.click(within(await screen.findByRole('radiogroup', { name: 'Tempo por treino' })).getByRole('radio', { name: '60 min' }));
    fireEvent.click(screen.getByRole('button', { name: 'Montar meu treino' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ajustar respostas' }));
    const time = await screen.findByRole('radiogroup', { name: 'Tempo por treino' });
    expect(within(time).getByRole('radio', { name: '60 min' }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('Montar meu treino: aeróbico', () => {
  it('adds the week of cardio from the goal and what the person likes', async () => {
    await saveProfile({ goal: 'emagrecimento', days_per_week: 3, preferences: { likes: ['corrida', 'bicicleta'], avoid_impact: true, secondary_goal: 'forca' } });
    at();
    const goals = await screen.findByRole('radiogroup', { name: 'Objetivo' });
    expect(within(goals).getByRole('radio', { name: /Reduzir gordura/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Montar meu treino' }));
    const cardio = await screen.findByRole('region', { name: 'Aeróbico da semana' });
    const rows = within(cardio).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(['TerBicicleta40 min', 'QuiBicicleta40 min', 'SábBicicleta40 min', 'DomBicicleta40 min']);
    const why = screen.getByRole('region', { name: 'Por que assim' });
    expect(why.textContent).toContain('Corrida fica de fora porque você prefere evitar impacto.');
    expect(screen.getByRole('group', { name: 'Quando parar' }).textContent).toContain('tontura');
    expect(why.textContent).toContain('Força como segundo objetivo');
  });
});
