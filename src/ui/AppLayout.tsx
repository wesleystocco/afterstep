import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AmbientLight } from './AmbientLight';
import { FloatingNav, type NavItem } from './FloatingNav';
import { OfflineBanner } from './OfflineBanner';
import { QuickAddSheet } from './QuickAddSheet';
import './desktop.css';

const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/treino', label: 'Treino', icon: 'dumbbell' },
  { to: '/agua', label: 'Água', icon: 'droplet' },
  { to: '/perfil', label: 'Perfil', icon: 'user' },
];

export function AppLayout() {
  const [adding, setAdding] = useState(false);
  return (
    <div className="app-shell">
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
