import { db, resetLocalData, setMeta } from '../db/local';
import { completeOnboarding } from './onboardingFlow';
import { getProfile } from './profile';

const exercise = (slug: string, i: number) => ({
  id: `x${i}`, slug, name: slug, muscle_group: 'T', equipment: null,
  updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: i,
});

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('completeOnboarding', () => {
  it('syncs, saves the goal and seeds the template routines', async () => {
    const sync = vi.fn(async () => { await db.exercises.put(exercise('supino-reto', 1)); });
    expect(await completeOnboarding('hipertrofia', sync)).toBe('ok');
    expect(sync).toHaveBeenCalled();
    expect((await getProfile())!.goal).toBe('hipertrofia');
    expect(await db.routines.count()).toBe(3);
  });

  it('does not save the goal when the exercise library is unavailable', async () => {
    expect(await completeOnboarding('forca', async () => {})).toBe('no_exercises');
    expect(await getProfile()).toBeUndefined();
  });

  it('skips the sync when exercises are already cached', async () => {
    await db.exercises.put(exercise('supino-reto', 1));
    const sync = vi.fn(async () => {});
    expect(await completeOnboarding('saude', sync)).toBe('ok');
    expect(sync).not.toHaveBeenCalled();
  });
});
