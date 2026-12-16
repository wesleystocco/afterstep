import { db, getMeta, nowIso } from './local';

/** updated_at must grow strictly on every local edit so the sync engine can tell an edit made during a push. */
export function nextStamp(previous?: string): string {
  const now = nowIso();
  if (previous && previous >= now) return new Date(Date.parse(previous) + 1).toISOString();
  return now;
}
import { SYNC_TABLES, type SyncRow, type SyncTable, type TableRows } from './types';

export type NewRow<T extends SyncRow> = Omit<T, 'user_id' | 'updated_at' | 'dirty' | 'server_seq' | 'deleted_at'> &
  Partial<Pick<T, 'deleted_at'>>;

const listeners = new Set<() => void>();

export function onLocalWrite(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function notifyLocalWrite(): void {
  listeners.forEach((cb) => cb());
}

export async function saveRow<K extends SyncTable>(table: K, row: NewRow<TableRows[K]>): Promise<TableRows[K]> {
  const userId = await getMeta<string>('user_id');
  if (!userId) throw new Error('Nenhum usuário conectado');
  const store = db.table(table);
  const existing = (await store.get(row.id)) as TableRows[K] | undefined;
  const saved = {
    ...existing,
    ...row,
    user_id: userId,
    updated_at: nextStamp(existing?.updated_at),
    deleted_at: row.deleted_at ?? null,
    server_seq: existing?.server_seq ?? null,
    dirty: 1,
  } as TableRows[K];
  await store.put(saved);
  notifyLocalWrite();
  return saved;
}

export async function softDelete(table: SyncTable, id: string): Promise<void> {
  const store = db.table(table);
  const existing = (await store.get(id)) as SyncRow | undefined;
  if (!existing) return;
  const stamp = nextStamp(existing.updated_at);
  await store.put({ ...existing, deleted_at: stamp, updated_at: stamp, dirty: 1 });
  notifyLocalWrite();
}

export async function pendingCount(): Promise<number> {
  let total = await db.profile.where('dirty').equals(1).count();
  for (const table of SYNC_TABLES) {
    total += await db.table(table).where('dirty').equals(1).count();
  }
  return total;
}
