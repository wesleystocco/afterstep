import { m } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import './primitives.css';

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sheet__backdrop" data-testid="sheet-backdrop" onClick={onClose}>
      <m.div
        className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }} dragSnapToOrigin
        onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 600) onClose(); }}
      >
        <span className="sheet__grip" aria-hidden="true" />
        <h2 className="sheet__title">{title}</h2>
        {children}
      </m.div>
    </div>
  );
}
