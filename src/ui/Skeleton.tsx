import './primitives.css';

export function Skeleton({ width = '100%', height = '16px' }: { width?: string; height?: string }) {
  return <div className="skeleton" aria-hidden="true" style={{ width, height }} />;
}
