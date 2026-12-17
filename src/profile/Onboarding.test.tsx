import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { Onboarding } from './Onboarding';
import { defaultConsent, getProfile, saveProfile } from './profile';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
  await db.exercises.put({ id: 'x1', slug: 'supino-reto', name: 'Supino reto', muscle_group: 'Peito', equipment: 'Barra', updated_at: '', deleted_at: null, server_seq: 1 });
  render(
    <MemoryRouter initialEntries={['/bem-vindo']}>
      <Routes><Route path="/bem-vindo" element={<Onboarding />} /><Route path="*" element={null} /></Routes>
      <Where />
    </MemoryRouter>,
  );
});

describe('Onboarding', () => {
  it('asks the goal, then what the person likes, and saves both', async () => {
    const goals = screen.getByRole('radiogroup', { name: 'Objetivo' });
    fireEvent.click(within(goals).getByRole('radio', { name: /Reduzir gordura/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    const heading = await screen.findByRole('heading', { name: 'Do que você gosta?' });
    // Leitor de tela e teclado começam no passo novo, não no botão que sumiu.
    expect(document.activeElement).toBe(heading);
    const second = screen.getByRole('radiogroup', { name: 'Segundo objetivo' });
    expect(within(second).queryByRole('radio', { name: 'Reduzir gordura' })).toBeNull();
    fireEvent.click(within(second).getByRole('radio', { name: 'Hipertrofia' }));
    const likes = screen.getByRole('group', { name: 'Atividades de que você gosta' });
    fireEvent.click(within(likes).getByRole('button', { name: 'Bicicleta' }));
    fireEvent.click(within(likes).getByRole('button', { name: 'Natação' }));
    fireEvent.click(screen.getByRole('switch', { name: /Prefiro evitar impacto/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino/montar'));
    expect(await getProfile()).toMatchObject({
      goal: 'emagrecimento',
      preferences: { secondary_goal: 'hipertrofia', likes: ['bicicleta', 'natacao'], avoid_impact: true },
    });
  });

  it('lets the person skip the preferences', async () => {
    fireEvent.click(screen.getByRole('radio', { name: /^Força/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pular' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino/montar'));
    expect((await getProfile())?.goal).toBe('forca');
  });
});
