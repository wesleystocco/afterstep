import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { BodyScreen } from './BodyScreen';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, body: true } } });
});

const renderScreen = () => render(<MemoryRouter><BodyScreen /></MemoryRouter>);

describe('BodyScreen', () => {
  it('saves and edits a measurement without creating a duplicate', async () => {
    renderScreen();
    const weight = await screen.findByLabelText('Peso em quilogramas');
    fireEvent.change(weight, { target: { value: '72,4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar medidas' }));
    expect(await screen.findByText('72,4 kg')).toBeTruthy();
    expect(await db.body_measurements.count()).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Editar medida' }));
    fireEvent.change(screen.getByLabelText('Peso em quilogramas'), { target: { value: '73,1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar medidas' }));
    expect(await screen.findByText('73,1 kg')).toBeTruthy();
    await waitFor(() => expect(db.body_measurements.count()).resolves.toBe(1));
  });

  it('does not expose measurement input when consent is off', async () => {
    await saveProfile({ consent: { ...defaultConsent(), optional: { ...defaultConsent().optional, body: false } } });
    renderScreen();
    expect(await screen.findByText('Ative Medidas corporais')).toBeTruthy();
    expect(screen.queryByLabelText('Peso em quilogramas')).toBeNull();
  });
});
