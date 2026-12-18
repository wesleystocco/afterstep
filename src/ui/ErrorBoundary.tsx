import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { isStaleChunkError } from '../lib/staleChunk';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; stale: boolean }> {
  state = { failed: false, stale: false };

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, stale: isStaleChunkError(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen">
        <EmptyState
          icon={this.state.stale ? 'sync' : 'alert'}
          title={this.state.stale ? 'Saiu uma versão nova do app' : 'Algo deu errado'}
          text={this.state.stale ? 'Recarregue para continuar. Seus dados continuam salvos neste aparelho.' : 'Seus dados continuam salvos neste aparelho.'}
          action={<Button onClick={() => window.location.reload()}>Recarregar</Button>}
        />
      </main>
    );
  }
}
