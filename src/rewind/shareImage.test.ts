import type { Rewind } from './rewind';
import { shareCardStats } from './shareImage';

const d: Rewind = {
  year: 2026, month: 11, workouts: 12, previousWorkouts: 9, minutes: 640, reps: 2480, volumeKg: 48250,
  favorite: { name: 'Supino reto', sets: 24 }, split: { upper: 60, lower: 30, core: 10 }, focus: 'upper',
  topMuscle: { name: 'Peito', sets: 22 }, bestDay: 4, records: 5, biggestJump: null,
};

describe('shareCardStats', () => {
  it('lists the month in four numbers, records when there are any', () => {
    expect(shareCardStats(d)).toEqual([
      { value: '12', label: 'treinos' }, { value: '640', label: 'minutos' },
      { value: '2.480', label: 'repetições' }, { value: '5', label: 'recordes' },
    ]);
  });
  it('shows the kilos instead when no record was beaten', () => {
    expect(shareCardStats({ ...d, records: 0 })[3]).toEqual({ value: '48.250', label: 'kg levantados' });
  });
});
