import type { ReactNode } from 'react';
import './primitives.css';

export function ringGeometry(value: number, radius: number): { circumference: number; dashOffset: number; clamped: number } {
  const clamped = Math.min(Math.max(value, 0), 1);
  const circumference = 2 * Math.PI * radius;
  return { circumference, dashOffset: circumference * (1 - clamped), clamped };
}

export function Ring({
  value, size = 160, stroke = 12, label, sublabel, ariaLabel,
}: { value: number; size?: number; stroke?: number; label: ReactNode; sublabel?: string; ariaLabel: string }) {
  const radius = (size - stroke) / 2;
  const { circumference, dashOffset, clamped } = ringGeometry(value, radius);
  return (
    <div
      className="ring" style={{ width: size, height: size }} role="progressbar" aria-label={ariaLabel}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="ring__bar" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none"
          strokeDasharray={circumference} strokeDashoffset={dashOffset} strokeLinecap="round"
          style={{ ['--ring-c' as string]: circumference }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring__text">
        <strong>{label}</strong>
        {sublabel && <span>{sublabel}</span>}
      </div>
    </div>
  );
}
