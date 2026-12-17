import { render, screen } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { routes } from './routes';

function AppRoutes() {
  return useRoutes(routes);
}

describe('routes', () => {
  it('opens a page that loads on demand', async () => {
    render(<MemoryRouter initialEntries={['/termos']}><AppRoutes /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Termos de uso' })).toBeTruthy();
  });
});
