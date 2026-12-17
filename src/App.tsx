import { LazyMotion } from 'motion/react';
import { useEffect } from 'react';
import { HashRouter, useRoutes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider';
import { prefetchScreens, routes } from './routes';
import { ErrorBoundary } from './ui/ErrorBoundary';

function AppRoutes() {
  useEffect(() => {
    const id = window.setTimeout(prefetchScreens, 1200);
    return () => window.clearTimeout(id);
  }, []);
  return useRoutes(routes);
}

export default function App() {
  return (
    <ErrorBoundary>
    <LazyMotion features={() => import('./ui/motion-features').then((m) => m.default)}>
    <HashRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </HashRouter>
    </LazyMotion>
    </ErrorBoundary>
  );
}
