import { render, screen } from '@testing-library/react';
import { ALL_MUSCLES, MuscleMap } from './MuscleMap';

const lit = (view: Element) => [...view.querySelectorAll('.muscles__on')].map((g) => g.getAttribute('data-muscle'));

describe('MuscleMap', () => {
  it('draws a front and a back view, each muscle where it is seen', () => {
    render(<MuscleMap muscles={['Costas', 'Bíceps', 'Ombros']} />);
    const map = screen.getByRole('img', { name: 'Músculos de hoje: Costas, Bíceps e Ombros' });
    const front = map.querySelector('[data-view="frente"]')!;
    const back = map.querySelector('[data-view="costas"]')!;
    expect(lit(front)).toEqual(['Ombros', 'Bíceps']);
    expect(lit(back)).toEqual(['Ombros', 'Costas']);
  });

  it('has a shape for every muscle group the app names', () => {
    const { container } = render(<MuscleMap muscles={ALL_MUSCLES} />);
    const drawn = new Set([...container.querySelectorAll('.muscles__on')].map((g) => g.getAttribute('data-muscle')));
    expect([...drawn].sort()).toEqual([...ALL_MUSCLES].sort());
  });
});
