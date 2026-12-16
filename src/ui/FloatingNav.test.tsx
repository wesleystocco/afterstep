import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FloatingNav, type NavItem } from './FloatingNav';

const items: NavItem[] = [
  { to: '/', label: 'Home', icon: <span>H</span> },
  { to: '/treino', label: 'Treino', icon: <span>T</span> },
  { to: '/perfil', label: 'Perfil', icon: <span>P</span> },
];

describe('FloatingNav', () => {
  it('renders one link per item with its label', () => {
    render(<MemoryRouter><FloatingNav items={items} /></MemoryRouter>);
    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Treino' })).toHaveAttribute('href', '/treino');
  });

  it('marks only the current route as aria-current=page', () => {
    render(<MemoryRouter initialEntries={['/treino']}><FloatingNav items={items} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Treino' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });
});
