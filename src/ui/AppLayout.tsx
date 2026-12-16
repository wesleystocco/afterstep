import { Outlet } from 'react-router-dom';
import { FloatingNav, type NavItem } from './FloatingNav';

const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: '●' },
  { to: '/treino', label: 'Treino', icon: '◆' },
  { to: '/perfil', label: 'Perfil', icon: '▲' },
];

export function AppLayout() {
  return (
    <>
      <Outlet />
      <FloatingNav items={navItems} />
    </>
  );
}
