import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthHero } from './AuthHero';

describe('topo da entrada', () => {
  it('mostra a marca e a frase sobre a foto da academia', () => {
    const { container } = render(<AuthHero subtitle="Treino que se adapta a você." />);
    expect(screen.getByText('AFTERSTEP')).toBeTruthy();
    expect(screen.getByText('Treino que se adapta a você.')).toBeTruthy();
    const photo = container.querySelector('img.auth-hero__photo');
    expect(photo?.getAttribute('src')).toMatch(/entrada/);
    expect(photo?.getAttribute('alt')).toBe('');
  });
});
