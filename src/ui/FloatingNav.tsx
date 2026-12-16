import { m } from 'motion/react';
import { Fragment } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './icons';
import './FloatingNav.css';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** só na barra lateral do computador (no celular fica em outro lugar) */
  desktopOnly?: boolean;
}

/** No celular o botão + fica no meio da barra; no computador vira o primeiro botão da barra lateral. */
const ADD_AFTER = 2;

export function FloatingNav({ items, onAdd }: { items: NavItem[]; onAdd?: () => void }) {
  const addButton = (
    <button type="button" className="floating-nav__add" aria-label="Adicionar" onClick={onAdd}>
      <span className="floating-nav__add-ring" aria-hidden="true" />
      <Icon name="plus" size={24} weight="bold" />
      <span className="floating-nav__add-label">Adicionar</span>
    </button>
  );
  return (
    <nav className="floating-nav" aria-label="Principal">
      <span className="floating-nav__brand">AFTERSTEP</span>
      {items.map((item, i) => (
        <Fragment key={item.to}>
          {onAdd && i === Math.min(ADD_AFTER, items.length) && addButton}
          <NavLink to={item.to} end={item.to === '/'} className={`floating-nav__item${item.desktopOnly ? ' floating-nav__item--desktop' : ''}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <m.span layoutId="nav-pill" className="floating-nav__pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />
                )}
                <span className="floating-nav__icon" aria-hidden="true">
                  <Icon name={item.icon} weight={isActive ? 'duotone' : 'regular'} />
                </span>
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
