import { render, screen } from '@testing-library/react';
import { HowTo, howToUrl } from './HowTo';

describe('Ver como fazer', () => {
  it('searches videos of the exercise by its name, in Portuguese', () => {
    expect(howToUrl('Supino reto')).toBe('https://www.youtube.com/results?search_query=como+fazer+supino+reto+execu%C3%A7%C3%A3o+correta');
  });
  it('opens in a new tab, says it leaves the app, and sends nothing else', () => {
    render(<HowTo name="Leg press" />);
    const link = screen.getByRole('link', { name: 'Ver como fazer Leg press (abre o YouTube)' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.getAttribute('href')).toContain('leg+press');
  });
});
