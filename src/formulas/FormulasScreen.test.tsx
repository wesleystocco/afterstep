import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { saveMeasurement } from '../body/body';
import { resetLocalData, setMeta } from '../db/local';
import { defaultConsent, getProfile, saveProfile, setOptional } from '../profile/profile';
import { FormulasScreen } from './FormulasScreen';

const show = () => render(<MemoryRouter><FormulasScreen /></MemoryRouter>);
const year = new Date().getFullYear();

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent(), goal: 'hipertrofia', days_per_week: 4 });
});

describe('FormulasScreen', () => {
  it('fills sex and age from the profile and asks for height and weight without Medidas', async () => {
    await saveProfile({ sex: 'feminino', birth_year: year - 30 });
    show();
    expect(await screen.findByRole('heading', { name: 'Fórmulas' })).toBeTruthy();
    expect(((await screen.findByLabelText('Idade')) as HTMLInputElement).value).toBe('30');
    expect((screen.getByLabelText('Altura (cm)') as HTMLInputElement).value).toBe('');
    expect(screen.getByText(/Preencha altura e peso/)).toBeTruthy();
  });

  it('with Medidas on, uses the stored height and weight and shows IMC and resting burn', async () => {
    await saveProfile({ sex: 'masculino', birth_year: year - 30, height_cm: 180 });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    show();
    const imc = await screen.findByRole('region', { name: 'IMC' });
    expect(within(imc).getByText('24,7')).toBeTruthy();
    expect(within(imc).getByText('Peso adequado')).toBeTruthy();
    const burn = screen.getByRole('region', { name: 'Gasto de energia' });
    expect(within(burn).getByText(/1\.780 kcal/)).toBeTruthy();
    expect(screen.getAllByText(/estimativa/i).length).toBeGreaterThan(0);
  });

  it('changing a number here does not change the profile', async () => {
    await saveProfile({ sex: 'masculino', birth_year: year - 30, height_cm: 180 });
    await setOptional('body', true);
    show();
    fireEvent.change(await screen.findByLabelText('Altura (cm)'), { target: { value: '170' } });
    expect((await getProfile())?.height_cm).toBe(180);
  });

  it('uses a calorie target as the daily goal only when asked', async () => {
    await saveProfile({ sex: 'masculino', birth_year: year - 30, height_cm: 180 });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    show();
    const targets = await screen.findByRole('region', { name: 'Calorias para o seu objetivo' });
    expect((await getProfile())?.kcal_goal ?? null).toBeNull();
    fireEvent.click(within(targets).getByRole('button', { name: /Usar .* para manter/ }));
    expect(await within(targets).findByRole('status')).toBeTruthy();
    const p = await getProfile();
    expect(p?.kcal_goal).toBe(Math.round(1780 * 1.55));
    expect(p?.protein_goal_g).toBe(Math.round(1.8 * 80));
  });

  it('body fat needs the hip measure for women', async () => {
    await saveProfile({ sex: 'feminino', birth_year: year - 30, height_cm: 165 });
    await setOptional('body', true);
    show();
    const fat = await screen.findByRole('region', { name: '% de gordura pela fita' });
    fireEvent.change(within(fat).getByLabelText('Cintura (cm)'), { target: { value: '72' } });
    fireEvent.change(within(fat).getByLabelText('Pescoço (cm)'), { target: { value: '32' } });
    expect(within(fat).getByText(/Falta o quadril/)).toBeTruthy();
    fireEvent.change(within(fat).getByLabelText('Quadril (cm)'), { target: { value: '98' } });
    expect(within(fat).getByText('27,4%')).toBeTruthy();
  });
});
