import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AmbientLight } from './AmbientLight';
import { FloatingNav, type NavItem } from './FloatingNav';
import { OfflineBanner } from './OfflineBanner';
import { QuickAddSheet } from './QuickAddSheet';
import './desktop.css';
import { getProfile, bodyEnabled, nutritionEnabled } from '../profile/profile';

const FOCUS_ROUTES = ['/checkin', '/corpo/medir', '/privacidade', '/nutricao/adicionar'];

export function AppLayout() {
  const [adding, setAdding] = useState(false);
  const profile = useLiveQuery(() => getProfile(), []);
  const navItems: NavItem[] = [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/treino', label: 'Treino', icon: 'dumbbell' },
    // No celular a Nutrição ocupa o lugar da Água (a Água abre pela Nutrição, pela HOME e pelo +); no computador as duas aparecem.
    ...(nutritionEnabled(profile)
      ? [{ to: '/nutricao', label: 'Nutrição', icon: 'food' as const }, { to: '/agua', label: 'Água', icon: 'droplet' as const, desktopOnly: true }]
      : []),
    ...(bodyEnabled(profile) ? [{ to: '/corpo', label: 'Corpo', icon: 'ruler' as const }] : []),
    { to: '/evolucao', label: 'Evolução', icon: 'chart' },
    { to: '/perfil', label: 'Perfil', icon: 'user', desktopOnly: true },
  ];
  // telas de foco (check-in) escondem a barra no celular; no computador a lateral continua
  const { pathname } = useLocation();
  const focus = FOCUS_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  return (
    <div className={`app-shell${focus ? ' app-shell--focus' : ''}`}>
      <AmbientLight />
      <FloatingNav items={navItems} onAdd={() => setAdding(true)} />
      <div className="app-shell__main">
        <OfflineBanner />
        <Outlet />
      </div>
      <QuickAddSheet open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
