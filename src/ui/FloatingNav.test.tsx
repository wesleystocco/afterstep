import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FloatingNav, type NavItem } from './FloatingNav';

const items: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/treino', label: 'Treino', icon: 'dumbbell' },
  { to: '/perfil', label: 'Perfil', icon: 'user' },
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

  it('lights the current icon with the duotone weight and keeps the others regular', () => {
    render(<MemoryRouter initialEntries={['/treino']}><FloatingNav items={items} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Treino' }).querySelector('svg [opacity]')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Home' }).querySelector('svg [opacity]')).toBeNull();
  });

  it('shows the brand only where there is room (the desktop rail)', () => {
    render(<MemoryRouter><FloatingNav items={items} /></MemoryRouter>);
    expect(screen.getByText('AFTERSTEP')).toHaveClass('floating-nav__brand');
  });

  it('marks desktop-only items so the phone bar can hide them', () => {
    render(<MemoryRouter><FloatingNav items={[...items, { to: '/x', label: 'Só PC', icon: 'gear', desktopOnly: true }]} /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Só PC' }).classList.contains('floating-nav__item--desktop')).toBe(true);
    expect(screen.getByRole('link', { name: 'Home' }).classList.contains('floating-nav__item--desktop')).toBe(false);
  });
});
