import { resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import type { Remote } from './engine';
import { startAutoSync, type SyncState } from './autosync';

const makeRemote = () => {
  const calls = { push: 0, profile: 0 };
  const remote: Remote = {
    push: async () => { calls.push++; },
    pull: async () => [],
    pullExercises: async () => [],
    pullFoods: async () => [],
    pushProfile: async () => { calls.profile++; },
    pullProfile: async () => null,
  };
  return { remote, calls };
};

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

describe('startAutoSync', () => {
  it('syncs on start, after a local write (debounced) and when the browser comes online', async () => {
    const { remote, calls } = makeRemote();
    const states: SyncState[] = [];
    const stop = startAutoSync(remote, (s) => states.push(s), { debounceMs: 20 });

    await vi.waitFor(() => expect(calls.profile).toBe(1));

    await saveRow('routines', { id: 'r1', name: 'A', day_of_week: null, origin: 'manual', position: 0 });
    await vi.waitFor(() => expect(calls.push).toBe(1));
    await vi.waitFor(() => expect(calls.profile).toBe(2)); // that sync has fully finished
    await vi.waitFor(() => expect(states.at(-1)?.pending).toBe(0));

    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(calls.profile).toBe(3));

    stop();
    await saveRow('routines', { id: 'r2', name: 'B', day_of_week: null, origin: 'manual', position: 1 });
    await new Promise((r) => setTimeout(r, 60));
    expect(calls.push).toBe(1);
  });

  it('tries again by itself after a failed sync, waiting longer each time, and stops once it works', async () => {
    const { remote, calls } = makeRemote();
    let failures = 2;
    let tries = 0;
    remote.pullExercises = async () => { tries++; if (failures > 0) { failures--; throw new Error('Failed to fetch'); } return []; };
    const states: SyncState[] = [];
    const stop = startAutoSync(remote, (s) => states.push(s), { debounceMs: 20, retryMs: 20 });

    await vi.waitFor(() => expect(states.some((s) => s.error === 'Failed to fetch')).toBe(true));
    // Ninguém escreveu nada e a rede não mudou: mesmo assim ele tenta de novo até dar certo.
    await vi.waitFor(() => expect(calls.profile).toBe(1), { timeout: 2000 });
    expect(tries).toBe(3);
    expect(states.at(-1)?.error).toBeUndefined();

    await new Promise((r) => setTimeout(r, 150));
    expect(tries).toBe(3);
    stop();
  });

  it('does not reach the server when stopped while the first run is starting', async () => {
    const { remote } = makeRemote();
    let tries = 0;
    remote.pullExercises = async () => { tries++; return []; };
    const stop = startAutoSync(remote, () => {}, { retryMs: 30 });
    stop();
    await new Promise((r) => setTimeout(r, 100));
    expect(tries).toBe(0);
  });

  it('stops retrying when stopped', async () => {
    const { remote } = makeRemote();
    let tries = 0;
    remote.pullExercises = async () => { tries++; throw new Error('Failed to fetch'); };
    const stop = startAutoSync(remote, () => {}, { retryMs: 30 });
    await vi.waitFor(() => expect(tries).toBeGreaterThanOrEqual(1));
    stop();
    const seen = tries;
    await new Promise((r) => setTimeout(r, 200));
    expect(tries).toBe(seen);
  });
});

