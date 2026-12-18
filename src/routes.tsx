import { lazy, Suspense, type ReactNode } from 'react';
import { Outlet, type RouteObject } from 'react-router-dom';
// O CSS de todas as telas continua no arquivo principal, na mesma ordem de antes: só o JavaScript carrega sob demanda.
import './ui/ui.css';
import './ui/Screen.css';
import './auth/screens/auth.css';
import './ui/Toggle.css';
import './profile/profile.css';
import './fx/fx.css';
import './ui/ambient.css';
import './ui/FloatingNav.css';
import './ui/primitives.css';
import './ui/desktop.css';
import './train/train.css';
import './exercises/picker.css';
import './ui/numstep.css';
import './body/bodytype.css';
import './coach/plan.css';
import './sync/syncchip.css';
import './home/home.css';
import './admin/admin.css';
import './water/water.css';
import './checkin/checkin.css';
import './ui/charts.css';
import './evolution/evolution.css';
import './session/session.css';
import './ui/Stepper.css';
import './body/body.css';
import './privacy/privacy.css';
import './nutrition/nutrition.css';
import './rewind/rewind.css';
import './profile/help.css';
import { loadYearRewind } from './rewind/rewind';
import { RequireAdmin, RequireAuth } from './auth/AuthProvider';
import { Login } from './auth/screens/Login';
import { Signup } from './auth/screens/Signup';
import { OnboardingGate } from './profile/OnboardingGate';
import { SyncProvider } from './sync/SyncProvider';
import { AppLayout } from './ui/AppLayout';
import { Home } from './home/Home';

/** Telas carregadas sob demanda: a primeira abertura só baixa entrada, HOME e o esqueleto do app. */
const load = {
  Consent: () => import('./profile/Consent'),
  LegalPage: () => import('./profile/LegalPage'),
  Onboarding: () => import('./profile/Onboarding'),
  AboutYou: () => import('./profile/AboutYou'),
  Ficha: () => import('./train/Ficha'),
  FichaEdit: () => import('./train/FichaEdit'),
  PlanBuilder: () => import('./coach/PlanBuilder'),
  Train: () => import('./train/Train'),
  AdminPanel: () => import('./admin/AdminPanel'),
  GymScreen: () => import('./gym/GymScreen'),
  OwnerPanel: () => import('./gym/OwnerPanel'),
  CoachArea: () => import('./gym/CoachArea'),
  ProfileScreen: () => import('./profile/ProfileScreen'),
  HelpScreen: () => import('./profile/HelpScreen'),
  Water: () => import('./water/WaterScreen'),
  CheckInScreen: () => import('./checkin/CheckInScreen'),
  Evolution: () => import('./evolution/Evolution'),
  Finish: () => import('./session/Finish'),
  SessionScreen: () => import('./session/SessionScreen'),
  SummaryScreen: () => import('./session/SummaryScreen'),
  BodyScreen: () => import('./body/BodyScreen'),
  MeasureScreen: () => import('./body/MeasureScreen'),
  PrivacyScreen: () => import('./privacy/PrivacyScreen'),
  NutritionScreen: () => import('./nutrition/NutritionScreen'),
  FoodSearch: () => import('./nutrition/FoodSearch'),
  MenuScreen: () => import('./nutrition/MenuScreen'),
  FormulasScreen: () => import('./formulas/FormulasScreen'),
  RewindScreen: () => import('./rewind/RewindScreen'),
};
const RewindScreen = lazy(() => load.RewindScreen().then((m) => ({ default: m.RewindScreen })));
const Consent = lazy(() => load.Consent().then((m) => ({ default: m.Consent })));
const LegalPage = lazy(() => load.LegalPage().then((m) => ({ default: m.LegalPage })));
const Onboarding = lazy(() => load.Onboarding().then((m) => ({ default: m.Onboarding })));
const AboutYou = lazy(() => load.AboutYou().then((m) => ({ default: m.AboutYou })));
const Ficha = lazy(() => load.Ficha().then((m) => ({ default: m.Ficha })));
const FichaEdit = lazy(() => load.FichaEdit().then((m) => ({ default: m.FichaEdit })));
const PlanBuilder = lazy(() => load.PlanBuilder().then((m) => ({ default: m.PlanBuilder })));
const Train = lazy(() => load.Train().then((m) => ({ default: m.Train })));
const AdminPanel = lazy(() => load.AdminPanel().then((m) => ({ default: m.AdminPanel })));
const GymScreen = lazy(() => load.GymScreen().then((m) => ({ default: m.GymScreen })));
const OwnerPanel = lazy(() => load.OwnerPanel().then((m) => ({ default: m.OwnerPanel })));
const CoachArea = lazy(() => load.CoachArea().then((m) => ({ default: m.CoachArea })));
const GymCheckin = lazy(() => load.GymScreen().then((m) => ({ default: m.GymCheckin })));
const ProfileScreen = lazy(() => load.ProfileScreen().then((m) => ({ default: m.ProfileScreen })));
const Water = lazy(() => load.Water().then((m) => ({ default: m.Water })));
const CheckInScreen = lazy(() => load.CheckInScreen().then((m) => ({ default: m.CheckInScreen })));
const Evolution = lazy(() => load.Evolution().then((m) => ({ default: m.Evolution })));
const Finish = lazy(() => load.Finish().then((m) => ({ default: m.Finish })));
const SessionScreen = lazy(() => load.SessionScreen().then((m) => ({ default: m.SessionScreen })));
const SummaryScreen = lazy(() => load.SummaryScreen().then((m) => ({ default: m.SummaryScreen })));
const BodyScreen = lazy(() => load.BodyScreen().then((m) => ({ default: m.BodyScreen })));
const MeasureScreen = lazy(() => load.MeasureScreen().then((m) => ({ default: m.MeasureScreen })));
const HelpScreen = lazy(() => load.HelpScreen().then((m) => ({ default: m.HelpScreen })));
const PrivacyScreen = lazy(() => load.PrivacyScreen().then((m) => ({ default: m.PrivacyScreen })));
const NutritionScreen = lazy(() => load.NutritionScreen().then((m) => ({ default: m.NutritionScreen })));
const FoodSearch = lazy(() => load.FoodSearch().then((m) => ({ default: m.FoodSearch })));
const MenuScreen = lazy(() => load.MenuScreen().then((m) => ({ default: m.MenuScreen })));
const FormulasScreen = lazy(() => load.FormulasScreen().then((m) => ({ default: m.FormulasScreen })));

/** Depois que a primeira tela aparece, baixa as outras em segundo plano: trocar de aba não espera a rede. */
export function prefetchScreens(): void {
  for (const fn of Object.values(load)) void fn().catch(() => undefined);
}

const page = (el: ReactNode) => <Suspense fallback={null}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: '/entrar', element: <Login /> },
  { path: '/cadastro', element: <Signup /> },
  { path: '/termos', element: page(<LegalPage kind="termos" />) },
  { path: '/privacidade-politica', element: page(<LegalPage kind="privacidade" />) },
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
          { path: '/consentimento', element: page(<Consent />) },
          { path: '/bem-vindo', element: page(<Onboarding />) },
          { path: '/sobre-voce', element: page(<AboutYou />) },
          { path: '/sessao/:id', element: page(<SessionScreen />) },
          { path: '/sessao/:id/encerrar', element: page(<Finish />) },
          { path: '/sessao/:id/resumo', element: page(<SummaryScreen />) },
          { path: '/rewind', element: page(<RewindScreen />) },
          { path: '/rewind/ano', element: page(<RewindScreen load={loadYearRewind} />) },
          {
            element: <OnboardingGate />,
            children: [
              {
                element: <AppLayout />,
                children: [
                  { path: '/', element: <Home /> },
                  { path: '/treino', element: page(<Train />) },
                  { path: '/treino/nova', element: page(<FichaEdit />) },
                  { path: '/treino/montar', element: page(<PlanBuilder />) },
                  { path: '/treino/ficha/:id', element: page(<Ficha />) },
                  { path: '/treino/ficha/:id/editar', element: page(<FichaEdit />) },
                  { path: '/agua', element: page(<Water />) },
                  { path: '/nutricao', element: page(<NutritionScreen />) },
                  { path: '/nutricao/adicionar/:meal', element: page(<FoodSearch />) },
                  { path: '/nutricao/cardapio', element: page(<MenuScreen />) },
                  { path: '/formulas', element: page(<FormulasScreen />) },
                  { path: '/checkin', element: page(<CheckInScreen />) },
                  { path: '/evolucao', element: page(<Evolution />) },
                  { path: '/corpo', element: page(<BodyScreen />) },
                  { path: '/corpo/medir', element: page(<MeasureScreen />) },
                  { path: '/corpo/medir/:id', element: page(<MeasureScreen />) },
                  { path: '/perfil', element: page(<ProfileScreen />) },
                  { path: '/privacidade', element: page(<PrivacyScreen />) },
                  { path: '/ajuda', element: page(<HelpScreen />) },
                  { path: '/academia', element: page(<GymScreen />) },
                  { path: '/academia/checkin/:code?', element: page(<GymCheckin />) },
                  { path: '/academia/painel', element: page(<OwnerPanel />) },
                  { path: '/academia/professor', element: page(<CoachArea />) },
                  { element: <RequireAdmin />, children: [{ path: '/admin', element: page(<AdminPanel />) }] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
