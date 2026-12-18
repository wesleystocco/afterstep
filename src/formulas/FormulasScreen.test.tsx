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

  it('draws each number: IMC gauge, calorie bars, macro ring, water glasses and heart zones', async () => {
    await saveProfile({ sex: 'masculino', birth_year: year - 30, height_cm: 180 });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    show();
    expect(await screen.findByRole('img', { name: 'IMC 24,7: Peso adequado. Faixas: abaixo de 18,5, adequado até 24,9, sobrepeso até 29,9, obesidade a partir de 30.' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Em repouso 1\.780 kcal, com o movimento mais 979 kcal: 2\.759 kcal por dia/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Emagrecer 2\.259 kcal, manter 2\.759 kcal, ganhar massa 3\.059 kcal/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Proteína 144 g/ })).toBeTruthy();
    expect(screen.getByRole('img', { name: '2,8 L de água por dia, 12 copos de 250 ml' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Máxima 187 bpm\. Moderado 120 a 142 bpm, intenso 144 a 178 bpm/ })).toBeTruthy();
  });

  it('opens how each number is calculated only when asked', async () => {
    await saveProfile({ sex: 'masculino', birth_year: year - 30, height_cm: 180 });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    show();
    const imc = await screen.findByRole('region', { name: 'IMC' });
    const how = within(imc).getByRole('button', { name: 'Como calculamos' });
    expect(how.getAttribute('aria-expanded')).toBe('false');
    expect(within(imc).queryByText(/não separa músculo de gordura/)).toBeNull();
    fireEvent.click(how);
    expect(how.getAttribute('aria-expanded')).toBe('true');
    expect(within(imc).getByText(/não separa músculo de gordura/)).toBeTruthy();
  });

  it('draws the body fat scale, the load table and the line to the goal weight', async () => {
    await saveProfile({ sex: 'feminino', birth_year: year - 30, height_cm: 165 });
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    show();
    const fat = await screen.findByRole('region', { name: '% de gordura pela fita' });
    fireEvent.change(within(fat).getByLabelText('Cintura (cm)'), { target: { value: '72' } });
    fireEvent.change(within(fat).getByLabelText('Pescoço (cm)'), { target: { value: '32' } });
    fireEvent.change(within(fat).getByLabelText('Quadril (cm)'), { target: { value: '98' } });
    expect(within(fat).getByRole('img', { name: /27,4% de gordura, faixa Média/ })).toBeTruthy();

    const rm = screen.getByRole('region', { name: 'Carga máxima (1RM)' });
    fireEvent.change(within(rm).getByLabelText('Carga (kg)'), { target: { value: '100' } });
    fireEvent.change(within(rm).getByLabelText('Repetições'), { target: { value: '8' } });
    expect(within(rm).getByRole('img', { name: /100%: 127 kg, 1 repetição; 90%: 114,5 kg, 4 repetições/ })).toBeTruthy();

    const goal = screen.getByRole('region', { name: 'Tempo até o peso' });
    fireEvent.change(within(goal).getByLabelText('Peso que você quer (kg)'), { target: { value: '75' } });
    expect(within(goal).getByRole('img', { name: /De 80 kg hoje a 75 kg em 11 semanas/ })).toBeTruthy();
  });
});
