import { onLocalWrite, pendingCount } from '../db/repo';
import { syncOnce, type Remote } from './engine';

export interface SyncState {
  syncing: boolean;
  pending: number;
  error?: string;
  waiting?: string[];
}

export function startAutoSync(
  remote: Remote,
  onState: (s: SyncState) => void,
  opts: { debounceMs?: number } = {},
): () => void {
  const debounceMs = opts.debounceMs ?? 2000;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const run = async () => {
    if (stopped) return;
    if (!navigator.onLine) {
      onState({ syncing: false, pending: await pendingCount() });
      return;
    }
    onState({ syncing: true, pending: await pendingCount() });
    const res = await syncOnce(remote);
    if (!stopped) onState({ syncing: false, pending: await pendingCount(), error: res.error, waiting: res.waiting });
  };

  const onVisible = () => {
    if (document.visibilityState === 'visible') void run();
  };
  const offWrite = onLocalWrite(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), debounceMs);
    void pendingCount().then((pending) => {
      if (!stopped) onState({ syncing: false, pending });
    });
  });

  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', onVisible);
  void run();

  return () => {
    stopped = true;
    clearTimeout(timer);
    offWrite();
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
