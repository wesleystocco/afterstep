import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './auth/AuthProvider';
import { Login } from './auth/screens/Login';
import { Signup } from './auth/screens/Signup';
import { Consent } from './profile/Consent';
import { LegalPage } from './profile/LegalPage';
import { Onboarding } from './profile/Onboarding';
import { OnboardingGate } from './profile/OnboardingGate';
import { SyncProvider } from './sync/SyncProvider';
import { AppLayout } from './ui/AppLayout';
import { Ficha } from './train/Ficha';
import { FichaEdit } from './train/FichaEdit';
import { PlanBuilder } from './coach/PlanBuilder';
import { Train } from './train/Train';
import { Home } from './home/Home';
import { AdminPanel } from './admin/AdminPanel';
import { ProfileScreen } from './profile/ProfileScreen';
import { Water } from './water/WaterScreen';
import { CheckInScreen } from './checkin/CheckInScreen';
import { Evolution } from './evolution/Evolution';
import { Finish } from './session/Finish';
import { SessionScreen } from './session/SessionScreen';
import { SummaryScreen } from './session/SummaryScreen';
import { BodyScreen } from './body/BodyScreen';
import { MeasureScreen } from './body/MeasureScreen';
import { PrivacyScreen } from './privacy/PrivacyScreen';
import { NutritionScreen } from './nutrition/NutritionScreen';
import { FoodSearch } from './nutrition/FoodSearch';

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
          { path: '/sessao/:id', element: <SessionScreen /> },
          { path: '/sessao/:id/encerrar', element: <Finish /> },
          { path: '/sessao/:id/resumo', element: <SummaryScreen /> },
          {
            element: <OnboardingGate />,
            children: [
              {
                element: <AppLayout />,
                children: [
                  { path: '/', element: <Home /> },
                  { path: '/treino', element: <Train /> },
                  { path: '/treino/nova', element: <FichaEdit /> },
                  { path: '/treino/montar', element: <PlanBuilder /> },
                  { path: '/treino/ficha/:id', element: <Ficha /> },
                  { path: '/treino/ficha/:id/editar', element: <FichaEdit /> },
                  { path: '/agua', element: <Water /> },
                  { path: '/nutricao', element: <NutritionScreen /> },
                  { path: '/nutricao/adicionar/:meal', element: <FoodSearch /> },
                  { path: '/checkin', element: <CheckInScreen /> },
                  { path: '/evolucao', element: <Evolution /> },
                  { path: '/corpo', element: <BodyScreen /> },
                  { path: '/corpo/medir', element: <MeasureScreen /> },
                  { path: '/corpo/medir/:id', element: <MeasureScreen /> },
                  { path: '/perfil', element: <ProfileScreen /> },
                  { path: '/privacidade', element: <PrivacyScreen /> },
                  { element: <RequireAdmin />, children: [{ path: '/admin', element: <AdminPanel /> }] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
