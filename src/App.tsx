import { HashRouter, useRoutes } from 'react-router-dom';
import { routes } from './routes';
import { FloatingNav, type NavItem } from './ui/FloatingNav';

const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: '●' },
  { to: '/treino', label: 'Treino', icon: '◆' },
  { to: '/perfil', label: 'Perfil', icon: '▲' },
];

function Shell() {
  const element = useRoutes(routes);
  return (
    <>
      {element}
      <FloatingNav items={navItems} />
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
