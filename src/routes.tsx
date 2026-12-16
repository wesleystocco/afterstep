import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from './auth/AuthProvider';
import { Login } from './auth/screens/Login';
import { Signup } from './auth/screens/Signup';
import { SyncProvider } from './sync/SyncProvider';
import { AppLayout } from './ui/AppLayout';
import { Screen } from './ui/Screen';

const placeholder = (title: string) => (
  <Screen title={title}>
    <p>Em construção.</p>
  </Screen>
);

export const routes: RouteObject[] = [
  { path: '/entrar', element: <Login /> },
  { path: '/cadastro', element: <Signup /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: (
          <SyncProvider>
            <Outlet />
          </SyncProvider>
        ),
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', element: placeholder('Home') },
              { path: '/treino', element: placeholder('Treino') },
              { path: '/perfil', element: placeholder('Perfil') },
            ],
          },
        ],
      },
    ],
  },
];
