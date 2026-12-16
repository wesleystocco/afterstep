import type { SupabaseClient } from '@supabase/supabase-js';
import type { Exercise, Food, SyncTable } from '../db/types';
import type { ProfilePatch, Remote, RemoteProfile } from './engine';

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export function createSupabaseRemote(client: SupabaseClient): Remote {
  const userId = async (): Promise<string> => {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('Sem sessão');
    return id;
  };

  return {
    async push(table: SyncTable, rows) {
      const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
      fail(error);
    },
    async pull(table: SyncTable, afterSeq, limit) {
      const { data, error } = await client
        .from(table).select('*').gt('server_seq', afterSeq).order('server_seq', { ascending: true }).limit(limit);
      fail(error);
      return data ?? [];
    },
    async pullExercises(afterSeq, limit) {
      const { data, error } = await client
        .from('exercises').select('*').gt('server_seq', afterSeq).order('server_seq', { ascending: true }).limit(limit);
      fail(error);
      return (data ?? []) as Exercise[];
    },
    async pullFoods(afterSeq, limit) {
      const { data, error } = await client
        .from('foods').select('*').gt('server_seq', afterSeq).order('server_seq', { ascending: true }).limit(limit);
      fail(error);
      return (data ?? []) as Food[];
    },
    async pushProfile(patch: ProfilePatch) {
      const { error } = await client.from('profiles').update(patch).eq('id', await userId());
      fail(error);
    },
    async pullProfile(): Promise<RemoteProfile | null> {
      const { data, error } = await client.from('profiles').select('*').eq('id', await userId()).maybeSingle();
      fail(error);
      return data as RemoteProfile | null;
    },
  };
}
