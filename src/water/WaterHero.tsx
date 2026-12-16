import { lazy, Suspense, useState } from 'react';
import { prefersReducedMotion } from '../fx/burst';
import { Ring } from '../ui/Ring';

const WaterOrb = lazy(() => import('./WaterOrb'));

export function canRenderOrb(): boolean {
  if (typeof document === 'undefined' || prefersReducedMotion()) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Mostra a esfera 3D quando o aparelho aguenta; senão o anel simples. Os dois falam "barra de progresso" para leitores de tela. */
export function WaterHero({
  ratio, label, sublabel, splash,
}: { ratio: number; label: string; sublabel: string; splash: number }) {
  const [orb] = useState(canRenderOrb);
  const [ready, setReady] = useState(false);
  const pct = Math.round(Math.min(Math.max(ratio, 0), 1) * 100);

  if (!orb) {
    return <Ring value={ratio} size={216} stroke={18} ariaLabel="Água de hoje" label={label} sublabel={sublabel} />;
  }
  return (
    <div
      className="orbhero" role="progressbar" aria-label="Água de hoje" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
    >
      <Suspense fallback={null}>
        <WaterOrb ratio={ratio} splash={splash} onReady={() => setReady(true)} />
      </Suspense>
      {!ready && <div className="orbhero__loading" aria-hidden="true" />}
      <div className="orbhero__text">
        <strong>{label}</strong>
        <span>{sublabel}</span>
      </div>
    </div>
  );
}
