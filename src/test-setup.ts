import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// Nos testes, "movimento reduzido" fica ligado: animações viram valores finais na hora.
if (typeof window !== 'undefined') {
  const base = window.matchMedia?.bind(window);
  window.matchMedia = ((query: string) => {
    const mql = base?.(query) ?? ({ media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as unknown as MediaQueryList);
    return Object.defineProperty(Object.create(mql), 'matches', { value: query.includes('prefers-reduced-motion') });
  }) as typeof window.matchMedia;
}
