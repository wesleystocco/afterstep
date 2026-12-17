import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { signOut } from '../auth/auth';
import { useAuth } from '../auth/AuthProvider';
import { useLiveQuery } from 'dexie-react-hooks';
import { getMeta } from '../db/local';
import { applyPalette, cachedGym, refreshGym } from '../gym/gym';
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
        if (navigator.onLine) await refreshGym();
      })();
    });
  }, [refresh]);

  // Cor da academia: vem do aparelho (funciona offline) e se atualiza quando o servidor responde.
  // Texto simples para o efeito só rodar quando a paleta muda de verdade.
  const brand = useLiveQuery(async () => { const g = await cachedGym(); return g ? `${g.palette ?? ''}|${g.brand_color}` : null; }, []);
  useEffect(() => {
    if (brand === undefined) return;
    const [palette, brandColor] = brand ? brand.split('|') : [];
    applyPalette(brand ? { palette: palette || null, brand_color: brandColor } : null);
  }, [brand]);

  return <SyncContext.Provider value={state}>{children}</SyncContext.Provider>;
}
