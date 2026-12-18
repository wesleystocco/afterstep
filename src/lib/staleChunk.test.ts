import { installStaleChunkReload, isStaleChunkError } from './staleChunk';

const preloadError = () => new Event('vite:preloadError', { cancelable: true });

describe('installStaleChunkReload', () => {
  beforeEach(() => sessionStorage.clear());

  it('reloads once when a screen of an old version can no longer be downloaded', () => {
    const reload = vi.fn();
    const off = installStaleChunkReload({ reload, now: () => 1000 });
    const ev = preloadError();
    window.dispatchEvent(ev);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
    off();
  });

  it('does not loop: a second failure soon after the reload goes to the error screen', () => {
    const reload = vi.fn();
    let t = 1000;
    const off = installStaleChunkReload({ reload, now: () => t });
    window.dispatchEvent(preloadError());
    t += 5000;
    const second = preloadError();
    window.dispatchEvent(second);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(second.defaultPrevented).toBe(false);
    // Bem depois, uma nova versão pode recarregar de novo.
    t += 60_000;
    window.dispatchEvent(preloadError());
    expect(reload).toHaveBeenCalledTimes(2);
    off();
  });
});

describe('isStaleChunkError', () => {
  it('recognizes the messages of Chrome, Firefox and Safari', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/Ficha-abc.js'))).toBe(true);
    expect(isStaleChunkError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleChunkError(new Error('quebrou'))).toBe(false);
  });
});
