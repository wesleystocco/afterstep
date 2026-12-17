import { db, resetLocalData, setMeta } from '../db/local';
import {
  consistency, deltaText, exerciseOptions, listText, loadEvolutionData, loadSummary, maxLoadSeries, periodStart, records, weeklySets, weightSeries,
  type SessionData, relativeText,
} from './stats';

// Quarta, 16 de dezembro de 2026, 10h
const NOW = new Date(2026, 11, 16, 10, 0);
const day = (d: number, m = 11) => new Date(2026, m, d, 19, 0);
const s = (id: string, at: Date, sets: Array<[string, number, number]>): SessionData => ({
  id, startedAt: at, sets: sets.map(([exerciseId, load, reps]) => ({ exerciseId, load, reps })),
});

const HISTORY: SessionData[] = [
  s('a', day(18, 10), [['sup', 60, 10], ['sup', 60, 9], ['rem', 50, 10]]),
  s('b', day(2), [['sup', 62.5, 8], ['rem', 50, 12]]),
  s('c', day(9), [['sup', 62.5, 10]]),
  s('d', day(14), [['sup', 65, 8], ['sup', 60, 10], ['rem', 55, 8], ['ag', 80, 10]]),
  s('e', day(15), [['ag', 80, 12]]),
];

describe('periodStart', () => {
  it('goes back 4 weeks, 3 months or 1 year, and Tudo has no start', () => {
    expect(periodStart('4w', NOW)).toEqual(new Date(2026, 10, 19)); // 28 dias contando hoje
    expect(periodStart('3m', NOW)).toEqual(new Date(2026, 8, 16));
    expect(periodStart('1y', NOW)).toEqual(new Date(2025, 11, 16));
    expect(periodStart('all', NOW)).toBeNull();
  });
});

describe('exerciseOptions', () => {
  it('lists trained exercises, most frequent first, with names', () => {
    const names = { sup: 'Supino reto', rem: 'Remada curvada', ag: 'Agachamento' };
    expect(exerciseOptions(HISTORY, names)).toEqual([
      { id: 'sup', name: 'Supino reto', sessions: 4 },
      { id: 'rem', name: 'Remada curvada', sessions: 3 },
      { id: 'ag', name: 'Agachamento', sessions: 2 },
    ]);
  });
});

describe('maxLoadSeries and loadSummary', () => {
  it('takes the heaviest set of each session, oldest first, inside the period', () => {
    expect(maxLoadSeries(HISTORY, 'sup', null).map((p) => p.load)).toEqual([60, 62.5, 62.5, 65]);
    expect(maxLoadSeries(HISTORY, 'sup', new Date(2026, 11, 1)).map((p) => p.load)).toEqual([62.5, 62.5, 65]);
    expect(maxLoadSeries(HISTORY, 'nada', null)).toEqual([]);
  });

  it('summarises the current max and the change over the weeks shown', () => {
    expect(loadSummary(maxLoadSeries(HISTORY, 'sup', null))).toEqual({ current: 65, delta: 5, days: 26, points: 4 });
    expect(loadSummary([])).toBeNull();
    expect(loadSummary([{ date: day(1), load: 40 }])).toEqual({ current: 40, delta: 0, days: 0, points: 1 });
  });
});

describe('deltaText', () => {
  it('says first record only with a single point, and counts days under two weeks', () => {
    expect(deltaText({ current: 40, delta: 0, days: 0, points: 1 })).toBe('primeiro registro');
    expect(deltaText({ current: 65, delta: 5, days: 26, points: 4 })).toBe('+5 kg em 4 semanas');
    expect(deltaText({ current: 70, delta: 0, days: 3, points: 3 })).toBe('mesma carga em 3 dias');
    expect(deltaText({ current: 60, delta: -2.5, days: 1, points: 2 })).toBe('−2,5 kg em 1 dia');
    expect(deltaText({ current: 60, delta: 2.5, days: 0, points: 2 })).toBe('+2,5 kg no mesmo dia');
    expect(deltaText({ current: 60, delta: 2.5, days: 7, points: 2 })).toBe('+2,5 kg em 7 dias');
  });
});

describe('listText', () => {
  it('joins names the Portuguese way', () => {
    expect(listText(['A'])).toBe('A');
    expect(listText(['A', 'B'])).toBe('A e B');
    expect(listText(['A', 'B', 'C'])).toBe('A, B e C');
  });

  it('shows at most three names and counts the rest, so a big week fits the tile', () => {
    expect(listText(['A', 'B', 'C', 'D'], 3)).toBe('A, B, C e mais 1');
    expect(listText(['A', 'B', 'C', 'D', 'E'], 3)).toBe('A, B, C e mais 2');
    expect(listText(['A', 'B', 'C'], 3)).toBe('A, B e C');
  });
});

describe('weeklySets', () => {
  it('counts sets per Monday-to-Sunday week, oldest to this week', () => {
    // semanas: 9–15 nov, 16–22 nov, 23–29 nov, 30 nov–6 dez, 7–13 dez, 14–20 dez
    expect(weeklySets(HISTORY, NOW, 6)).toEqual([0, 3, 0, 2, 1, 5]);
  });
});

describe('records', () => {
  it('counts exercises that beat their previous best this week', () => {
    // esta semana: sup 65 > 62,5 (recorde); rem 55 > 50 (recorde); ag 80 é a primeira vez (não conta), e 80 de novo não bate
    expect(records(HISTORY, NOW, { sup: 'Supino reto', rem: 'Remada curvada', ag: 'Agachamento' }))
      .toEqual({ count: 2, names: ['Supino reto', 'Remada curvada'] });
  });
  it('is zero without history', () => {
    expect(records([], NOW, {})).toEqual({ count: 0, names: [] });
  });
});

describe('consistency', () => {
  it('counts workouts in the period and marks the trained days of the last 4 weeks', () => {
    const c = consistency(HISTORY, periodStart('4w', NOW), NOW);
    expect(c.count).toBe(4); // 18 nov fica de fora
    expect(c.days).toHaveLength(28);
    expect(c.days.filter(Boolean)).toHaveLength(4);
    expect(c.days[27]).toBe(false); // hoje
    expect(c.days[26]).toBe(true); // ontem, 15 dez
  });

  describe('weight evolution', () => {
    const measurement = (measured_on: string, weight_kg: number, deleted_at: string | null = null) => ({
      id: `${measured_on}-${weight_kg}`, user_id: 'u1', updated_at: `${measured_on}T12:00:00.000Z`, deleted_at, server_seq: null, dirty: 0 as const,
      measured_on, weight_kg, source: 'Manual' as const, body_fat_pct: null, waist_cm: null, arm_cm: null, thigh_cm: null,
    });

    it('orders measurements, filters by period, and excludes deleted rows', () => {
      const data = [
        measurement('2026-12-10', 72.1),
        measurement('2026-11-01', 73),
        measurement('2026-12-15', 71.8),
        measurement('2026-12-16', 75, '2026-12-17T00:00:00Z'),
      ];
      expect(weightSeries(data, new Date(2026, 11, 1))).toEqual([
        { measuredOn: '2026-12-10', weightKg: 72.1 },
        { measuredOn: '2026-12-15', weightKg: 71.8 },
      ]);
      expect(weightSeries(data, null)).toHaveLength(3);
    });
  });
  it('counts all workouts when the period is Tudo', () => {
    expect(consistency(HISTORY, null, NOW).count).toBe(5);
  });
});

describe('loadEvolutionData', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
  });

  it('reads only finished, not deleted sessions and their live sets', async () => {
    const base = { user_id: 'u1', routine_id: null, routine_name: 'A', ended_at: null, rating: null, updated_at: '', server_seq: null, dirty: 0 as const };
    await db.workout_sessions.bulkPut([
      { ...base, id: 's1', status: 'finished', started_at: day(10).toISOString(), deleted_at: null },
      { ...base, id: 's2', status: 'active', started_at: day(11).toISOString(), deleted_at: null },
      { ...base, id: 's3', status: 'finished', started_at: day(12).toISOString(), deleted_at: '2026-12-12T20:00:00.000Z' },
    ]);
    const log = (id: string, session: string, load: number, deleted: string | null = null) => ({
      id, user_id: 'u1', session_id: session, exercise_id: 'sup', set_index: 0, load_kg: load, reps: 8, rir: null,
      done_at: '', updated_at: '', deleted_at: deleted, server_seq: null, dirty: 0 as const,
    });
    await db.set_logs.bulkPut([log('l1', 's1', 60), log('l2', 's1', 99, '2026-12-10T20:00:00.000Z'), log('l3', 's2', 70), log('l4', 's3', 80)]);
    const data = await loadEvolutionData();
    expect(data.map((x) => x.id)).toEqual(['s1']);
    expect(data[0].sets).toEqual([{ exerciseId: 'sup', load: 60, reps: 8 }]);
  });
});

describe('weightDeltaText', () => {
  const p = (measuredOn: string, weightKg: number) => ({ measuredOn, weightKg });
  it('says how much the weight changed in the period, without judging it', async () => {
    const { weightDeltaText } = await import('./stats');
    expect(weightDeltaText([p('2026-11-19', 78.4), p('2026-12-17', 76.7)])).toBe('−1,7 kg em 4 semanas');
    expect(weightDeltaText([p('2026-12-10', 76.2), p('2026-12-15', 76.7)])).toBe('+0,5 kg em 5 dias');
    expect(weightDeltaText([p('2026-12-10', 76.7), p('2026-12-17', 76.7)])).toBe('mesmo peso em 7 dias');
    expect(weightDeltaText([p('2026-12-17', 76.7)])).toBe('primeiro registro');
  });
});

describe('relativeText', () => {
  it('puts the load as a multiple of body weight, one decimal', () => {
    expect(relativeText(65, 72)).toBe('0,9× o seu peso');
    expect(relativeText(100, 80)).toBe('1,3× o seu peso');
  });
  it('says nothing for light loads or without a weight', () => {
    expect(relativeText(10, 70)).toBeNull();
    expect(relativeText(60, null)).toBeNull();
  });
});
