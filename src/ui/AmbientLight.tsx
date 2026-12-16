import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { prefersReducedMotion } from '../fx/burst';
import './ambient.css';

/** Cor de luz de cada área do app (a luz do fundo muda suavemente ao trocar de tela). */
export function accentFor(pathname: string): 'lime' | 'cyan' | 'violet' | 'orange' {
  if (pathname.startsWith('/agua')) return 'cyan';
  if (pathname.startsWith('/nutricao')) return 'orange';
  if (pathname.startsWith('/perfil') || pathname.startsWith('/admin') || pathname.startsWith('/corpo') || pathname.startsWith('/privacidade')) return 'violet';
  return 'lime';
}

/** Camada fixa atrás de tudo: manchas de luz que se movem devagar e, no computador, seguem o mouse. */
export function AmbientLight() {
  const { pathname } = useLocation();
  const spot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.dataset.accent = accentFor(pathname);
  }, [pathname]);

  useEffect(() => {
    if (prefersReducedMotion() || !window.matchMedia?.('(pointer: fine)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        spot.current?.style.setProperty('--px', `${e.clientX}px`);
        spot.current?.style.setProperty('--py', `${e.clientY}px`);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); };
  }, []);

  return (
    <div className="ambient" aria-hidden="true">
      <span className="ambient__blob ambient__blob--a" />
      <span className="ambient__blob ambient__blob--b" />
      <span className="ambient__blob ambient__blob--c" />
      <div ref={spot} className="ambient__spot" />
      <span className="ambient__grain" />
    </div>
  );
}
