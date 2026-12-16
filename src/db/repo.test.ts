import { db, resetLocalData, setMeta } from './local';
import { onLocalWrite, pendingCount, saveRow, softDelete } from './repo';

const base = { id: 'r1', name: 'Upper A', day_of_week: 2, origin: 'regras', position: 0 } as const;

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('saveRow', () => {
  it('marks the row dirty and stamps user_id and updated_at', async () => {
    const row = await saveRow('routines', { ...base });
    expect(row.dirty).toBe(1);
    expect(row.user_id).toBe('u1');
    expect(new Date(row.updated_at).toISOString()).toBe(row.updated_at);
    expect(row.deleted_at).toBeNull();
    expect(await db.routines.get('r1')).toEqual(row);
  });

  it('keeps server_seq and does not move updated_at backwards on update', async () => {
    const first = await saveRow('routines', { ...base });
    await db.routines.update('r1', { server_seq: 7, dirty: 0 });
    const second = await saveRow('routines', { ...base, name: 'Upper A2' });
    expect(second.server_seq).toBe(7);
    expect(second.dirty).toBe(1);
    expect(second.updated_at >= first.updated_at).toBe(true);
  });

  it('rejects when there is no signed in user', async () => {
    await db.meta.clear();
    await expect(saveRow('routines', { ...base })).rejects.toThrow();
  });
});

describe('softDelete', () => {
  it('sets deleted_at equal to updated_at and marks dirty', async () => {
    await saveRow('routines', { ...base });
    await db.routines.update('r1', { dirty: 0 });
    await softDelete('routines', 'r1');
    const row = (await db.routines.get('r1'))!;
    expect(row.deleted_at).not.toBeNull();
    expect(row.deleted_at).toBe(row.updated_at);
    expect(row.dirty).toBe(1);
  });
});

describe('pendingCount and onLocalWrite', () => {
  it('counts dirty rows across tables', async () => {
    await saveRow('routines', { ...base });
    await saveRow('workout_sessions', {
      id: 's1', routine_id: null, routine_name: 'Upper A', status: 'active',
      started_at: new Date().toISOString(), ended_at: null, rating: null,
    });
    expect(await pendingCount()).toBe(2);
  });

  it('notifies subscribers after a write and stops after unsubscribe', async () => {
    let calls = 0;
    const off = onLocalWrite(() => { calls++; });
    await saveRow('routines', { ...base });
    expect(calls).toBe(1);
    off();
    await saveRow('routines', { ...base, id: 'r2' });
    expect(calls).toBe(1);
  });
});
