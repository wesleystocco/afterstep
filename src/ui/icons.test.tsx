import { render, screen } from '@testing-library/react';
import { Icon, ICON_NAMES, type IconName } from './icons';

describe('Icon', () => {
  it('draws the duotone weight with a translucent layer', () => {
    const { container } = render(<Icon name="droplet" weight="duotone" />);
    expect(container.querySelectorAll('svg path').length).toBeGreaterThan(1);
    expect(container.querySelector('svg [opacity]')).not.toBeNull();
  });

  it('is hidden from screen readers when it has no title', () => {
    const { container } = render(<Icon name="home" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('exposes an accessible name when it has a title', () => {
    render(<Icon name="home" title="Início" />);
    expect(screen.getByRole('img', { name: 'Início' })).toBeTruthy();
  });

  it('uses the size for width and height and 22 by default', () => {
    const { container, rerender } = render(<Icon name="plus" />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('22');
    rerender(<Icon name="plus" size={30} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('30');
    expect(svg.getAttribute('height')).toBe('30');
  });

  it('draws every icon name with at least one path', () => {
    const expected: IconName[] = [
      'home', 'dumbbell', 'user', 'plus', 'droplet', 'check', 'close', 'chevron-left', 'chevron-right', 'alert', 'wifi-off', 'trash', 'arrow-right',
      'food', 'chart', 'heart', 'ruler', 'bolt', 'sparkle', 'run', 'timer', 'fire', 'moon', 'target', 'cloud-check', 'cloud-off', 'sync',
      'eye', 'eye-off', 'shield', 'swap', 'play', 'pause', 'gear', 'logout', 'camera', 'scan', 'calendar', 'list', 'more', 'edit', 'clock', 'trophy', 'star', 'chevron-up', 'chevron-down',
      'lock', 'gym', 'teacher', 'palette', 'qr', 'users',
    ];
    expect([...ICON_NAMES].sort()).toEqual([...expected].sort());
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelectorAll('svg path').length).toBeGreaterThan(0);
      unmount();
    }
  });
});
