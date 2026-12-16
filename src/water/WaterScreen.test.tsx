import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { db, resetLocalData, setMeta } from '../db/local';
import { getProfile, saveProfile, defaultConsent, setNutritionConsent } from '../profile/profile';
import { Water } from './WaterScreen';
import { addWater, setWaterGoalMl } from './water';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

const enable = () => setNutritionConsent(true);
const ring = () => screen.getByRole('progressbar');

describe('with the Nutrição permission off', () => {
  it('asks for the permission and records nothing', async () => {
    render(<Water />);
    expect(await screen.findByText('Ative água e nutrição')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+250 ml' })).toBeNull();
    expect(await db.water_logs.count()).toBe(0);
  });

  it('"Ativar" turns the permission on, keeping accepted_at, and shows the tracker', async () => {
    const before = (await getProfile())!.consent!.accepted_at;
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: 'Ativar' }));
    expect(await screen.findByRole('button', { name: '+250 ml' })).toBeTruthy();
    const p = (await getProfile())!;
    expect(p.consent!.optional.nutrition).toBe(true);
    expect(p.consent!.accepted_at).toBe(before);
    expect(p.dirty).toBe(1);
  });
});

describe('with the permission on', () => {
  beforeEach(enable);

  it('starts empty with the goal and an empty state', async () => {
    render(<Water />);
    expect(await screen.findByText('Nenhuma água hoje')).toBeTruthy();
    expect(within(ring()).getByText('0 L')).toBeTruthy();
    expect(screen.getByText(/de 2,5 L · 0%/)).toBeTruthy();
  });

  it('a shortcut adds water and shows the total and the entry', async () => {
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: '+250 ml' }));
    await waitFor(() => expect(within(ring()).getByText('0,25 L')).toBeTruthy());
    expect(screen.getByText('250 ml')).toBeTruthy();
    expect(screen.queryByText('Nenhuma água hoje')).toBeNull();
  });

  it('"Outra quantidade" refuses 0, empty and decimals, and keeps the sheet open', async () => {
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: 'Outra quantidade' }));
    const input = await screen.findByLabelText('Quantidade em ml');
    for (const bad of ['0', '', '250,5']) {
      fireEvent.change(input, { target: { value: bad } });
      fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
      expect((await screen.findByRole('alert')).textContent).toBe('Informe um número inteiro de ml, de 1 a 3000');
    }
    expect(await db.water_logs.count()).toBe(0);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('"Outra quantidade" accepts a valid amount and closes', async () => {
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: 'Outra quantidade' }));
    fireEvent.change(await screen.findByLabelText('Quantidade em ml'), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(within(ring()).getByText('0,3 L')).toBeTruthy());
  });

  it('the × removes an entry and the total goes back', async () => {
    await addWater(250);
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: /^Remover 250 ml das / }));
    await waitFor(() => expect(within(ring()).getByText('0 L')).toBeTruthy());
    expect(await screen.findByText('Nenhuma água hoje')).toBeTruthy();
  });

  it('changing the goal updates the text and refuses out-of-range values', async () => {
    render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: 'Alterar' }));
    const input = await screen.findByLabelText('Meta em ml');
    fireEvent.change(input, { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));
    expect((await screen.findByRole('alert')).textContent).toBe('A meta deve ficar entre 500 e 10000 ml');
    fireEvent.change(input, { target: { value: '3000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));
    expect(await screen.findByText(/de 3 L · 0%/)).toBeTruthy();
  });

  it('more than the goal does not break the ring and caps at 100', async () => {
    await setWaterGoalMl(500);
    await addWater(1000);
    render(<Water />);
    await waitFor(() => expect(ring().getAttribute('aria-valuenow')).toBe('100'));
    expect(screen.getByText(/200%/)).toBeTruthy();
  });
});

describe('feedback on add', () => {
  beforeEach(enable);
  it('splashes particles from the tapped shortcut (and does not crash after the await)', async () => {
    const mm = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...mm(q), matches: false })) as typeof window.matchMedia;
    const { container } = render(<Water />);
    fireEvent.click(await screen.findByRole('button', { name: '+250 ml' }));
    await waitFor(() => expect(container.querySelectorAll('.fx-particle').length).toBeGreaterThan(0));
    window.matchMedia = mm;
  });
});
