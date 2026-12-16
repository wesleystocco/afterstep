import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import './FloatingNav.css';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

export function FloatingNav({ items }: { items: NavItem[] }) {
  return (
    <nav className="floating-nav" aria-label="Principal">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.to === '/'} className="floating-nav__item">
          <span className="floating-nav__icon" aria-hidden="true">{item.icon}</span>
          <span className="floating-nav__label">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
