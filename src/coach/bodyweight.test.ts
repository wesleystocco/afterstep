import { db, resetLocalData, setMeta } from '../db/local';
import { saveMeasurement } from '../body/body';
import { defaultConsent, saveProfile, setOptional } from '../profile/profile';
import { volumeContext, volumeKg } from './bodyweight';

const slugs: Record<string, string> = { a: 'flexao', b: 'supino-reto', c: 'prancha' };
const slugOf = (id: string) => slugs[id];

describe('volumeKg', () => {
  it('adds the share of body weight that body-weight exercises move', () => {
    const sets = [
      { exercise_id: 'a', load_kg: 0, reps: 10 },
      { exercise_id: 'b', load_kg: 60, reps: 8 },
      { exercise_id: 'c', load_kg: 0, reps: 1 },
    ];
    expect(volumeKg(sets, slugOf, 70)).toBe(0.64 * 70 * 10 + 60 * 8);
    expect(volumeKg(sets, slugOf, null)).toBe(60 * 8);
  });
});

describe('volumeContext', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await saveProfile({ consent: defaultConsent() });
    await db.exercises.put({ id: 'a', slug: 'flexao', name: 'Flexão', muscle_group: 'Peito', equipment: 'Peso do corpo', updated_at: '', deleted_at: null, server_seq: 1 });
    await saveMeasurement({ weightKg: 70, source: 'Manual' });
  });
  it('uses the latest weight only with the body permission on', async () => {
    expect((await volumeContext()).bodyKg).toBeNull();
    await setOptional('body', true);
    const ctx = await volumeContext();
    expect(ctx.bodyKg).toBe(70);
    expect(ctx.slugOf('a')).toBe('flexao');
  });
});
