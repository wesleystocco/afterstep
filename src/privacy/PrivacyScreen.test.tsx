import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { saveCheckIn } from '../checkin/checkin';
import { defaultConsent, getProfile, saveProfile, setOptional } from '../profile/profile';
import { PrivacyScreen } from './PrivacyScreen';

const rpc = vi.fn(async () => ({ error: null }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc: () => rpc(), auth: { signOut: vi.fn(async () => ({})) } } }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ email: 'eu@x.com' }) }));

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const renderScreen = () => render(<MemoryRouter initialEntries={['/privacidade']}><PrivacyScreen /><Where /></MemoryRouter>);

beforeEach(async () => {
  rpc.mockClear();
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('Privacidade', () => {
  it('lists the six purposes; photos cannot be turned on in this version', async () => {
    renderScreen();
    for (const name of ['Dados de saúde', 'Medidas corporais', 'Nutrição', 'Fotos de progresso', 'Aprendizado do app', 'Estatísticas de uso']) {
      expect(await screen.findByRole('switch', { name })).toBeTruthy();
    }
    expect((screen.getByRole('switch', { name: 'Fotos de progresso' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Body Scan por foto não está disponível nesta versão.')).toBeTruthy();
  });

  it('a switch changes only its own purpose, at once', async () => {
    renderScreen();
    const sw = await screen.findByRole('switch', { name: 'Nutrição' }) as HTMLButtonElement;
    await waitFor(() => expect(sw.disabled).toBe(false));
    fireEvent.click(sw);
    await waitFor(async () => expect((await getProfile())!.consent!.optional.nutrition).toBe(true));
    expect((await getProfile())!.consent!.optional.body).toBe(false);
    expect(screen.getByRole('switch', { name: 'Nutrição' }).getAttribute('aria-checked')).toBe('true');
  });

  it('deleting the health data is a separate step with confirmation, and keeps the switch', async () => {
    await setOptional('health', true);
    await saveCheckIn({ sleep: 2, energy: 2, soreness: 0, mood: 2 });
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar dados de Dados de saúde' }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Apagar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('1 registro apagado.');
    expect((await db.check_ins.toArray())[0].deleted_at).not.toBeNull();
    expect((await getProfile())!.consent!.optional.health).toBe(true);
  });

  it('"Apagar o que o app aprendeu" clears the accepted suggestions after confirming', async () => {
    await setMeta('accepted:sup', { load: 60, reps: 8 });
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Apagar o que o app aprendeu' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Apagar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('1 sugestão aceita apagada.');
    expect(await getMeta('accepted:sup')).toBeUndefined();
  });

  it('"Exportar meus dados" saves a JSON file on the device', async () => {
    const create = vi.fn(() => 'blob:x');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar meus dados' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    const blob = (create.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe('application/json');
    expect(JSON.parse(await blob.text()).app).toBe('AFTERSTEP');
    click.mockRestore();
  });

  it('"Excluir minha conta" asks for the typed e-mail before deleting', async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    const sheet = await screen.findByRole('dialog');
    const confirm = within(sheet).getByRole('button', { name: 'Excluir conta para sempre' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(sheet).getByLabelText('Digite seu e-mail para confirmar'), { target: { value: 'outro@x.com' } });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(sheet).getByLabelText('Digite seu e-mail para confirmar'), { target: { value: 'eu@x.com' } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/entrar'));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(await getMeta('user_id')).toBeUndefined();
  });
});
