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
  opts: { debounceMs?: number; retryMs?: number } = {},
): () => void {
  const debounceMs = opts.debounceMs ?? 2000;
  // Depois de uma falha, tenta de novo sozinho: 15 s, 30 s, 1 min... até 5 min entre as tentativas.
  const retryMs = opts.retryMs ?? 15_000;
  const maxRetryMs = Math.max(retryMs, 5 * 60_000);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryDelay = retryMs;
  let stopped = false;

  const run = async () => {
    if (stopped) return;
    if (!navigator.onLine) {
      onState({ syncing: false, pending: await pendingCount() });
      return;
    }
    onState({ syncing: true, pending: await pendingCount() });
    const res = await syncOnce(remote);
    if (stopped) return;
    onState({ syncing: false, pending: await pendingCount(), error: res.error, waiting: res.waiting });
    clearTimeout(retryTimer);
    if (res.error) {
      retryTimer = setTimeout(() => void run(), retryDelay);
      retryDelay = Math.min(retryDelay * 2, maxRetryMs);
    } else {
      retryDelay = retryMs;
    }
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
    clearTimeout(retryTimer);
    offWrite();
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
