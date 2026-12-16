import { db, resetLocalData, setMeta } from '../db/local';
import { repRangeFor, seedTemplateRoutines, templatesFor } from './templates';

const SLUGS = [
  'supino-reto', 'remada-curvada', 'desenvolvimento', 'puxada-frontal', 'triceps-corda', 'agachamento-livre',
  'leg-press', 'stiff', 'cadeira-extensora', 'mesa-flexora', 'panturrilha-em-pe', 'elevacao-lateral',
  'rosca-direta', 'triceps-testa', 'face-pull',
];

async function seedExercises(slugs = SLUGS) {
  await db.exercises.bulkPut(slugs.map((slug, i) => ({
    id: `x${i}`, slug, name: slug, muscle_group: 'Teste', equipment: null,
    updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: i + 1,
  })));
}

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('repRangeFor', () => {
  it('maps each goal to its rep range', () => {
    expect(repRangeFor('hipertrofia')).toEqual({ min: 8, max: 10 });
    expect(repRangeFor('forca')).toEqual({ min: 4, max: 6 });
    expect(repRangeFor('condicionamento')).toEqual({ min: 12, max: 15 });
    expect(repRangeFor('saude')).toEqual({ min: 10, max: 12 });
  });
});

describe('templatesFor', () => {
  it('builds Upper A with 5 exercises and 18 sets on Tuesday', () => {
    const [upperA] = templatesFor('hipertrofia');
    expect(upperA.name).toBe('Upper A');
    expect(upperA.dayOfWeek).toBe(2);
    expect(upperA.exercises).toHaveLength(5);
    expect(upperA.exercises.reduce((n, e) => n + e.sets, 0)).toBe(18);
    expect(upperA.exercises[0]).toMatchObject({ slug: 'supino-reto', repsMin: 8, repsMax: 10, restSeconds: 90 });
  });

  it('returns Upper A, Lower A and Upper B and uses short rest for isolation lifts', () => {
    const t = templatesFor('forca');
    expect(t.map((r) => r.name)).toEqual(['Upper A', 'Lower A', 'Upper B']);
    expect(t.map((r) => r.dayOfWeek)).toEqual([2, 3, 5]);
    const curl = t[2].exercises.find((e) => e.slug === 'rosca-direta')!;
    expect(curl.restSeconds).toBe(60);
    expect(curl.repsMin).toBe(4);
  });
});

describe('seedTemplateRoutines', () => {
  it('creates three routines with their exercises, once', async () => {
    await seedExercises();
    await seedTemplateRoutines('hipertrofia');
    expect(await db.routines.count()).toBe(3);
    expect((await db.routines.toArray()).every((r) => r.origin === 'regras' && r.dirty === 1)).toBe(true);
    const upperA = (await db.routines.toArray()).find((r) => r.name === 'Upper A')!;
    expect(await db.routine_exercises.where('routine_id').equals(upperA.id).count()).toBe(5);

    await seedTemplateRoutines('hipertrofia');
    expect(await db.routines.count()).toBe(3);
  });

  it('skips unknown slugs without throwing', async () => {
    await seedExercises(['supino-reto']);
    await expect(seedTemplateRoutines('saude')).resolves.toBeUndefined();
    const upperA = (await db.routines.toArray()).find((r) => r.name === 'Upper A')!;
    expect(await db.routine_exercises.where('routine_id').equals(upperA.id).count()).toBe(1);
  });

  it('does nothing when the exercise cache is empty', async () => {
    await seedTemplateRoutines('hipertrofia');
    expect(await db.routines.count()).toBe(0);
  });
});
