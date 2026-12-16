import type { HTMLAttributes } from 'react';
import './ui.css';

export function GlassCard({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass ${className}`} {...rest} />;
}
