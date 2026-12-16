import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';
import { OfflineBanner } from './OfflineBanner';

function Boom(): never {
  throw new Error('quebrou');
}

describe('ErrorBoundary', () => {
  it('shows a friendly screen with a reload button when a child throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByText('Algo deu errado')).toBeTruthy();
    expect(screen.getByText('Seus dados continuam salvos neste aparelho.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeTruthy();
    vi.restoreAllMocks();
  });
  it('passes healthy children through', () => {
    render(<ErrorBoundary><p>tudo certo</p></ErrorBoundary>);
    expect(screen.getByText('tudo certo')).toBeTruthy();
    expect(screen.queryByText('Algo deu errado')).toBeNull();
  });
});

describe('OfflineBanner', () => {
  const setOnline = (value: boolean) => {
    Object.defineProperty(navigator, 'onLine', { value, configurable: true });
    act(() => { window.dispatchEvent(new Event(value ? 'online' : 'offline')); });
  };
  afterEach(() => setOnline(true));

  it('appears offline and disappears when back online', () => {
    setOnline(false);
    render(<OfflineBanner />);
    expect(screen.getByRole('status').textContent).toContain('Sem internet. O que você registrar fica salvo neste aparelho.');
    setOnline(true);
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('renders nothing while online', () => {
    setOnline(true);
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
