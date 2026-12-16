import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { pendingCount } from '../db/repo';
import { defaultConsent, getProfile, nextOnboardingStep, saveProfile } from './profile';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('defaultConsent', () => {
  it('starts every optional purpose switched off', () => {
    const c = defaultConsent();
    expect(c.optional).toEqual({ body: false, nutrition: false, photos: false, learning: false });
    expect(c.terms_version).toBe('2026-12-beta');
    expect(new Date(c.accepted_at).toISOString()).toBe(c.accepted_at);
  });
});

describe('nextOnboardingStep', () => {
  const base = { id: 'u1', display_name: null, days_per_week: 3, water_goal_ml: 2500, dirty: 0 as const, updated_at: '' };
  it('asks for consent first, then the goal, then is done', () => {
    expect(nextOnboardingStep(undefined)).toBe('consent');
    expect(nextOnboardingStep({ ...base, goal: null, consent: null })).toBe('consent');
    expect(nextOnboardingStep({ ...base, goal: null, consent: defaultConsent() })).toBe('goal');
    expect(nextOnboardingStep({ ...base, goal: 'forca', consent: defaultConsent() })).toBe('done');
  });
});

describe('saveProfile', () => {
  it('creates the local profile from the signed in user and marks it dirty', async () => {
    const p = await saveProfile({ display_name: 'Wesley' });
    expect(p.id).toBe('u1');
    expect(p.dirty).toBe(1);
    expect(p.days_per_week).toBe(3);
    expect(await pendingCount()).toBe(1);
  });

  it('merges later patches without losing earlier fields', async () => {
    await saveProfile({ display_name: 'Wesley' });
    await saveProfile({ goal: 'hipertrofia' });
    const p = (await getProfile())!;
    expect(p.display_name).toBe('Wesley');
    expect(p.goal).toBe('hipertrofia');
    expect(await db.profile.count()).toBe(1);
  });

  it('rejects when nobody is signed in', async () => {
    await db.meta.clear();
    await expect(saveProfile({ goal: 'forca' })).rejects.toThrow();
    expect(await getMeta('user_id')).toBeUndefined();
  });
});
