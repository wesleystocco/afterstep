import { useRef, type ReactNode } from 'react';
import { prefersReducedMotion } from '../fx/burst';
import { cardTilt } from '../fx/tilt';
import './primitives.css';

/** Cartão que inclina em 3D seguindo o dedo/mouse, com um reflexo de luz. Desligado com movimento reduzido. */
export function Tilt({ children, max = 7 }: { children: ReactNode; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const { rx, ry } = cardTilt(x, y, r.width, r.height, max);
    el.style.setProperty('--rx', `${rx}deg`);
    el.style.setProperty('--ry', `${ry}deg`);
    el.style.setProperty('--mx', `${(x / r.width) * 100}%`);
    el.style.setProperty('--my', `${(y / r.height) * 100}%`);
    el.dataset.active = 'true';
  }
  function leave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    delete el.dataset.active;
  }

  return (
    <div ref={ref} className="tilt" onPointerMove={move} onPointerLeave={leave} onPointerUp={leave} onPointerCancel={leave}>
      <div className="tilt__body">
        {children}
        <span className="tilt__glare" aria-hidden="true" />
      </div>
    </div>
  );
}
