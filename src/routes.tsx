import type { RouteObject } from 'react-router-dom';
import { Screen } from './ui/Screen';

const placeholder = (title: string) => (
  <Screen title={title}>
    <p>Em construção.</p>
  </Screen>
);

export const routes: RouteObject[] = [
  { path: '/', element: placeholder('Home') },
  { path: '/treino', element: placeholder('Treino') },
  { path: '/perfil', element: placeholder('Perfil') },
];
