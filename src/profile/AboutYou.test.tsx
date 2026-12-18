import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { latestMeasurement } from '../body/body';
import { resetLocalData, setMeta } from '../db/local';
import { AboutYou } from './AboutYou';
import { defaultConsent, getProfile, isEnabled, saveProfile } from './profile';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

function show(from = '/') {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/sobre-voce', state: { from } }]}>
      <Routes><Route path="/sobre-voce" element={<AboutYou />} /><Route path="*" element={null} /></Routes>
      <Where />
    </MemoryRouter>,
  );
}

function answerRequired() {
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Você é' })).getByRole('radio', { name: /Mulher/ }));
  fireEvent.change(screen.getByLabelText('Ano de nascimento'), { target: { value: '1996' } });
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Há quanto tempo você treina?' })).getByRole('radio', { name: 'Menos de 6 meses' }));
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Subindo 3 andares de escada' })).getByRole('radio', { name: 'Canso um pouco' }));
  fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Dias por semana com 30 minutos de movimento' })).getByRole('radio', { name: '2 ou 3 dias' }));
}

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent(), goal: 'hipertrofia', display_name: 'Maria Laura' });
});

describe('AboutYou', () => {
  it('tells a person who already has an account that nothing of theirs is lost', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'Novidades no seu perfil' })).toBeTruthy();
    expect(await screen.findByText(/seus treinos e registros continuam/)).toBeTruthy();
  });

  it('only saves once sex, birth year and the three fitness answers are in', async () => {
    show();
    const save = await screen.findByRole('button', { name: 'Salvar' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    answerRequired();
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });

  it('starts the focus on lower body for a woman and saves the answers', async () => {
    show('/treino/montar');
    await screen.findByRole('button', { name: 'Salvar' });
    answerRequired();
    const focus = screen.getByRole('radiogroup', { name: 'Foco do treino' });
    expect(within(focus).getByRole('radio', { name: /Inferiores/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/treino/montar'));
    const p = await getProfile();
    expect(p).toMatchObject({ sex: 'feminino', birth_year: 1996, fitness: 'medio', preferences: { focus: 'inferiores' }, display_name: 'Maria Laura' });
  });

  it('keeps height and weight only when the person turns on Medidas', async () => {
    show();
    await screen.findByRole('button', { name: 'Salvar' });
    answerRequired();
    fireEvent.change(screen.getByLabelText('Altura (cm)'), { target: { value: '165' } });
    fireEvent.change(screen.getByLabelText('Peso (kg)'), { target: { value: '61,5' } });
    const keep = screen.getByRole('checkbox', { name: /Guardar altura e peso/ });
    fireEvent.click(keep);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'));
    const p = await getProfile();
    expect(isEnabled(p, 'body')).toBe(true);
    expect(p?.height_cm).toBe(165);
    expect((await latestMeasurement())?.weight_kg).toBe(61.5);
  });

  it('ignores height and weight without Medidas, and habits without Dados de saúde', async () => {
    show();
    await screen.findByRole('button', { name: 'Salvar' });
    answerRequired();
    fireEvent.change(screen.getByLabelText('Altura (cm)'), { target: { value: '165' } });
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Você fuma?' })).getByRole('radio', { name: 'Sim' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'));
    const p = await getProfile();
    expect(p?.height_cm ?? null).toBeNull();
    expect(p?.habits ?? null).toBeNull();
    expect(await latestMeasurement()).toBeUndefined();
  });

  it('saves habits with Dados de saúde on', async () => {
    show();
    await screen.findByRole('button', { name: 'Salvar' });
    answerRequired();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Você fuma?' })).getByRole('radio', { name: 'Não' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Bebe álcool 3 vezes ou mais por semana?' })).getByRole('radio', { name: 'Às vezes' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Guardar meus hábitos/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'));
    const p = await getProfile();
    expect(isEnabled(p, 'health')).toBe(true);
    expect(p?.habits).toEqual({ smoker: false, alcohol: 'as_vezes' });
  });

  it('fills in what the person already answered', async () => {
    await saveProfile({ sex: 'masculino', birth_year: 1990, fitness: 'alto', preferences: { focus: 'equilibrado' } });
    show();
    const sex = await screen.findByRole('radiogroup', { name: 'Você é' });
    expect(within(sex).getByRole('radio', { name: /Homem/ }).getAttribute('aria-checked')).toBe('true');
    expect((screen.getByLabelText('Ano de nascimento') as HTMLInputElement).value).toBe('1990');
    expect(within(screen.getByRole('radiogroup', { name: 'Foco do treino' })).getByRole('radio', { name: /Equilibrado/ }).getAttribute('aria-checked')).toBe('true');
    expect((screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
