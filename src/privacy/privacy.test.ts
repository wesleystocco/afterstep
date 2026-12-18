import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { activeCheckIn, saveCheckIn } from '../checkin/checkin';
import { defaultConsent, getProfile, saveProfile } from '../profile/profile';
import { addWater } from '../water/water';
import {
  consentOptional, deleteAccount, deleteCategory, exportData, exportFileName, forgetLearned, isEnabled, setOptional,
} from './privacy';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('consent switches', () => {
  it('treats choices never asked (saúde, estatísticas) as off', async () => {
    const old = { ...defaultConsent(), optional: { body: true, nutrition: false, photos: false, learning: true } };
    await saveProfile({ consent: old as never });
    const p = await getProfile();
    expect(consentOptional(p)).toEqual({ health: false, body: true, nutrition: false, photos: false, learning: true, stats: false });
    expect(isEnabled(p, 'health')).toBe(false);
  });

  it('turns one switch on without touching the rest of the consent', async () => {
    const before = (await getProfile())!.consent!;
    await setOptional('health', true);
    const after = (await getProfile())!.consent!;
    expect(after.optional.health).toBe(true);
    expect(after.optional.nutrition).toBe(false);
    expect(after.accepted_at).toBe(before.accepted_at);
  });
});

describe('Dados de saúde gate the check-in', () => {
  it('saving a check-in needs the permission', async () => {
    await expect(saveCheckIn({ sleep: 1, energy: null, soreness: null, mood: null })).rejects.toThrow('consent');
    expect(await db.check_ins.count()).toBe(0);
  });

  it('turning it off stops using the check-in at once, without deleting it', async () => {
    await setOptional('health', true);
    await saveCheckIn({ sleep: 1, energy: null, soreness: null, mood: null });
    expect((await activeCheckIn())?.sleep).toBe(1);
    await setOptional('health', false);
    expect(await activeCheckIn()).toBeUndefined();
    expect(await db.check_ins.count()).toBe(1);
  });
});

describe('forgetLearned', () => {
  it('clears accepted suggestions only', async () => {
    await setMeta('accepted:sup', { load: 60, reps: 8 });
    await setMeta('accepted:rem', { load: 40, reps: 10 });
    await setMeta('last_sync_at', 'x');
    expect(await forgetLearned()).toBe(2);
    expect(await getMeta('accepted:sup')).toBeUndefined();
    expect(await getMeta('last_sync_at')).toBe('x');
  });
});

describe('deleteCategory', () => {
  it('removes every check-in (health) and every water log (nutrition), keeping the switch as it is', async () => {
    await setOptional('health', true);
    await setOptional('nutrition', true);
    await saveCheckIn({ sleep: 2, energy: 2, soreness: 0, mood: 2 });
    await addWater(250);
    await addWater(500);
    expect(await deleteCategory('nutrition')).toBe(2);
    expect((await db.water_logs.toArray()).every((w) => w.deleted_at !== null && w.dirty === 1)).toBe(true);
    expect(await deleteCategory('health')).toBe(1);
    expect((await db.check_ins.toArray())[0]).toMatchObject({ sleep: null, energy: null, soreness: null, mood: null });
    expect((await db.check_ins.toArray())[0].deleted_at).not.toBeNull();
    expect(isEnabled(await getProfile(), 'health')).toBe(true);
  });
});

describe('exportData', () => {
  it('has the profile, every table and what the app learned, without sync internals or deleted rows', async () => {
    await setOptional('nutrition', true);
    await addWater(250);
    const gone = await addWater(500);
    if (!gone.ok) throw new Error('seed');
    await db.water_logs.update(gone.log.id, { deleted_at: '2026-12-16T00:00:00Z' });
    await setMeta('accepted:sup', { load: 60, reps: 8 });
    const data = await exportData(new Date('2026-12-16T12:00:00Z'));
    expect(data.app).toBe('AFTERSTEP');
    expect(data.exported_at).toBe('2026-12-16T12:00:00.000Z');
    expect(data.profile?.consent?.optional.nutrition).toBe(true);
    expect(data.tables.water_logs).toHaveLength(1);
    expect(data.tables.water_logs[0]).not.toHaveProperty('dirty');
    expect(data.tables.water_logs[0]).not.toHaveProperty('server_seq');
    expect(Object.keys(data.tables)).toContain('check_ins');
    expect(data.learned).toEqual({ sup: { load: 60, reps: 8 } });
    expect(exportFileName(new Date(2026, 11, 16))).toBe('afterstep-meus-dados-2026-12-16.json');
  });
});

describe('deleteAccount', () => {
  it('does nothing unless the typed e-mail matches', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    expect(await deleteAccount('outro@x.com', 'eu@x.com', rpc)).toBe('mismatch');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('deletes the account on the server, then the data on this device', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    expect(await deleteAccount('  EU@x.com ', 'eu@x.com', rpc)).toBe('done');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(await getMeta('user_id')).toBeUndefined();
  });

  it('keeps local data when the server refuses', async () => {
    const rpc = vi.fn(async () => ({ error: { message: 'offline' } }));
    expect(await deleteAccount('eu@x.com', 'eu@x.com', rpc)).toBe('failed');
    expect(await getMeta('user_id')).toBe('u1');
  });
});

describe('deleting Medidas', () => {
  it('also clears height and body type from the profile', async () => {
    await saveProfile({ height_cm: 170, body_type: 'gordura', session_minutes: 45 });
    await deleteCategory('body');
    const p = await getProfile();
    expect(p).toMatchObject({ height_cm: null, body_type: null, session_minutes: 45 });
  });
});

it('deleting health data also clears smoking and alcohol answers', async () => {
  await setOptional('health', true);
  await saveProfile({ habits: { smoker: true, alcohol: 'frequente' } });
  await deleteCategory('health');
  expect((await getProfile())?.habits).toBeNull();
});
