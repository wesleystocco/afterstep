import { useEffect, useState } from 'react';
import { getMeta, setMeta } from '../db/local';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';

export function iosHintVisible(userAgent: string, standalone: boolean, dismissed: boolean): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) && !standalone && !dismissed;
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function InstallHint() {
  const [dismissed, setDismissed] = useState(true);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    void getMeta<boolean>('install_dismissed').then((v) => setDismissed(v === true));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia?.('(display-mode: standalone)').matches === true;
  const ios = iosHintVisible(navigator.userAgent, standalone, dismissed);
  const android = prompt !== null && !dismissed && !standalone;
  if (!ios && !android) return null;

  async function dismiss() {
    await setMeta('install_dismissed', true);
    setDismissed(true);
  }

  return (
    <GlassCard className="install-hint" role="region" aria-label={ios ? 'Instalar no iPhone' : 'Instalar o app'}>
      {ios ? (
        <div className="install-hint__ios">
          <strong>Use como app, sem abrir o navegador</strong>
          <ol>
            <li>Abra este site no <strong>Safari</strong>.</li>
            <li>Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong> e depois <strong>Adicionar</strong>.</li>
          </ol>
        </div>
      ) : (
        <Button onClick={async () => { await prompt?.prompt(); await dismiss(); }}>Instalar app</Button>
      )}
      <button type="button" className="text-btn text-btn--muted install-hint__close" onClick={dismiss}>Agora não</button>
    </GlassCard>
  );
}
