import type { ReactNode } from 'react';
import './Screen.css';

export function Screen({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <main className={`screen ${className}`}>
      {title && <h1 className="screen__title">{title}</h1>}
      {children}
    </main>
  );
}
