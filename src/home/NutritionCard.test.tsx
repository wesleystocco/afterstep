import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NutritionCard } from './HomeExtras';

const at = (kcal: number, goal: number | null) => render(<MemoryRouter><NutritionCard kcal={kcal} goal={goal} /></MemoryRouter>);

describe('cartão de Nutrição da Home', () => {
  it('says how much the day passed the goal, instead of a full bar', () => {
    const { container } = at(2944, 2000);
    expect(screen.getByText('944 kcal acima da meta')).toBeTruthy();
    expect(container.querySelector('.home__food-bar.is-over')).not.toBeNull();
  });
  it('stays calm near the goal', () => {
    const { container } = at(2050, 2000);
    expect(screen.queryByText(/acima da meta/)).toBeNull();
    expect(container.querySelector('.home__food-bar.is-over')).toBeNull();
  });
});
