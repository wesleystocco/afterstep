import './fx.css';

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Explosão de partículas (gotas/faíscas) dentro de `host`, a partir de (x, y) em px. Devolve quantas criou. */
export function burst(host: HTMLElement, x: number, y: number, color: string, count = 14): number {
  if (prefersReducedMotion()) return 0;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'fx-particle';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = color;
    el.style.boxShadow = `0 0 10px ${color}`;
    host.appendChild(el);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const dist = 36 + Math.random() * 56;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 18;
    const done = () => el.remove();
    if (typeof el.animate === 'function') {
      el.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 26}px)) scale(0.2)`, opacity: 0 },
        ],
        { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' },
      ).onfinish = done;
    } else {
      setTimeout(done, 700);
    }
  }
  return count;
}
