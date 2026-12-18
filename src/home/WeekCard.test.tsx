import { render, screen } from '@testing-library/react';
import { WeekCard } from './HomeExtras';
import type { WeekDay } from './week';

const week = (over: Partial<WeekDay>[] = []): WeekDay[] =>
  ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((label, i) => ({
    date: new Date(2026, 11, 14 + i), label, isToday: i === 4, routineName: null, done: false, ...over[i],
  }));

it('counts done of planned when the fichas have days', () => {
  render(<WeekCard days={week([{ routineName: 'A', done: true }, {}, { routineName: 'B' }])} />);
  expect(screen.getByText('1 de 2 treinos')).toBeTruthy();
});

it('says how many were done when no ficha has a day, instead of "1 de 1"', () => {
  render(<WeekCard days={week([{ done: true }, { done: true }])} />);
  expect(screen.getByText('2 treinos feitos')).toBeTruthy();
});

it('says no day is planned instead of "0 de 0"', () => {
  render(<WeekCard days={week()} />);
  expect(screen.getByText('Nenhum dia marcado')).toBeTruthy();
});
