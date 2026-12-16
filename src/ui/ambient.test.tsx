import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { accentFor, AmbientLight } from './AmbientLight';

describe('AmbientLight', () => {
  it('picks the light color of each area', () => {
    expect(accentFor('/')).toBe('lime');
    expect(accentFor('/treino/ficha/1')).toBe('lime');
    expect(accentFor('/agua')).toBe('cyan');
    expect(accentFor('/perfil')).toBe('violet');
  });
  it('tells the page which light to use and stays out of assistive tech', () => {
    const { container } = render(<MemoryRouter initialEntries={['/agua']}><AmbientLight /></MemoryRouter>);
    expect(document.documentElement.dataset.accent).toBe('cyan');
    expect(container.querySelector('.ambient')?.getAttribute('aria-hidden')).toBe('true');
  });
});
