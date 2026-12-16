import { db, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import type { Exercise } from '../db/types';
import { applyPlan, buildPlan, type PlanInput } from './plan';

const LIB: Array<[string, string, string]> = [
  ['supino-reto', 'Peito', 'Barra'], ['supino-inclinado', 'Peito', 'Halteres'], ['supino-maquina', 'Peito', 'Máquina'],
  ['crucifixo', 'Peito', 'Halteres'], ['crossover', 'Peito', 'Cabo'], ['flexao', 'Peito', 'Peso do corpo'],
  ['remada-curvada', 'Costas', 'Barra'], ['puxada-frontal', 'Costas', 'Máquina'], ['remada-baixa', 'Costas', 'Cabo'],
  ['remada-unilateral', 'Costas', 'Halter'], ['barra-fixa', 'Costas', 'Peso do corpo'],
  ['desenvolvimento', 'Ombros', 'Halteres'], ['elevacao-lateral', 'Ombros', 'Halteres'], ['elevacao-frontal', 'Ombros', 'Halteres'],
  ['face-pull', 'Ombros', 'Cabo'], ['rosca-direta', 'Bíceps', 'Barra'], ['rosca-martelo', 'Bíceps', 'Halteres'],
  ['triceps-corda', 'Tríceps', 'Cabo'], ['triceps-testa', 'Tríceps', 'Barra'], ['mergulho-banco', 'Tríceps', 'Peso do corpo'],
  ['agachamento-livre', 'Pernas', 'Barra'], ['agachamento-bulgaro', 'Pernas', 'Halteres'], ['leg-press', 'Pernas', 'Máquina'],
  ['stiff', 'Posterior', 'Barra'], ['cadeira-extensora', 'Pernas', 'Máquina'], ['mesa-flexora', 'Posterior', 'Máquina'],
  ['cadeira-abdutora', 'Glúteos', 'Máquina'], ['afundo', 'Pernas', 'Halteres'], ['elevacao-pelvica', 'Glúteos', 'Barra'],
  ['panturrilha-em-pe', 'Panturrilha', 'Máquina'], ['panturrilha-sentado', 'Panturrilha', 'Máquina'],
  ['abdominal', 'Core', 'Peso do corpo'], ['prancha', 'Core', 'Peso do corpo'],
];
const library: Exercise[] = LIB.map(([slug, muscle_group, equipment], i) => ({
  id: `x-${slug}`, slug, name: slug, muscle_group, equipment, updated_at: '', deleted_at: null, server_seq: i + 1,
}));
const bySlug = new Map(library.map((e) => [e.slug, e]));

const base: PlanInput = { goal: 'hipertrofia', days: 3, minutes: 45, place: 'academia', bodyType: 'normal', heightCm: null, weightKg: null };
const plan = (p: Partial<PlanInput> = {}) => buildPlan({ ...base, ...p }, library);

describe('buildPlan', () => {
  it('splits the week by days and places them on fixed weekdays', () => {
    const names = (d: number) => plan({ days: d }).routines.map((r) => r.name);
    expect(names(2)).toEqual(['Corpo todo A', 'Corpo todo B']);
    expect(names(3)).toEqual(['Corpo todo A', 'Corpo todo B', 'Corpo todo C']);
    expect(names(4)).toEqual(['Superior A', 'Inferior A', 'Superior B', 'Inferior B']);
    expect(names(5)).toEqual(['Superior', 'Inferior', 'Empurrar', 'Puxar', 'Pernas']);
    expect(names(6)).toEqual(['Empurrar A', 'Puxar A', 'Pernas A', 'Empurrar B', 'Puxar B', 'Pernas B']);
    expect(plan({ days: 2 }).routines.map((r) => r.dayOfWeek)).toEqual([2, 5]);
    expect(plan({ days: 3 }).routines.map((r) => r.dayOfWeek)).toEqual([1, 3, 5]);
    expect(plan({ days: 4 }).routines.map((r) => r.dayOfWeek)).toEqual([1, 2, 4, 5]);
    expect(plan({ days: 6 }).routines.map((r) => r.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('fits the number of exercises to the time available', () => {
    const count = (m: number) => plan({ minutes: m }).routines[0].exercises.length;
    expect([count(30), count(45), count(60), count(75)]).toEqual([4, 5, 6, 7]);
  });

  it('never repeats an exercise inside one routine, at home with six days', () => {
    for (const r of plan({ days: 6, place: 'casa', minutes: 75 }).routines) {
      const slugs = r.exercises.map((e) => e.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('at home uses only bodyweight and dumbbells', () => {
    for (const r of plan({ place: 'casa', days: 4, minutes: 60 }).routines) {
      for (const e of r.exercises) expect(['Peso do corpo', 'Halteres', 'Halter']).toContain(bySlug.get(e.slug)!.equipment);
      expect(r.exercises.length).toBeGreaterThan(0);
    }
    expect(plan({ place: 'casa' }).reasons.join(' ')).toContain('peso do corpo e halteres');
  });

  it('uses the goal rep range and explains it', () => {
    const r = plan({ goal: 'forca' });
    expect(r.routines[0].exercises[0]).toMatchObject({ repsMin: 4, repsMax: 6 });
    expect(r.reasons.join(' ')).toContain('4 a 6 repetições');
  });

  it('body with fat accumulation: more reps, shorter rest and a core finisher', () => {
    const normal = plan().routines[0];
    const r = plan({ bodyType: 'gordura' });
    const first = r.routines[0].exercises[0];
    expect(first.repsMin).toBe(normal.exercises[0].repsMin + 2);
    expect(first.restSeconds).toBe(normal.exercises[0].restSeconds - 15);
    for (const routine of r.routines) expect(bySlug.get(routine.exercises.at(-1)!.slug)!.muscle_group).toBe('Core');
    expect(r.reasons.some((t) => t.startsWith('Físico com gordura acumulada'))).toBe(true);
  });

  it('height and weight with BMI of 30 or more adjust like fat accumulation', () => {
    const r = plan({ bodyType: null, heightCm: 170, weightKg: 92 });
    expect(r.routines[0].exercises[0].repsMin).toBe(plan().routines[0].exercises[0].repsMin + 2);
    expect(r.reasons.some((t) => t.startsWith('Pela altura e peso'))).toBe(true);
  });

  it('defined or athletic body: one more set on the first two exercises', () => {
    const normal = plan().routines[0].exercises;
    const r = plan({ bodyType: 'atletico' }).routines[0].exercises;
    expect(r[0].sets).toBe(normal[0].sets + 1);
    expect(r[1].sets).toBe(normal[1].sets + 1);
    expect(r[2].sets).toBe(normal[2].sets);
  });

  it('skips muscles the library does not have instead of failing', () => {
    const small = library.filter((e) => e.muscle_group !== 'Posterior');
    const r = buildPlan({ ...base, days: 4 }, small);
    expect(r.routines.every((x) => x.exercises.every((e) => e.slug !== 'stiff'))).toBe(true);
    expect(r.routines[1].exercises.length).toBeGreaterThan(0);
  });

  it('never words the plan as AI or a health promise', () => {
    const text = plan({ bodyType: 'gordura' }).reasons.join(' ').toLowerCase();
    for (const banned of ['ia ', 'inteligência', 'neural', 'queima', 'emagre']) expect(text).not.toContain(banned);
  });
});

describe('applyPlan', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await db.exercises.bulkPut(library);
  });

  it('replaces only the rule-built routines and keeps the ones made by hand', async () => {
    await saveRow('routines', { id: 'old', name: 'Upper A', day_of_week: 2, origin: 'regras', position: 0 });
    await saveRow('routine_exercises', { id: 'old-1', routine_id: 'old', exercise_id: 'x-supino-reto', position: 0, sets: 3, reps_min: 8, reps_max: 10, rest_seconds: 90 });
    await saveRow('routines', { id: 'mine', name: 'Minha ficha', day_of_week: null, origin: 'manual', position: 1 });
    await applyPlan(plan({ days: 2 }).routines);
    const live = (await db.routines.toArray()).filter((r) => r.deleted_at === null);
    expect(live.map((r) => r.name).sort()).toEqual(['Corpo todo A', 'Corpo todo B', 'Minha ficha']);
    expect(live.filter((r) => r.origin === 'regras')).toHaveLength(2);
    expect((await db.routine_exercises.get('old-1'))!.deleted_at).not.toBeNull();
    const newOnes = live.filter((r) => r.origin === 'regras').map((r) => r.id);
    const items = (await db.routine_exercises.toArray()).filter((i) => newOnes.includes(i.routine_id) && i.deleted_at === null);
    expect(items.length).toBe(10);
  });
});
