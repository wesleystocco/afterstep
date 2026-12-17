import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Rewind } from './rewind';
import { RewindScreen } from './RewindScreen';

const picture = new File(['png'], 'afterstep-rewind-dezembro.png', { type: 'image/png' });
vi.mock('./shareImage', () => ({ rewindImage: async () => picture }));

const data: Rewind & { closed: boolean } = {
  year: 2026, month: 11, closed: false, workouts: 12, previousWorkouts: 9, minutes: 640, reps: 2480, volumeKg: 48250,
  favorite: { name: 'Supino reto', sets: 24 }, split: { upper: 60, lower: 30, core: 10 }, focus: 'upper',
  topMuscle: { name: 'Peito', sets: 22 }, bestDay: 4, records: 5, biggestJump: { name: 'Supino reto', from: 60, to: 70 },
};
const at = (d = data) => render(<MemoryRouter><RewindScreen load={async () => d} /></MemoryRouter>);
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));

describe('Rewind', () => {
  it('opens on the month and walks through the numbers, one per screen', async () => {
    at();
    expect(await screen.findByRole('heading', { name: 'Dezembro até agora' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: '12 treinos' })).toBeTruthy();
    expect(screen.getByText('3 a mais que novembro')).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: '2.480 repetições' })).toBeTruthy();
    expect(screen.getByText(/48 carros populares/)).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: 'Supino reto' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: '5 recordes' })).toBeTruthy();
    expect(screen.getByText('Maior salto: Supino reto, de 60 kg para 70 kg.')).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: 'Mês de membros superiores' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Superiores 60%, inferiores 30%, abdômen 10%' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: 'Seu dia é quinta' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: 'Seu dezembro' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compartilhar' })).toBeTruthy();
  });

  it('shares the month with its records as text', async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: expect.stringContaining('5 recordes de carga') }));
    Reflect.deleteProperty(navigator, 'share');
  });

  it('shares the picture of the month when the phone can share files', async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ files: [picture], text: expect.stringContaining('Meu dezembro') }));
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
  });

  it('saves the picture of the month as a file', async () => {
    const url = vi.fn(() => 'blob:rewind');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: url });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('afterstep-rewind-dezembro.png');
    });
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    fireEvent.click(screen.getByRole('button', { name: 'Baixar imagem' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(url).toHaveBeenCalledWith(picture);
    click.mockRestore();
  });

  it('goes back and shows where it is', async () => {
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByRole('heading', { name: 'Dezembro até agora' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Parte 1 de 8' })).toBeTruthy();
  });

  it('invites to train when the month has no workout yet', async () => {
    at({ ...data, workouts: 0, favorite: null, focus: null, topMuscle: null, bestDay: null, split: { upper: 0, lower: 0, core: 0 }, records: 0, biggestJump: null });
    expect(await screen.findByRole('heading', { name: 'Seu Rewind começa no primeiro treino' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir para Treino' }).getAttribute('href')).toBe('/treino');
  });
});

describe('Rewind do ano', () => {
  const year = { ...data, month: 0, period: 'year' as const, bestMonth: { month: 9, workouts: 18 }, previousWorkouts: 100, workouts: 140 };
  it('counts the whole year, names its strongest month and ends on the year summary', async () => {
    at(year);
    expect(await screen.findByRole('heading', { name: '2026 até agora' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: '140 treinos' })).toBeTruthy();
    expect(screen.getByText('40 a mais que 2025')).toBeTruthy();
    next(); next();
    expect(screen.getByText('Seu exercício do ano')).toBeTruthy();
    next(); next();
    expect(screen.getByRole('heading', { name: 'Ano de membros superiores' })).toBeTruthy();
    next();
    expect(screen.getByRole('heading', { name: 'Outubro' })).toBeTruthy();
    expect(screen.getByText('18 treinos no seu mês mais forte.')).toBeTruthy();
    next(); next();
    expect(screen.getByRole('heading', { name: 'Seu 2026' })).toBeTruthy();
  });
});
