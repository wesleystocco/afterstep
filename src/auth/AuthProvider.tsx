import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { rememberGymCode } from '../gym/pending';
import { getMeta } from '../db/local';
import { adoptUser } from './auth';
import { supabase } from '../lib/supabase';

export interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  userId: string | null;
  email: string | null;
  isAdmin: boolean;
  offlineSession: boolean;
}

const signedOut: AuthState = { status: 'signedOut', userId: null, email: null, isAdmin: false, offlineSession: false };
const AuthContext = createContext<AuthState & { refresh: () => Promise<void> }>({
  ...signedOut,
  status: 'loading',
  refresh: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ ...signedOut, status: 'loading' });

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user) {
      await adoptUser(user.id, user.email ?? '');
      setState({
        status: 'signedIn', userId: user.id, email: user.email ?? null,
        isAdmin: (await getMeta<string>('role')) === 'admin', offlineSession: false,
      });
      return;
    }
    const cached = await getMeta<string>('user_id');
    if (!navigator.onLine && cached) {
      setState({
        status: 'signedIn', userId: cached, email: (await getMeta<string>('email')) ?? null,
        isAdmin: (await getMeta<string>('role')) === 'admin', offlineSession: true,
      });
      return;
    }
    setState(signedOut);
  }, []);

  useEffect(() => {
    void refresh();
    // Não chamar o Supabase dentro do callback: adiar para fora dele.
    const { data } = supabase.auth.onAuthStateChange(() => {
      setTimeout(() => void refresh(), 0);
    });
    const onNet = () => void refresh();
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh }), [state, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <p className="form-note" style={{ padding: 24 }}>Carregando…</p>;
  if (status === 'signedOut') {
    rememberGymCode(location.pathname);
    return <Navigate to="/entrar" replace />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
}
