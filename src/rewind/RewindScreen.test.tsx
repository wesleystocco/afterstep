import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Rewind } from './rewind';
import { RewindScreen } from './RewindScreen';

const pic = (format: string) => new File(['png'], `afterstep-rewind-dezembro-${format === 'post' ? 'quadrado' : format}.png`, { type: 'image/png' });
const img = vi.hoisted(() => ({ rewindImage: vi.fn() }));
vi.mock('./shareImage', async (orig) => ({ ...(await orig<typeof import('./shareImage')>()), rewindImage: img.rewindImage }));
beforeEach(() => { img.rewindImage.mockReset().mockImplementation(async (_d: unknown, _n: string, format: string) => pic(format)); });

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
    expect(screen.getByRole('button', { name: 'Baixar story' })).toBeTruthy();
  });

  it('ends on one screen that joins everything important of the month', async () => {
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    const recap = screen.getByRole('region', { name: 'Resumo de dezembro' });
    const nums = within(recap).getByRole('list', { name: 'Números do mês' });
    for (const v of ['12', '640', '2.480', '48.250']) expect(within(nums).getByText(v)).toBeTruthy();
    expect(within(recap).getByText('3 a mais que novembro')).toBeTruthy();
    const hl = within(recap).getByRole('list', { name: 'Destaques do mês' });
    expect(within(hl).getByText('Supino reto, 60 → 70 kg')).toBeTruthy();
    expect(within(hl).getByText('Membros superiores')).toBeTruthy();
    expect(within(hl).getByText('Quinta')).toBeTruthy();
    expect(within(recap).getByText('5')).toBeTruthy();
  });

  it('never shares text: only the picture, as a story or a square PNG', async () => {
    const url = vi.fn(() => 'blob:rewind');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: url });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} });
    const names: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Baixar story' }));
    await waitFor(() => expect(names).toEqual(['afterstep-rewind-dezembro-story.png']));
    expect(img.rewindImage).toHaveBeenLastCalledWith(expect.objectContaining({ workouts: 12 }), 'dezembro', 'story');
    fireEvent.click(screen.getByRole('button', { name: 'Baixar PNG' }));
    await waitFor(() => expect(names).toEqual(['afterstep-rewind-dezembro-story.png', 'afterstep-rewind-dezembro-quadrado.png']));
    expect(img.rewindImage).toHaveBeenLastCalledWith(expect.anything(), 'dezembro', 'post');
    click.mockRestore();
  });

  it('on a phone that shares files, sends the story picture with no text', async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    at();
    await screen.findByRole('heading', { name: 'Dezembro até agora' });
    for (let k = 0; k < 7; k++) next();
    fireEvent.click(await screen.findByRole('button', { name: 'Postar nos stories' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const arg = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(arg.files?.[0].name).toBe('afterstep-rewind-dezembro-story.png');
    expect(arg).not.toHaveProperty('text');
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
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
