import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { EmptyState } from './EmptyState';
import { Ring, ringGeometry } from './Ring';
import { Sheet } from './Sheet';
import { Skeleton } from './Skeleton';

describe('ringGeometry', () => {
  it('offsets the dash by the missing fraction', () => {
    const g = ringGeometry(0.5, 50);
    expect(g.dashOffset).toBeCloseTo(g.circumference / 2);
    expect(g.circumference).toBeCloseTo(2 * Math.PI * 50);
  });
  it('clamps above 1 and below 0', () => {
    expect(ringGeometry(1.4, 50).clamped).toBe(1);
    expect(ringGeometry(1.4, 50).dashOffset).toBeCloseTo(0);
    expect(ringGeometry(-1, 50).clamped).toBe(0);
  });
});

describe('Ring', () => {
  it('reports the percentage to assistive tech', () => {
    render(<Ring value={0.5} label="1,25 L" sublabel="de 2,5 L" ariaLabel="Água de hoje" />);
    const bar = screen.getByRole('progressbar', { name: 'Água de hoje' });
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
    expect(screen.getByText('1,25 L')).toBeTruthy();
    expect(screen.getByText('de 2,5 L')).toBeTruthy();
  });
  it('never reports more than 100', () => {
    render(<Ring value={1.4} label="x" ariaLabel="a" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });
});

describe('EmptyState', () => {
  it('shows title, text and action', () => {
    render(<EmptyState icon="droplet" title="Nenhuma água hoje" text="Toque para registrar" action={<button>Registrar</button>} />);
    expect(screen.getByText('Nenhuma água hoje')).toBeTruthy();
    expect(screen.getByText('Toque para registrar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeTruthy();
  });
});

describe('Skeleton', () => {
  it('is decorative and uses the given size', () => {
    const { container } = render(<Skeleton width="120px" height="20px" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.style.width).toBe('120px');
    expect(el.style.height).toBe('20px');
  });
});

describe('Sheet', () => {
  it('renders nothing when closed', () => {
    render(<Sheet open={false} onClose={() => {}} title="Adicionar"><p>conteúdo</p></Sheet>);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('is a labelled modal dialog when open', () => {
    render(<Sheet open onClose={() => {}} title="Adicionar"><p>conteúdo</p></Sheet>);
    const dialog = screen.getByRole('dialog', { name: 'Adicionar' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('conteúdo')).toBeTruthy();
  });
  it('closes once on Escape', () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Adicionar"><p>x</p></Sheet>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('closes on backdrop click but not on panel click', () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Adicionar"><p>dentro</p></Sheet>);
    fireEvent.click(screen.getByText('dentro'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('sheet-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
