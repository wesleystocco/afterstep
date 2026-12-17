import { achievements } from './achievements';
import type { SessionData } from './stats';

const s = (day: string, load = 40, ex = 'e1'): SessionData => ({ id: day + ex, startedAt: new Date(`${day}T10:00:00`), sets: [{ exerciseId: ex, load, reps: 8 }] });
const done = (list: ReturnType<typeof achievements>) => list.filter((b) => b.done).map((b) => b.id);

describe('achievements', () => {
  it('has every badge locked before the first workout, with the body one only when the weight is known', () => {
    expect(done(achievements([], null))).toEqual([]);
    expect(achievements([], null).some((b) => b.id === 'peso-do-corpo')).toBe(false);
    expect(achievements([], 70).some((b) => b.id === 'peso-do-corpo')).toBe(true);
  });
  it('unlocks the first workout, a first record and four weeks in a row', () => {
    const list = [s('2026-11-02'), s('2026-11-09', 42.5), s('2026-11-16'), s('2026-11-23')];
    expect(done(achievements(list, null))).toEqual(['primeiro-treino', 'quatro-semanas', 'primeiro-recorde']);
  });
  it('shows progress on the counters', () => {
    const ten = achievements(Array.from({ length: 3 }, (_, i) => s(`2026-11-0${i + 1}`)), null).find((b) => b.id === 'treinos-10')!;
    expect(ten).toMatchObject({ done: false, progress: '3 de 10' });
  });
  it('unlocks lifting your own body weight', () => {
    expect(done(achievements([s('2026-11-02', 70)], 70))).toContain('peso-do-corpo');
    expect(done(achievements([s('2026-11-02', 69)], 70))).not.toContain('peso-do-corpo');
  });
});
