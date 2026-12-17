import { newId, nowIso } from '../db/local';
import { supabase } from '../lib/supabase';

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export interface AdminUser {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  last_sync_at: string | null;
  disabled: boolean;
  role: 'user' | 'admin';
  sessions_count: number;
  invite_code: string | null;
}

export interface AdminInvite {
  code: string;
  max_uses: number;
  uses: number;
  revoked: boolean;
  created_at: string;
}

export async function guard<T>(run: () => PromiseLike<{ data?: T | null; error: { message: string } | null }>): Promise<Result<T>> {
  try {
    const { data, error } = await run();
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: data as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Falha de rede' };
  }
}

export async function guardVoid(run: Parameters<typeof guard<unknown>>[0]): Promise<Result<void>> {
  const res = await guard<unknown>(run);
  return res.ok ? { ok: true, data: undefined } : res;
}

export const listUsers = () => guard<AdminUser[]>(() => supabase.rpc('admin_list_users'));
export const setDisabled = (userId: string, disabled: boolean) =>
  guardVoid(() => supabase.rpc('admin_set_disabled', { p_user: userId, p_disabled: disabled }));
export const deleteUser = (userId: string) => guardVoid(() => supabase.rpc('admin_delete_user', { p_user: userId }));

export async function createInvite(maxUses: number): Promise<Result<string>> {
  if (!Number.isInteger(maxUses) || maxUses < 1) {
    return { ok: false, error: 'Informe quantos usos o convite terá (mínimo 1)' };
  }
  return guard<string>(() => supabase.rpc('admin_create_invite', { p_max_uses: maxUses }));
}
export const revokeInvite = (code: string) => guardVoid(() => supabase.rpc('admin_revoke_invite', { p_code: code }));
export const listInvites = () => guard<AdminInvite[]>(() => supabase.rpc('admin_list_invites'));

export interface ExerciseInput {
  id?: string;
  slug: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
}

export async function saveExercise(input: ExerciseInput): Promise<Result<void>> {
  if (input.slug.trim() === '' || input.name.trim() === '') {
    return { ok: false, error: 'Informe o código (slug) e o nome do exercício' };
  }
  return guardVoid(() =>
    supabase.from('exercises').upsert({
      id: input.id ?? newId(), slug: input.slug.trim(), name: input.name.trim(),
      muscle_group: input.muscle_group.trim(), equipment: input.equipment?.trim() || null,
      updated_at: nowIso(), deleted_at: null,
    }),
  );
}

export const removeExercise = (id: string) =>
  guardVoid(() => supabase.from('exercises').update({ deleted_at: nowIso(), updated_at: nowIso() }).eq('id', id));
