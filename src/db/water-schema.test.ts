import Dexie from 'dexie';
import { db, resetLocalData, setMeta } from './local';
import { pendingCount, saveRow } from './repo';
import { SYNC_TABLES } from './types';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('water_logs local table', () => {
  it('saves and reads a water log as a pending sync row', async () => {
    await saveRow('water_logs', { id: 'w1', ml: 250, logged_at: '2026-12-15T10:00:00.000Z' });
    const row = (await db.water_logs.get('w1'))!;
    expect(row).toMatchObject({ ml: 250, user_id: 'u1', dirty: 1, deleted_at: null });
    expect(await pendingCount()).toBe(1);
  });

  it('is synced last, after set_logs', () => {
    expect(SYNC_TABLES[SYNC_TABLES.length - 1]).toBe('water_logs');
    expect(SYNC_TABLES.indexOf('water_logs')).toBeGreaterThan(SYNC_TABLES.indexOf('set_logs'));
  });
});

describe('upgrade from schema version 1', () => {
  it('keeps existing routines and adds the water table', async () => {
    db.close();
    await Dexie.delete('afterstep');
    const legacy = new Dexie('afterstep');
    legacy.version(1).stores({
      routines: 'id, dirty, day_of_week, deleted_at',
      routine_exercises: 'id, routine_id, dirty',
      workout_sessions: 'id, status, started_at, dirty',
      set_logs: 'id, session_id, exercise_id, dirty',
      exercises: 'id, &slug',
      profile: 'id, dirty',
      meta: 'key',
    });
    await legacy.open();
    await legacy.table('routines').put({ id: 'r1', name: 'Upper A', dirty: 0, day_of_week: 2, deleted_at: null });
    legacy.close();

    await db.open();
    expect(await db.routines.count()).toBe(1);
    expect(await db.water_logs.count()).toBe(0);
  });
});
