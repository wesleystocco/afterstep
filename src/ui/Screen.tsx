import type { ReactNode } from 'react';
import './Screen.css';

export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <main className="screen">
      {title && <h1 className="screen__title">{title}</h1>}
      {children}
    </main>
  );
}
