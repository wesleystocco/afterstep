import { Outlet } from 'react-router-dom';
import { FloatingNav, type NavItem } from './FloatingNav';

const svg = (d: string) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: svg('M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z') },
  { to: '/treino', label: 'Treino', icon: svg('M6 8v8M2 10v4M18 8v8M22 10v4M6 12h12') },
  { to: '/perfil', label: 'Perfil', icon: svg('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0') },
];

export function AppLayout() {
  return (
    <>
      <Outlet />
      <FloatingNav items={navItems} />
    </>
  );
}
