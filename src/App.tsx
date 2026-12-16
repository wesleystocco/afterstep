import { HashRouter, useRoutes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider';
import { routes } from './routes';
import { ErrorBoundary } from './ui/ErrorBoundary';

function AppRoutes() {
  return useRoutes(routes);
}

export default function App() {
  return (
    <ErrorBoundary>
    <HashRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </HashRouter>
    </ErrorBoundary>
  );
}
