import type { SetLog } from '../db/types';
import { computeSummary, detectPRs } from './summary';

const set = (exercise_id: string, load_kg: number, reps: number): SetLog => ({
  id: `${exercise_id}-${load_kg}-${reps}-${Math.random()}`, user_id: 'u1', session_id: 's', exercise_id, set_index: 0,
  load_kg, reps, rir: null, done_at: '2026-01-01T10:00:00.000Z', updated_at: '', deleted_at: null, server_seq: null, dirty: 0,
});

describe('computeSummary', () => {
  it('sums volume, counts sets and rounds the duration in minutes', () => {
    const sets = [set('a', 60, 10), set('a', 60, 10), set('a', 65, 8)];
    const res = computeSummary(sets, '2026-01-01T10:00:00.000Z', '2026-01-01T10:52:10.000Z');
    expect(res).toEqual({ volumeKg: 1720, setsDone: 3, durationMin: 52 });
  });
  it('adds body weight to body-weight exercises when it is known', () => {
    const res = computeSummary([set('fx', 0, 10)], '2026-01-01T10:00:00.000Z', '2026-01-01T10:10:00.000Z', { slugOf: () => 'flexao', bodyKg: 70 });
    expect(res.volumeKg).toBeCloseTo(448);
  });
  it('handles a session with no sets', () => {
    expect(computeSummary([], '2026-01-01T10:00:00.000Z', '2026-01-01T10:00:00.000Z')).toEqual({
      volumeKg: 0, setsDone: 0, durationMin: 0,
    });
  });
});

describe('detectPRs', () => {
  it('flags a higher load than any previous set', () => {
    expect(detectPRs([set('a', 65, 8), set('a', 60, 10)], [set('a', 60, 10)])).toEqual([
      { exerciseId: 'a', load: 65, reps: 8 },
    ]);
  });
  it('flags more reps at the same top load', () => {
    expect(detectPRs([set('a', 60, 11)], [set('a', 60, 10)])).toHaveLength(1);
  });
  it('does not flag equal performance', () => {
    expect(detectPRs([set('a', 60, 10)], [set('a', 60, 10)])).toEqual([]);
  });
  it('does not flag an exercise with no history', () => {
    expect(detectPRs([set('a', 60, 10)], [set('b', 100, 5)])).toEqual([]);
  });
});
