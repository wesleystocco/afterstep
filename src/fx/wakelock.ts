import { useEffect } from 'react';

type Sentinel = { release: () => Promise<void> };
type WakeLockApi = { request: (type: 'screen') => Promise<Sentinel> };

/**
 * Mantém a tela acesa enquanto o componente estiver na tela (usado no treino, por causa do descanso).
 * O navegador solta a trava quando o app vai para segundo plano; ao voltar, pede de novo.
 * Onde não existe (navegadores antigos), não faz nada.
 */
export function useWakeLock(): void {
  useEffect(() => {
    const api = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock;
    if (!api) return;
    let sentinel: Sentinel | null = null;
    let active = true;
    const acquire = async () => {
      try {
        const s = await api.request('screen');
        if (active) {
          void sentinel?.release().catch(() => undefined);
          sentinel = s;
        } else void s.release().catch(() => undefined);
      } catch {
        // bateria fraca ou permissão negada: segue sem a trava
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}
