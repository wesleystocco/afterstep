import { explain, formatSuggestion, INCREMENT_KG, stepFor, suggestNext, type PerfSet, type Target } from './rules';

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

describe('suggestNext: reduce', () => {
  const short = [s(60, 8, 1), s(60, 7, 0), s(60, 6, 0), s(60, 6, 0)];
  it('cuts about 10% when the last two times fell below the minimum with nothing left', () => {
    expect(suggestNext(short, target, { previous: short })).toEqual({ load: 55, reps: 8, reason: 'reduce' });
  });
  it('treats an unknown reserve as nothing left', () => {
    const noRir = [s(60, 6, null), s(60, 6, null)];
    expect(suggestNext(noRir, target, { previous: noRir })?.reason).toBe('reduce');
  });
  it('only keeps after one bad session', () => {
    expect(suggestNext(short, target)?.reason).toBe('keep');
    expect(suggestNext(short, target, { previous: null })?.reason).toBe('keep');
    expect(suggestNext(short, target, { previous: [s(60, 9, 2), s(60, 8, 2)] })?.reason).toBe('keep');
  });
  it('keeps when the missed reps still had reserve', () => {
    const withReserve = [s(60, 6, 2), s(60, 6, 2)];
    expect(suggestNext(withReserve, target, { previous: withReserve })?.reason).toBe('keep');
  });
  it('always lowers the load and never below zero', () => {
    const light = [s(2.5, 5, 0)];
    expect(suggestNext(light, target, { previous: light })?.load).toBe(0);
    const zero = [s(0, 5, 0)];
    expect(suggestNext(zero, target, { previous: zero })?.reason).toBe('keep');
  });
  it('explains why and asks for technique', () => {
    const sug = suggestNext(short, target, { previous: short })!;
    expect(explain(sug, short)).toBe('Nas duas últimas vezes ficou abaixo de 8 repetições. Baixe para 55 kg e capriche na técnica.');
  });
});

describe('stepFor', () => {
  it('uses 2.5 kg for bars, machines, cables and unknown equipment', () => {
    for (const e of ['Barra', 'Máquina', 'Cabo', null, 'Outro']) expect(stepFor(e)).toBe(2.5);
  });
  it('uses 1 kg for dumbbells and no load for bodyweight', () => {
    expect(stepFor('Halteres')).toBe(1);
    expect(stepFor('Halter')).toBe(1);
    expect(stepFor('Peso do corpo')).toBe(0);
  });
});

describe('suggestNext by equipment', () => {
  const top = [s(12, 10, 2), s(12, 10, 2), s(12, 10, 2), s(12, 10, 2)];
  it('adds 1 kg on dumbbells', () => {
    expect(suggestNext(top, target, { equipment: 'Halteres' })).toEqual({ load: 13, reps: 8, reason: 'progress' });
  });
  it('lowers dumbbells by about 10% in 1 kg steps', () => {
    const short = [s(20, 6, 0)];
    expect(suggestNext(short, target, { previous: short, equipment: 'Halteres' })?.load).toBe(18);
  });

  describe('bodyweight', () => {
    const bw = { equipment: 'Peso do corpo' };
    it('adds one rep when every set reached the minimum with reserve', () => {
      expect(suggestNext([s(0, 10, 2), s(0, 9, 3)], target, bw)).toEqual({ load: 0, reps: 10, reason: 'progress' });
    });
    it('stops adding reps at the top plus 4 and asks for a harder version', () => {
      expect(suggestNext([s(0, 13, 2), s(0, 13, 2)], target, bw)).toEqual({ load: 0, reps: 14, reason: 'progress' });
      expect(suggestNext([s(0, 14, 2), s(0, 15, 2)], target, bw)).toEqual({ load: 0, reps: 14, reason: 'harder' });
    });
    it('keeps the reps when there was no reserve', () => {
      expect(suggestNext([s(0, 9, 0), s(0, 8, 1)], target, bw)).toEqual({ load: 0, reps: 9, reason: 'keep' });
    });
  });
});

describe('explain without load', () => {
  it('talks about reps only', () => {
    const last = [s(0, 10, 2), s(0, 9, 3)];
    expect(explain(suggestNext(last, target, { equipment: 'Peso do corpo' })!, last)).toBe('Você fez 9 repetições com 2 de sobra. Que tal 10 na próxima?');
    expect(explain({ load: 0, reps: 9, reason: 'keep' }, last)).toBe('Busque 9 repetições.');
    expect(explain({ load: 0, reps: 14, reason: 'harder' }, [s(0, 15, 2)])).toBe('Você já faz 15 repetições com folga. Hora de uma versão mais difícil.');
  });
});

describe('formatSuggestion', () => {
  it('shows load and reps, or only reps without load', () => {
    expect(formatSuggestion({ load: 62.5, reps: 8, reason: 'progress' })).toBe('62,5 kg × 8');
    expect(formatSuggestion({ load: 0, reps: 11, reason: 'progress' })).toBe('11 repetições');
  });
});

describe('suggestNext: reduce gives the new load two tries', () => {
  it('keeps the lowered load after one bad session at it', () => {
    expect(suggestNext([s(55, 6, 0)], target, { previous: [s(60, 6, 0)] })?.reason).toBe('keep');
  });
  it('lowers again after two bad sessions at the same load', () => {
    expect(suggestNext([s(55, 6, 0)], target, { previous: [s(55, 6, 0)] })).toEqual({ load: 50, reps: 8, reason: 'reduce' });
  });
});

describe('explain a first load', () => {
  it('says the load comes from body weight', () => {
    expect(explain({ load: 25, reps: 8, reason: 'start', bodyKg: 67 }, [])).toBe('Primeira vez: comece com 25 kg × 8, um ponto de partida pelo seu peso (67 kg). Se sobrar fôlego, a próxima sugestão sobe.');
  });
});

describe('suggestNext after a break', () => {
  const t: Target = { sets: 3, repsMin: 8, repsMax: 12 };
  const strong: PerfSet[] = [{ load: 60, reps: 12, rir: 2 }, { load: 60, reps: 12, rir: 2 }, { load: 60, reps: 12, rir: 2 }];

  it('comes back about 10% lighter after 14 days or more', () => {
    expect(suggestNext(strong, t, { daysSince: 13 })?.reason).toBe('progress');
    expect(suggestNext(strong, t, { daysSince: 14 })).toMatchObject({ load: 55, reps: 8, reason: 'return', daysAway: 14 });
  });
  it('keeps the reps at the bottom of the range for body weight', () => {
    expect(suggestNext([{ load: 0, reps: 15, rir: 2 }], t, { daysSince: 30, equipment: 'peso do corpo' }))
      .toMatchObject({ load: 0, reps: 8, reason: 'return' });
  });
  it('explains how long it has been', () => {
    expect(explain({ load: 55, reps: 8, reason: 'return', daysAway: 21 }, strong))
      .toBe('Faz 3 semanas desde a última vez. Volte com 55 kg × 8 e suba de novo nas próximas.');
    expect(explain({ load: 0, reps: 8, reason: 'return', daysAway: 16 }, strong))
      .toBe('Faz 2 semanas desde a última vez. Volte com 8 repetições e suba de novo nas próximas.');
  });
});
