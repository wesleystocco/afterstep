import { m } from 'motion/react';
import { Fragment, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon } from './icons';
import './FloatingNav.css';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

/** O botão + fica depois do segundo item, deixando os outros equilibrados dos dois lados. */
const ADD_AFTER = 2;

export function FloatingNav({ items, onAdd }: { items: NavItem[]; onAdd?: () => void }) {
  const addButton = (
    <button type="button" className="floating-nav__add" aria-label="Adicionar" onClick={onAdd}>
      <Icon name="plus" size={26} />
    </button>
  );
  return (
    <nav className="floating-nav" aria-label="Principal">
      {items.map((item, i) => (
        <Fragment key={item.to}>
          {onAdd && i === Math.min(ADD_AFTER, items.length) && addButton}
          <NavLink to={item.to} end={item.to === '/'} className="floating-nav__item">
            {({ isActive }) => (
              <>
                {isActive && (
                  <m.span layoutId="nav-pill" className="floating-nav__pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />
                )}
                <span className="floating-nav__icon" aria-hidden="true">{item.icon}</span>
                <span className="floating-nav__label">{item.label}</span>
              </>
            )}
          </NavLink>
        </Fragment>
      ))}
      {onAdd && items.length <= ADD_AFTER && addButton}
    </nav>
  );
}
