import { explain, INCREMENT_KG, suggestNext, type PerfSet, type Target } from './rules';

const target: Target = { sets: 4, repsMin: 8, repsMax: 10 };
const s = (load: number, reps: number, rir: number | null): PerfSet => ({ load, reps, rir });

describe('suggestNext', () => {
  it('has a provisional 2.5 kg increment', () => {
    expect(INCREMENT_KG).toBe(2.5);
  });

  it('adds load and resets reps when every set hit the top of the range with 2+ in reserve', () => {
    const last = [s(60, 10, 2), s(60, 10, 2), s(60, 10, 2), s(60, 10, 3)];
    expect(suggestNext(last, target)).toEqual({ load: 62.5, reps: 8, reason: 'progress' });
  });

  it('keeps the load when one set had less than 2 in reserve', () => {
    const last = [s(60, 10, 2), s(60, 10, 2), s(60, 10, 1), s(60, 10, 3)];
    expect(suggestNext(last, target)).toEqual({ load: 60, reps: 10, reason: 'keep' });
  });

  it('progresses when reserve was not recorded', () => {
    const last = [s(60, 10, null), s(60, 10, null), s(60, 10, null), s(60, 10, null)];
    expect(suggestNext(last, target)?.reason).toBe('progress');
  });

  it('keeps the load when fewer sets than planned were done', () => {
    const last = [s(60, 10, 3), s(60, 10, 3), s(60, 10, 3)];
    expect(suggestNext(last, target)).toEqual({ load: 60, reps: 10, reason: 'keep' });
  });

  it('asks for one more rep than the weakest set, inside the range', () => {
    const last = [s(60, 8, 1), s(60, 9, 1), s(60, 8, 0), s(60, 8, 0)];
    expect(suggestNext(last, target)).toEqual({ load: 60, reps: 9, reason: 'keep' });
    const low = [s(60, 5, 0), s(60, 5, 0), s(60, 5, 0), s(60, 5, 0)];
    expect(suggestNext(low, target)?.reps).toBe(8);
  });

  it('gives no suggestion without history', () => {
    expect(suggestNext(null, target)).toBeNull();
    expect(suggestNext([], target)).toBeNull();
  });
});

describe('explain', () => {
  it('describes a progression with the reserve and the new load', () => {
    const last = [s(60, 10, 2), s(60, 10, 2), s(60, 10, 2), s(60, 10, 2)];
    const text = explain(suggestNext(last, target)!, last);
    expect(text).toBe('Você fez 60 kg × 10 com 2 de sobra. Que tal subir para 62,5 kg × 8?');
  });
  it('omits the reserve when it is unknown', () => {
    const last = [s(60, 10, null), s(60, 10, null), s(60, 10, null), s(60, 10, null)];
    expect(explain(suggestNext(last, target)!, last)).not.toContain('de sobra');
  });
  it('tells the person to hold the load', () => {
    const last = [s(60, 8, 1), s(60, 9, 1), s(60, 8, 0), s(60, 8, 0)];
    expect(explain(suggestNext(last, target)!, last)).toBe('Mantenha 60 kg e busque 9 repetições.');
  });
});
