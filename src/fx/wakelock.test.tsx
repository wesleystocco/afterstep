import { render } from '@testing-library/react';
import { useWakeLock } from './wakelock';

function Probe() {
  useWakeLock();
  return null;
}

function fakeWakeLock() {
  const release = vi.fn(async () => undefined);
  const request = vi.fn(async () => ({ release, released: false, addEventListener: () => undefined }));
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  return { request, release };
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock');
});

describe('useWakeLock', () => {
  it('keeps the screen on while mounted and lets go on unmount', async () => {
    const { request, release } = fakeWakeLock();
    const { unmount } = render(<Probe />);
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    unmount();
    await vi.waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('asks again when the app comes back to the front', async () => {
    const { request } = fakeWakeLock();
    render(<Probe />);
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('does nothing where the browser has no wake lock', () => {
    expect(() => render(<Probe />)).not.toThrow();
  });
});
