import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { setBodyConsent } from '../profile/profile';
import { saveMeasurement } from './body';
import { BodyScreen } from './BodyScreen';
import { MeasureScreen } from './MeasureScreen';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/corpo" element={<BodyScreen />} />
        <Route path="/corpo/medir" element={<MeasureScreen />} />
        <Route path="/corpo/medir/:id" element={<MeasureScreen />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('Corpo screen', () => {
  it('asks for the permission first and records nothing (no weight field)', async () => {
    renderAt('/corpo');
    expect(await screen.findByText('Ative Medidas corporais')).toBeTruthy();
    expect(screen.queryByLabelText('Peso de hoje em kg')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ativar' }));
    expect(await screen.findByText('Nenhuma medida ainda')).toBeTruthy();
    expect(await db.body_measurements.count()).toBe(0);
  });

  it('shows the latest weight, the change and the history with edit and delete', async () => {
    await setBodyConsent(true);
    await saveMeasurement({ weightKg: 71.6, source: 'Manual', measuredOn: '2026-12-05' });
    await saveMeasurement({ weightKg: 72.4, source: 'BIA', bodyFatPct: 19.2, waistCm: 82, measuredOn: '2026-12-12' });
    renderAt('/corpo');
    expect(await screen.findByText('0,8 kg a mais que a medida anterior')).toBeTruthy();
    expect(screen.getByText('19,2%')).toBeTruthy();
    expect(screen.getByText('58,5 kg')).toBeTruthy();
    const history = screen.getByRole('list', { name: 'Histórico de medidas' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(within(history).getByRole('button', { name: 'Excluir medida de 5 dez' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(1));
  });

  it('charts the weight by period and says how much it went up or down', async () => {
    const { localDay } = await import('../water/water');
    const { shiftDay } = await import('../nutrition/nutrition');
    const today = localDay();
    await setBodyConsent(true);
    await saveMeasurement({ weightKg: 84, source: 'Manual', measuredOn: shiftDay(today, -120) });
    await saveMeasurement({ weightKg: 80.9, source: 'Manual', measuredOn: shiftDay(today, -20) });
    await saveMeasurement({ weightKg: 80, source: 'Manual', measuredOn: shiftDay(today, -5) });
    await saveMeasurement({ weightKg: 79.2, source: 'Manual', measuredOn: today });
    renderAt('/corpo');
    const periods = await screen.findByRole('radiogroup', { name: 'Período do gráfico' });
    expect(within(periods).getByRole('radio', { name: '30 dias' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('1,7 kg a menos em 30 dias')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Peso em 30 dias: 3 pesagens, de 79,2 a 80,9 kg/ })).toBeTruthy();
    fireEvent.click(within(periods).getByRole('radio', { name: 'Tudo' }));
    expect(screen.getByText('4,8 kg a menos desde a primeira medida')).toBeTruthy();
    fireEvent.click(within(periods).getByRole('radio', { name: '7 dias' }));
    expect(screen.getByText('0,8 kg a menos em 7 dias')).toBeTruthy();
  });

  it('turns the daily question on HOME on and off', async () => {
    const { askDailyWeight } = await import('./daily');
    await setBodyConsent(true);
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-12' });
    renderAt('/corpo');
    const box = await screen.findByRole('checkbox', { name: 'Perguntar meu peso todo dia' });
    expect((box as HTMLInputElement).checked).toBe(true);
    fireEvent.click(box);
    await waitFor(async () => expect(await askDailyWeight()).toBe(false));
  });

  it('gives every block of the desktop grid its own width, so none is squeezed into one column', async () => {
    await setBodyConsent(true);
    await saveMeasurement({ weightKg: 72.4, source: 'BIA', bodyFatPct: 19.2, waistCm: 82, measuredOn: '2026-12-12' });
    await saveProfile({ ...(await (await import('../profile/profile')).getProfile())!, body_type: 'definido', height_cm: 168 });
    const { container } = renderAt('/corpo');
    await screen.findByRole('region', { name: 'Seu físico' });
    const css = (await import('node:fs')).readFileSync((await import('node:path')).join(__dirname, 'body.css'), 'utf8');
    const desktop = css.slice(css.indexOf('@media (min-width: 960px)'));
    const blocks = [...container.querySelector('.body__grid')!.children].map((el) => [...el.classList].find((c) => c.startsWith('body__')) ?? el.tagName);
    for (const b of blocks) expect(desktop, b).toMatch(new RegExp('\\.' + b + ' \\{ grid-column'));
  });

  it('"Registrar medidas" opens the form', async () => {
    await setBodyConsent(true);
    renderAt('/corpo');
    fireEvent.click(await screen.findByRole('link', { name: /Registrar medidas/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/corpo/medir'));
  });
});

describe('Registrar medidas', () => {
  beforeEach(() => setBodyConsent(true));

  it('starts from the last weight, steps 0,1 kg and saves with the method', async () => {
    await saveMeasurement({ weightKg: 72.4, source: 'BIA', bodyFatPct: 20, measuredOn: '2026-12-01' });
    renderAt('/corpo/medir');
    const weight = await screen.findByRole('textbox', { name: 'Peso de hoje em kg' }) as HTMLInputElement;
    await waitFor(() => expect(weight.value).toBe('72,4'));
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar 0,1 kg' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar 0,1 kg' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir 0,1 kg' }));
    expect(weight.value).toBe('72,5');
    expect(within(screen.getByRole('radiogroup', { name: 'Método de medição' })).getByRole('radio', { name: 'BIA' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Manual' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Cintura em cm' }), { target: { value: '82' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar medidas' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/corpo'));
    const rows = await db.body_measurements.toArray();
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.weight_kg === 72.5)).toMatchObject({ source: 'Manual', waist_cm: 82, body_fat_pct: null });
  });

  it('asks for body fat only with BIA', async () => {
    renderAt('/corpo/medir');
    await screen.findByRole('radiogroup', { name: 'Método de medição' });
    expect(screen.queryByRole('textbox', { name: 'Gordura corporal em %' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'BIA' }));
    expect(screen.getByRole('textbox', { name: 'Gordura corporal em %' })).toBeTruthy();
  });

  it('shows the error of the wrong field and saves nothing', async () => {
    renderAt('/corpo/medir');
    const weight = await screen.findByRole('textbox', { name: 'Peso de hoje em kg' });
    fireEvent.change(weight, { target: { value: '72,4' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Braço direito em cm' }), { target: { value: '7a' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar medidas' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Braço direito: use um número de 0 a 300 cm.');
    expect(await db.body_measurements.count()).toBe(0);
  });

  it('edits an existing measurement', async () => {
    const saved = await saveMeasurement({ weightKg: 70, source: 'Manual', thighCm: 55, measuredOn: '2026-12-03' });
    renderAt(`/corpo/medir/${saved.id}`);
    const weight = await screen.findByRole('textbox', { name: 'Peso de hoje em kg' }) as HTMLInputElement;
    await waitFor(() => expect(weight.value).toBe('70'));
    expect((screen.getByRole('textbox', { name: 'Coxa direita em cm' }) as HTMLInputElement).value).toBe('55');
    fireEvent.change(weight, { target: { value: '69,8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar medidas' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/corpo'));
    const rows = await db.body_measurements.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weight_kg: 69.8, measured_on: '2026-12-03', thigh_cm: 55 });
  });
});

describe('Corpo rápido', () => {
  it('describes the body without measuring: height, weight and body type', async () => {
    await setBodyConsent(true);
    renderAt('/corpo');
    fireEvent.click(await screen.findByRole('button', { name: 'Descrever meu corpo' }));
    const sheet = await screen.findByRole('dialog', { name: 'Descrever meu corpo' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar altura' }));
    expect(within(within(sheet).getByRole('group', { name: 'Altura' })).getByText('1,71 m')).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar peso' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar peso' }));
    expect(within(within(sheet).getByRole('group', { name: 'Peso' })).getByText('71 kg')).toBeTruthy();
    fireEvent.click(within(within(sheet).getByRole('radiogroup', { name: 'Seu físico' })).getByRole('radio', { name: /Atlético/ }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }));

    const card = await screen.findByRole('region', { name: 'Seu físico' });
    expect(card.textContent).toContain('1,71 m');
    expect(card.textContent).toContain('Atlético');
    expect(within(card).getByRole('link', { name: /Montar meu treino/ }).getAttribute('href')).toBe('/treino/montar');
    const { getProfile } = await import('../profile/profile');
    expect(await getProfile()).toMatchObject({ height_cm: 171, body_type: 'atletico' });
    const rows = await db.body_measurements.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weight_kg: 71, source: 'Manual' });
  });
});
