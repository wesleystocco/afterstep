import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getMeta, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, getProfile, saveProfile } from './profile';
import { ProfileScreen } from './ProfileScreen';

const card = vi.hoisted(() => ({ imageToDataUrl: vi.fn(), saveCard: vi.fn() }));
vi.mock('./card', async (orig) => ({ ...(await orig<typeof import('./card')>()), imageToDataUrl: card.imageToDataUrl, saveCard: card.saveCard }));

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

it('Perfil leads to the Privacidade screen instead of keeping its own switches', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Privacidade e permissões/ });
  expect(link.getAttribute('href')).toBe('/privacidade');
  expect(screen.getByRole('link', { name: /Fórmulas/ }).getAttribute('href')).toBe('/formulas');
  // Só a preferência de impacto é chave aqui; as permissões ficam em Privacidade.
  expect(screen.queryAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual(['Prefiro evitar impacto (saltos e corrida)', 'Som no fim do descanso']);
});

it('opens with the initials of the name and the person\'s workout numbers', async () => {
  const { saveRow } = await import('../db/repo');
  await saveProfile({ display_name: 'Ana Souza' });
  await saveRow('workout_sessions', { id: 's1', routine_id: null, routine_name: 'A', status: 'finished', started_at: '2026-12-10T10:00:00Z', ended_at: '2026-12-10T11:00:00Z', rating: null });
  await saveRow('workout_sessions', { id: 's2', routine_id: null, routine_name: 'B', status: 'active', started_at: '2026-12-11T10:00:00Z', ended_at: null, rating: null });
  await saveRow('set_logs', { id: 'l1', session_id: 's1', exercise_id: 'e1', set_index: 0, load_kg: 50, reps: 10, rir: null, done_at: '2026-12-10T10:10:00Z' });
  await saveRow('set_logs', { id: 'l2', session_id: 's1', exercise_id: 'e1', set_index: 1, load_kg: 50, reps: 10, rir: null, done_at: '2026-12-10T10:12:00Z' });
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(await screen.findByText('AS')).toBeTruthy();
  const stats = await screen.findByRole('list', { name: 'Seus números' });
  expect(stats.textContent).toContain('1treino');
  expect(stats.textContent).toContain('2séries');
  expect(stats.textContent).toContain('1.000 kg');
});

it('credits each photographer with a link to the photo', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(await screen.findByText('Créditos das fotos')).toBeTruthy();
  const link = screen.getByText('Edgar Chaparro').closest('a');
  expect(link?.getAttribute('href')).toBe('https://unsplash.com/photos/sHfo3WOgGTU');
  expect(screen.getByText('Meagan Stone')).toBeTruthy();
});

it('changes the goal and the preferences any time, and offers to redo the plan', async () => {
  await saveProfile({ goal: 'hipertrofia' });
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const goals = await screen.findByRole('radiogroup', { name: 'Objetivo' });
  expect(screen.queryByRole('link', { name: /Refazer o plano/ })).toBeNull();
  fireEvent.click(within(goals).getByRole('radio', { name: 'Reduzir gordura' }));
  await vi.waitFor(async () => expect((await getProfile())?.goal).toBe('emagrecimento'));
  expect((await screen.findByRole('link', { name: /Refazer o plano/ })).getAttribute('href')).toBe('/treino/montar');

  fireEvent.click(within(screen.getByRole('group', { name: 'Atividades de que você gosta' })).getByRole('button', { name: 'Natação' }));
  await vi.waitFor(async () => expect((await getProfile())?.preferences?.likes).toEqual(['natacao']));
  fireEvent.click(screen.getByRole('switch', { name: /Prefiro evitar impacto/ }));
  await vi.waitFor(async () => expect((await getProfile())?.preferences).toMatchObject({ likes: ['natacao'], avoid_impact: true }));
});

it('turns the rest-end sound on for this device only', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const sw = await screen.findByRole('switch', { name: 'Som no fim do descanso' });
  expect(sw.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(sw);
  await vi.waitFor(async () => expect(await getMeta('rest_sound')).toBe(true));
  await vi.waitFor(() => expect(screen.getByRole('switch', { name: 'Som no fim do descanso' }).getAttribute('aria-checked')).toBe('true'));
});

describe('foto e perfil do professor', () => {
  beforeEach(() => {
    card.imageToDataUrl.mockReset().mockResolvedValue('data:image/webp;base64,FOTO');
    card.saveCard.mockReset().mockImplementation(async (p) => {
      const next = { avatar: null, bio: null, cref: null, ...p, ...(p.avatar === '' ? { avatar: null } : {}) };
      await setMeta('card', next);
      return { ok: true, data: next };
    });
  });

  it('shrinks the chosen photo on the device, sends it and shows it in place of the initials', async () => {
    render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
    const input = await screen.findByLabelText('Escolher foto de perfil');
    fireEvent.change(input, { target: { files: [new File(['x'], 'eu.jpg', { type: 'image/jpeg' })] } });
    expect(await screen.findByRole('img', { name: 'Sua foto' })).toBeTruthy();
    expect(card.saveCard).toHaveBeenCalledWith({ avatar: 'data:image/webp;base64,FOTO' });
    fireEvent.click(screen.getByRole('button', { name: 'Remover foto' }));
    await screen.findByText('Foto removida');
    expect(card.saveCard).toHaveBeenLastCalledWith({ avatar: '' });
  });

  it('a professor edits the introduction and CREF; a student does not see those fields', async () => {
    const { unmount } = render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
    await screen.findByText('Créditos das fotos');
    expect(screen.queryByLabelText('Apresentação para os alunos')).toBeNull();
    unmount();
    await setMeta('gym', { id: 'g1', name: 'Fit', brand_color: '#b7f34d', logo_url: null, role: 'coach', share_training: false, join_code: 'X', plan: null, seat_limit: null, palette: 'lima' });
    render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
    const bio = await screen.findByLabelText('Apresentação para os alunos');
    fireEvent.change(bio, { target: { value: 'Hipertrofia e mobilidade' } });
    fireEvent.change(screen.getByLabelText('CREF (opcional)'), { target: { value: '012345-G/SP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar perfil de professor' }));
    await screen.findByText('Perfil de professor salvo');
    expect(card.saveCard).toHaveBeenCalledWith({ bio: 'Hipertrofia e mobilidade', cref: '012345-G/SP' });
  });
});

it('Perfil leads to "Como o app funciona"', async () => {
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  const link = await screen.findByRole('link', { name: /Como o app funciona/ });
  expect(link.getAttribute('href')).toBe('/ajuda');
});

describe('Sobre você no Perfil', () => {
  it('shows sex, age, fitness and focus, and hides habits without Dados de saúde', async () => {
    const { saveProfile } = await import('./profile');
    await saveProfile({ sex: 'feminino', birth_year: new Date().getFullYear() - 30, fitness: 'baixo', preferences: { focus: 'inferiores' }, habits: { smoker: true } });
    render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
    const card = (await screen.findByRole('heading', { name: 'Sobre você' })).closest('.about-card') as HTMLElement;
    expect(card.textContent).toContain('Mulher');
    expect(card.textContent).toContain('30 anos');
    expect(card.textContent).toContain('Começando');
    expect(card.textContent).toContain('Inferiores');
    expect(card.textContent).not.toContain('Fuma');
    expect(screen.getByRole('link', { name: 'Editar sobre você' })).toBeTruthy();
  });
});
