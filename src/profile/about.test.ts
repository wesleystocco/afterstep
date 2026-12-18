import { defaultFocus, fitnessLevel, validBirthYear } from './about';

describe('fitnessLevel', () => {
  it('turns the three answers into low, medium or high', () => {
    expect(fitnessLevel([0, 0, 0])).toBe('baixo');
    expect(fitnessLevel([1, 1, 0])).toBe('baixo');
    expect(fitnessLevel([1, 1, 1])).toBe('medio');
    expect(fitnessLevel([2, 1, 1])).toBe('medio');
    expect(fitnessLevel([3, 2, 0])).toBe('alto');
    expect(fitnessLevel([3, 2, 2])).toBe('alto');
  });

  it('lets a young person who never trained land below an active 35-year-old', () => {
    // A idade não entra aqui: o nível vem só do que a pessoa faz hoje.
    expect(fitnessLevel([0, 0, 1])).toBe('baixo');
    expect(fitnessLevel([3, 2, 1])).toBe('alto');
  });
});

it('starts the focus on lower body for women and upper body for men', () => {
  expect(defaultFocus('feminino')).toBe('inferiores');
  expect(defaultFocus('masculino')).toBe('superiores');
  expect(defaultFocus(null)).toBe('equilibrado');
});

it('accepts birth years from 1920 up to someone who is 12', () => {
  const today = new Date('2026-12-18T12:00:00');
  expect(validBirthYear(1920, today)).toBe(true);
  expect(validBirthYear(2014, today)).toBe(true);
  expect(validBirthYear(2015, today)).toBe(false);
  expect(validBirthYear(1919, today)).toBe(false);
  expect(validBirthYear(Number.NaN, today)).toBe(false);
});
