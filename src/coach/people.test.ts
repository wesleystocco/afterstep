import { cardioPlan } from './cardio';
import { buildPlan, type PlanInput } from './plan';
import { loadFactor } from './startLoad';
import { library } from './testLibrary';

const muscleOf = new Map(library.map((e) => [e.slug, e.muscle_group]));
const LOWER = new Set(['Pernas', 'Posterior', 'Glúteos', 'Panturrilha']);
const UPPER = new Set(['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps']);
const base: PlanInput = { goal: 'hipertrofia', days: 3, minutes: 60, place: 'academia', bodyType: 'normal', heightCm: null, weightKg: 70 };
const plan = (p: Partial<PlanInput> = {}) => buildPlan({ ...base, ...p }, library);
const count = (r: ReturnType<typeof plan>, set: Set<string>) =>
  r.routines.flatMap((x) => x.exercises).filter((e) => set.has(muscleOf.get(e.slug) ?? '')).length;

describe('focus', () => {
  it('lower-body focus puts more leg and glute work in the week than upper-body focus', () => {
    const lower = plan({ focus: 'inferiores' });
    const upper = plan({ focus: 'superiores' });
    expect(count(lower, LOWER)).toBeGreaterThan(count(lower, UPPER));
    expect(count(upper, UPPER)).toBeGreaterThan(count(upper, LOWER));
    expect(lower.reasons.join(' ')).toMatch(/Foco em inferiores/);
  });

  it('balanced focus keeps the plan as it was', () => {
    expect(plan({ focus: 'equilibrado' }).routines).toEqual(plan().routines);
  });

  it('every day count still builds sessions with exercises for every focus', () => {
    for (const days of [2, 3, 4, 5, 6]) for (const focus of ['inferiores', 'superiores', 'equilibrado'] as const) {
      const r = plan({ days, focus });
      expect(r.routines).toHaveLength(days);
      for (const s of r.routines) expect(s.exercises.length).toBeGreaterThan(2);
    }
  });
});

describe('sex', () => {
  it('women get two more reps and 15 s less rest, and the reason says why', () => {
    const man = plan({ sex: 'masculino' }).routines[0].exercises[0];
    const woman = plan({ sex: 'feminino' }).routines[0].exercises[0];
    expect(woman.repsMin).toBe(man.repsMin + 2);
    expect(woman.restSeconds).toBe(man.restSeconds - 15);
    expect(plan({ sex: 'feminino' }).reasons.join(' ')).toMatch(/recuperam mais rápido entre séries/);
  });

  it('women start lighter than men of the same weight, and proportionally lighter on the upper body', () => {
    const first = (sex: 'feminino' | 'masculino') => {
      const t = plan({ sex }).reasons.find((r) => r.startsWith('Pelo seu peso')) ?? '';
      return Number(/: [^\d]+ (\d+(?:,\d+)?) kg/.exec(t)?.[1]?.replace(',', '.') ?? 'NaN');
    };
    expect(first('feminino')).toBeLessThan(first('masculino'));
    expect(loadFactor({ muscle: 'Peito', sex: 'feminino' })).toBeLessThan(loadFactor({ muscle: 'Pernas', sex: 'feminino' }));
    expect(loadFactor({ muscle: 'Peito', sex: 'masculino' })).toBe(1);
  });

  it('strength goal keeps its low reps for women too', () => {
    expect(plan({ goal: 'forca', sex: 'feminino' }).routines[0].exercises[0].repsMin).toBe(4);
  });
});

describe('age', () => {
  it('under 18: no heavy sets, 10 to 15 reps', () => {
    const r = plan({ age: 15, secondary: 'forca' });
    const first = r.routines[0].exercises[0];
    expect([first.repsMin, first.repsMax]).toEqual([10, 15]);
    expect(r.reasons.join(' ')).toMatch(/Menos de 18 anos/);
  });

  it('from 40: 15 s more rest on the big exercises', () => {
    const young = plan({ age: 30 }).routines[0].exercises[0];
    const older = plan({ age: 45 }).routines[0].exercises[0];
    expect(older.restSeconds).toBe(young.restSeconds + 15);
  });

  it('from 60: at most 3 sets, at least 10 reps, more rest and machines first', () => {
    const r = plan({ age: 65 });
    const all = r.routines.flatMap((x) => x.exercises);
    expect(Math.max(...all.map((e) => e.sets))).toBeLessThanOrEqual(3);
    expect(Math.min(...all.map((e) => e.repsMin))).toBeGreaterThanOrEqual(10);
    expect(r.routines[0].exercises.some((e) => ['supino-maquina', 'leg-press', 'puxada-frontal'].includes(e.slug))).toBe(true);
    expect(r.reasons.join(' ')).toMatch(/60 anos ou mais/);
  });
});

describe('fitness', () => {
  it('starting out: one exercise less and at most 3 sets', () => {
    const normal = plan({ fitness: 'medio' }).routines[0];
    const start = plan({ fitness: 'baixo' }).routines[0];
    expect(start.exercises.length).toBe(normal.exercises.length - 1);
    expect(Math.max(...start.exercises.map((e) => e.sets))).toBe(3);
  });

  it('a young person starting out gets less volume than an active 35-year-old', () => {
    const young = plan({ age: 20, fitness: 'baixo' }).routines[0];
    const adult = plan({ age: 35, fitness: 'alto' }).routines[0];
    const volume = (r: typeof young) => r.exercises.reduce((s, e) => s + e.sets, 0);
    expect(volume(young)).toBeLessThan(volume(adult));
  });
});

describe('cardio with habits', () => {
  const week = (p: Parameters<typeof cardioPlan>[0]) => cardioPlan(p).minutesPerWeek;
  it('smoking or frequent alcohol start the aerobic lighter, and the reason says it grows', () => {
    const plain = week({ goal: 'saude', days: 3 });
    expect(week({ goal: 'saude', days: 3, easyStart: { smoker: true } })).toBeLessThan(plain);
    expect(week({ goal: 'saude', days: 3, easyStart: { alcohol: 'frequente' } })).toBeLessThan(plain);
    expect(cardioPlan({ goal: 'saude', days: 3, easyStart: { smoker: true } }).reasons.join(' ')).toMatch(/sobe aos poucos/);
  });

  it('starting out or 60+ also start lighter; occasional drinking does not', () => {
    const plain = week({ goal: 'saude', days: 3 });
    expect(week({ goal: 'saude', days: 3, easyStart: { fitness: 'baixo' } })).toBeLessThan(plain);
    expect(week({ goal: 'saude', days: 3, easyStart: { age: 62 } })).toBeLessThan(plain);
    expect(week({ goal: 'saude', days: 3, easyStart: { alcohol: 'as_vezes' } })).toBe(plain);
  });
});
