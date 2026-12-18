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

describe('campo de senha', () => {
  it('shows and hides what was typed', async () => {
    const { PasswordField } = await import('./AuthHero');
    const { fireEvent } = await import('@testing-library/react');
    render(<PasswordField id="pw" label="Senha" defaultValue="segredo1" />);
    const input = screen.getByLabelText('Senha') as HTMLInputElement;
    expect(input.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(input.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Esconder senha' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Esconder senha' }));
    expect(input.type).toBe('password');
  });
});
