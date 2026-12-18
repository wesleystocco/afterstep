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
    expect(c.optional).toEqual({ health: false, body: false, nutrition: false, photos: false, learning: false, stats: false });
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
    expect(nextOnboardingStep({ ...base, goal: 'forca', consent: defaultConsent() })).toBe('about');
    const about = { sex: 'feminino' as const, birth_year: 1995, fitness: 'medio' as const };
    expect(nextOnboardingStep({ ...base, goal: 'forca', consent: defaultConsent(), ...about })).toBe('done');
    // Quem já tinha conta antes destas perguntas também passa por elas, sem perder nada.
    expect(nextOnboardingStep({ ...base, goal: 'forca', consent: defaultConsent(), ...about, fitness: null })).toBe('about');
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

import { bodyEnabled, nutritionEnabled, setBodyConsent, setNutritionConsent } from './profile';

describe('nutrition permission', () => {
  const profile = (nutrition: boolean | null) => ({
    id: 'u1', display_name: null, goal: null, days_per_week: 3, water_goal_ml: 2500, dirty: 0 as const, updated_at: '',
    consent: nutrition === null ? null : { ...defaultConsent(), optional: { ...defaultConsent().optional, nutrition } },
  });

  describe('body permission', () => {
    it('is on only when explicitly accepted and preserves other consent values', async () => {
      expect(bodyEnabled(undefined)).toBe(false);
      await saveProfile({ consent: { ...defaultConsent(), optional: { body: false, nutrition: true, photos: false, learning: false } } });
      expect(bodyEnabled(await getProfile())).toBe(false);
      await setBodyConsent(true);
      expect(bodyEnabled(await getProfile())).toBe(true);
      expect((await getProfile())?.consent?.optional.nutrition).toBe(true);
      await setBodyConsent(false);
      expect(bodyEnabled(await getProfile())).toBe(false);
    });
  });
  it('is on only when the consent says so', () => {
    expect(nutritionEnabled(undefined)).toBe(false);
    expect(nutritionEnabled(profile(null))).toBe(false);
    expect(nutritionEnabled(profile(false))).toBe(false);
    expect(nutritionEnabled(profile(true))).toBe(true);
  });
  it('setNutritionConsent changes only that flag and keeps the rest', async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await saveProfile({ consent: { ...defaultConsent(), accepted_at: '2026-01-01T00:00:00.000Z', optional: { body: true, nutrition: false, photos: false, learning: true } } });
    await setNutritionConsent(true);
    const p = (await getProfile())!;
    expect(p.consent).toMatchObject({ accepted_at: '2026-01-01T00:00:00.000Z', optional: { body: true, nutrition: true, photos: false, learning: true } });
    expect(p.dirty).toBe(1);
    await setNutritionConsent(false);
    expect((await getProfile())!.consent!.optional.nutrition).toBe(false);
  });
});
