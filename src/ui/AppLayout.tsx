import { Outlet } from 'react-router-dom';
import { FloatingNav, type NavItem } from './FloatingNav';
import { Icon } from './icons';
import { OfflineBanner } from './OfflineBanner';

const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: <Icon name="home" /> },
  { to: '/treino', label: 'Treino', icon: <Icon name="dumbbell" /> },
  { to: '/perfil', label: 'Perfil', icon: <Icon name="user" /> },
];

export function AppLayout() {
  return (
    <>
      <OfflineBanner />
      <Outlet />
      <FloatingNav items={navItems} />
    </>
  );
}
