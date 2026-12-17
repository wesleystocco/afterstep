import { supabase } from '../lib/supabase';
import { useOnline } from '../lib/online';
import { syncOnce } from './engine';
import { createSupabaseRemote } from './remote';
import { useSyncState } from './SyncProvider';
import './syncchip.css';

export function syncLabel(s: { syncing: boolean; pending: number; error?: string; waiting?: string[] }, online: boolean): string {
  if (!online) return s.pending > 0 ? `Sem internet · ${s.pending} ${s.pending === 1 ? 'item aguarda' : 'itens aguardam'} envio` : 'Sem internet · salvo neste aparelho';
  if (s.syncing) return 'Sincronizando…';
  if (s.error) return 'Falha ao sincronizar';
  if (s.waiting?.length) return 'Salvo no aparelho · parte aguarda o servidor';
  if (s.pending > 0) return `Aguardando envio · ${s.pending} ${s.pending === 1 ? 'item' : 'itens'}`;
  return 'Sincronizado';
}

export function SyncChip() {
  const state = useSyncState();
  const online = useOnline();
  const bad = !online || !!state.error;
  return (
    <button type="button" className={`sync-chip ${bad ? 'sync-chip--bad' : ''}`}
      onClick={() => void syncOnce(createSupabaseRemote(supabase))} aria-label="Sincronizar agora">
      <span className="sync-chip__dot" aria-hidden="true" />
      {syncLabel(state, online)}
    </button>
  );
}
