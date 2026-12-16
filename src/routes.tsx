import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from './auth/AuthProvider';
import { Login } from './auth/screens/Login';
import { Signup } from './auth/screens/Signup';
import { Consent } from './profile/Consent';
import { LegalPage } from './profile/LegalPage';
import { Onboarding } from './profile/Onboarding';
import { OnboardingGate } from './profile/OnboardingGate';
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
  { path: '/termos', element: <LegalPage kind="termos" /> },
  { path: '/privacidade-politica', element: <LegalPage kind="privacidade" /> },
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
          { path: '/consentimento', element: <Consent /> },
          { path: '/bem-vindo', element: <Onboarding /> },
          {
            element: <OnboardingGate />,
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
    ],
  },
];
