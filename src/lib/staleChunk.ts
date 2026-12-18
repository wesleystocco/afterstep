/**
 * Depois de publicar uma versão nova, quem está com a antiga aberta pode pedir uma tela (arquivo JS) que não existe mais.
 * O Vite avisa com o evento "vite:preloadError": recarregamos uma vez para pegar a versão nova.
 * Se falhar de novo logo em seguida, o erro segue para a tela "Saiu uma versão nova do app" (sem loop de recarga).
 */
const KEY = 'afterstep:chunk-reload-at';
const WINDOW_MS = 30_000;

export function isStaleChunkError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed/i.test(msg);
}

export function installStaleChunkReload(opts: { reload?: () => void; now?: () => number } = {}): () => void {
  const reload = opts.reload ?? (() => window.location.reload());
  const now = opts.now ?? Date.now;
  const onError = (event: Event) => {
    const last = sessionStorage.getItem(KEY);
    if (last !== null && now() - Number(last) < WINDOW_MS) return;
    sessionStorage.setItem(KEY, String(now()));
    event.preventDefault();
    reload();
  };
  window.addEventListener('vite:preloadError', onError);
  return () => window.removeEventListener('vite:preloadError', onError);
}
