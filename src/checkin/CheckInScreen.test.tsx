import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { setOptional } from '../profile/profile';
import { CheckInScreen } from './CheckInScreen';
import { isSkipped, saveCheckIn } from './checkin';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await setOptional('health', true);
});

const renderScreen = () =>
  render(
    <MemoryRouter initialEntries={['/checkin']}>
      <Routes>
        <Route path="/checkin" element={<CheckInScreen />} />
        <Route path="/" element={<p>HOME</p>} />
      </Routes>
    </MemoryRouter>,
  );

const group = (name: string) => screen.getByRole('radiogroup', { name });

describe('Check-in screen', () => {
  it('shows the four questions with the options of the design', async () => {
    renderScreen();
    expect(await screen.findByRole('heading', { name: 'Como você está hoje?' })).toBeTruthy();
    const labels = (name: string) => within(group(name)).getAllByRole('radio').map((r) => r.textContent);
    expect(labels('Sono')).toEqual(['Ruim', 'Regular', 'Bom', 'Ótimo']);
    expect(labels('Energia')).toEqual(['Baixa', 'Média', 'Alta']);
    expect(labels('Dor muscular')).toEqual(['Nenhuma', 'Leve', 'Forte']);
    expect(labels('Humor')).toEqual(['Baixo', 'Ok', 'Bom']);
    expect(screen.getByText(/Nada aqui é avaliação de saúde/)).toBeTruthy();
  });

  it('saves the chosen answers, leaving skipped questions empty, and goes home', async () => {
    renderScreen();
    fireEvent.click(await within(await screen.findByRole('radiogroup', { name: 'Sono' })).findByRole('radio', { name: 'Ruim' }));
    fireEvent.click(within(group('Dor muscular')).getByRole('radio', { name: 'Nenhuma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir check-in' }));
    expect(await screen.findByText('HOME')).toBeTruthy();
    const [row] = await db.check_ins.toArray();
    expect(row).toMatchObject({ sleep: 1, energy: null, soreness: 0, mood: null });
  });

  it('tapping the marked option again clears it', async () => {
    renderScreen();
    const ruim = await within(await screen.findByRole('radiogroup', { name: 'Sono' })).findByRole('radio', { name: 'Ruim' });
    fireEvent.click(ruim);
    expect(ruim.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(ruim);
    expect(ruim.getAttribute('aria-checked')).toBe('false');
  });

  it('"Pular hoje" goes home without saving any answer', async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Pular hoje' }));
    expect(await screen.findByText('HOME')).toBeTruthy();
    expect(await db.check_ins.count()).toBe(0);
    expect(await isSkipped()).toBe(true);
  });

  it('opens with today\'s answers when it was already done, to update them', async () => {
    await saveCheckIn({ sleep: 4, energy: 3, soreness: null, mood: 2 });
    renderScreen();
    const otimo = await within(await screen.findByRole('radiogroup', { name: 'Sono' })).findByRole('radio', { name: 'Ótimo' });
    expect(otimo.getAttribute('aria-checked')).toBe('true');
    expect(await screen.findByRole('button', { name: 'Atualizar check-in' })).toBeTruthy();
  });

  it('asks for the Dados de saúde permission first, and shows the questions once it is on', async () => {
    await setOptional('health', false);
    render(<MemoryRouter initialEntries={['/checkin']}><Routes><Route path="/checkin" element={<CheckInScreen />} /></Routes></MemoryRouter>);
    expect(await screen.findByText('Ative Dados de saúde')).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Sono' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ativar' }));
    expect(await screen.findByRole('radiogroup', { name: 'Sono' })).toBeTruthy();
  });
});
