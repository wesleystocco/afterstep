import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile, setNutritionConsent } from '../profile/profile';
import { addWater, setWaterGoalMl } from '../water/water';
import { Home } from './Home';

vi.mock('../sync/SyncChip', () => ({ SyncChip: () => null }));
vi.mock('../lib/InstallHint', () => ({ InstallHint: () => null }));

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const renderHome = () => render(<MemoryRouter><Home /><Where /></MemoryRouter>);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('Água card on HOME', () => {
  it('is absent when the Nutrição permission is off and nothing is collected', async () => {
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByText('Água')).toBeNull();
    expect(await db.water_logs.count()).toBe(0);
  });

  it('shows "0 L de 2,5 L" when the permission is on', async () => {
    await setNutritionConsent(true);
    renderHome();
    expect(await screen.findByText('0 L de 2,5 L')).toBeTruthy();
    expect(screen.getByText('Água')).toBeTruthy();
  });

  it('reflects today\'s total and a custom goal', async () => {
    await setNutritionConsent(true);
    await setWaterGoalMl(3000);
    await addWater(1250);
    renderHome();
    expect(await screen.findByText('1,25 L de 3 L')).toBeTruthy();
  });

  it('+250 ml updates the card without leaving HOME', async () => {
    await setNutritionConsent(true);
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: '+250 ml' }));
    expect(await screen.findByText('0,25 L de 2,5 L')).toBeTruthy();
    expect(screen.getByTestId('where').textContent).toBe('/');
    expect(await db.water_logs.count()).toBe(1);
  });

  it('tapping the card (outside the button) opens the water screen', async () => {
    await setNutritionConsent(true);
    renderHome();
    fireEvent.click(await screen.findByRole('link', { name: /Água/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/agua'));
  });

  it('the ring never exceeds 100% when the goal is beaten', async () => {
    await setNutritionConsent(true);
    await setWaterGoalMl(500);
    await addWater(1000);
    renderHome();
    const bar = await screen.findByRole('progressbar', { name: 'Água de hoje' });
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(within(bar).getByText('200%')).toBeTruthy();
  });
});
