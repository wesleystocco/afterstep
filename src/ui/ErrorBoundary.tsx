import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen">
        <EmptyState
          icon="alert" title="Algo deu errado" text="Seus dados continuam salvos neste aparelho."
          action={<Button onClick={() => window.location.reload()}>Recarregar</Button>}
        />
      </main>
    );
  }
}
