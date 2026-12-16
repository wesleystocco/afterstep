import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { signOut } from '../auth/auth';
import { useAuth } from '../auth/AuthProvider';
import { getMeta } from '../db/local';
import { supabase } from '../lib/supabase';
import { startAutoSync, type SyncState } from './autosync';
import { createSupabaseRemote } from './remote';

const SyncContext = createContext<SyncState>({ syncing: false, pending: 0 });
export const useSyncState = () => useContext(SyncContext);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { refresh } = useAuth();
  const [state, setState] = useState<SyncState>({ syncing: false, pending: 0 });

  useEffect(() => {
    return startAutoSync(createSupabaseRemote(supabase), (s) => {
      setState(s);
      if (s.syncing) return;
      void (async () => {
        if ((await getMeta<boolean>('disabled')) === true) {
          sessionStorage.setItem('afterstep:disabled', '1');
          await signOut({ force: true });
        }
        await refresh();
      })();
    });
  }, [refresh]);

  return <SyncContext.Provider value={state}>{children}</SyncContext.Provider>;
}
