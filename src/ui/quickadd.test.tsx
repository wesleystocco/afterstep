import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { createRoutine } from '../train/routines';
import { FloatingNav } from './FloatingNav';
import { QuickAddSheet } from './QuickAddSheet';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const withRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}<Where /></MemoryRouter>);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('FloatingNav add button', () => {
  const items = [{ to: '/', label: 'Home', icon: 'home' as const }];
  it('has no add button without onAdd', () => {
    withRouter(<FloatingNav items={items} />);
    expect(screen.queryByRole('button', { name: 'Adicionar' })).toBeNull();
  });
  it('shows the add button and calls onAdd', () => {
    const onAdd = vi.fn();
    withRouter(<FloatingNav items={items} onAdd={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});

describe('QuickAddSheet', () => {
  const turnOnNutrition = () => saveProfile({
    consent: { ...defaultConsent(), optional: { body: false, nutrition: true, photos: false, learning: false } },
  });

  it('lists the two actions', async () => {
    withRouter(<QuickAddSheet open onClose={() => {}} />);
    expect(await screen.findByRole('button', { name: /Começar treino/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Registrar água/ })).toBeTruthy();
  });

  it('subtitle asks to pick a routine when none is planned for today', async () => {
    withRouter(<QuickAddSheet open onClose={() => {}} />);
    expect(await screen.findByText('Escolha uma ficha')).toBeTruthy();
  });

  it('subtitle names today\'s routine', async () => {
    await db.exercises.put({ id: 'x1', slug: 'x1', name: 'Supino', muscle_group: 'T', equipment: null, updated_at: '', deleted_at: null, server_seq: 1 });
    await createRoutine({ name: 'Upper A', dayOfWeek: new Date().getDay(), items: [{ exerciseId: 'x1', sets: 3, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    withRouter(<QuickAddSheet open onClose={() => {}} />);
    expect(await screen.findByText('Upper A')).toBeTruthy();
  });

  it('with the nutrition permission on, one tap adds 250 ml, closes and opens the water screen', async () => {
    await turnOnNutrition();
    const onClose = vi.fn();
    withRouter(<QuickAddSheet open onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: /Registrar água/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const rows = await db.water_logs.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].ml).toBe(250);
    expect(screen.getByTestId('where').textContent).toBe('/agua');
  });

  it('with the permission off it records nothing and just opens the water screen', async () => {
    const onClose = vi.fn();
    withRouter(<QuickAddSheet open onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: /Registrar água/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await db.water_logs.count()).toBe(0);
    expect(screen.getByTestId('where').textContent).toBe('/agua');
  });

  it('opens the check-in', async () => {
    const onClose = vi.fn();
    withRouter(<QuickAddSheet open onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: /Fazer check-in/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/checkin'));
    expect(onClose).toHaveBeenCalled();
  });

  it('opens the measurement form', async () => {
    const onClose = vi.fn();
    withRouter(<QuickAddSheet open onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: /Registrar medidas/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/corpo/medir'));
  });
});
