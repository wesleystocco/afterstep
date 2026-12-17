import { shortRoutineName } from './days';

describe('shortRoutineName', () => {
  it('shortens the plan names so they fit the week strip', () => {
    expect(['Superior A', 'Inferior B', 'Empurrar A', 'Puxar B', 'Pernas A', 'Corpo todo C', 'Superior'].map(shortRoutineName))
      .toEqual(['Sup A', 'Inf B', 'Emp A', 'Pux B', 'Pern A', 'Corpo C', 'Sup']);
  });

  it('keeps short names and cuts other long ones to their first word', () => {
    expect(shortRoutineName('Peito')).toBe('Peito');
    expect(shortRoutineName('Treino de braço')).toBe('Trei');
    expect(shortRoutineName('Costas e bíceps 2')).toBe('Cost 2');
  });
});
