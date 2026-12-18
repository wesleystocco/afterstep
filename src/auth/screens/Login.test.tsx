import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock('../auth', async (orig) => ({ ...(await orig<typeof import('../auth')>()), signIn: auth.signIn }));

import { Login } from './Login';

beforeEach(() => sessionStorage.clear());

it('after a wrong password, says who can help with a forgotten one', async () => {
  auth.signIn.mockResolvedValue({ ok: false, reason: 'invalid' });
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'a@b.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '12345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos');
  expect(screen.getByText('Esqueceu a senha? Fale com quem enviou seu convite: ainda não dá para trocar pelo app.')).toBeTruthy();
});

it('does not show the forgotten password hint for other errors', async () => {
  auth.signIn.mockResolvedValue({ ok: false, reason: 'offline' });
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'a@b.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: '12345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByRole('alert');
  expect(screen.queryByText(/Esqueceu a senha/)).toBeNull();
});
