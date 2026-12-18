import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LegalPage } from './LegalPage';

it('privacy text says what a gym coach and owner can see, not only the admin', () => {
  render(<MemoryRouter><LegalPage kind="privacidade" /></MemoryRouter>);
  const text = document.body.textContent ?? '';
  expect(text).toContain('Compartilhar meus treinos com professores');
  expect(text).toMatch(/dono da academia vê .*contagens/);
  expect(text).toMatch(/nunca vê carga, medidas, nutrição nem check-in/);
  expect(screen.getByRole('link', { name: 'Voltar' })).toBeTruthy();
});
