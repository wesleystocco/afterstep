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

/** Os erros que o painel costuma ver, em português e dizendo o que fazer. */
export function adminErrorText(message: string): string {
  if (/jwt|refresh token|not authenticated|sessão/i.test(message)) return 'Sua sessão expirou. Saia e entre de novo.';
  if (/forbidden|permission denied/i.test(message)) return 'Esta conta não é administradora. Saia e entre com a conta de admin.';
  if (/could not find the function|PGRST202|schema cache|does not exist/i.test(message)) {
    return 'O banco ainda não tem esta parte do app. Cole o supabase/TUDO.sql no SQL Editor do Supabase e rode.';
  }
  if (/fetch|network|rede|timeout/i.test(message)) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
  if (/gyms_name_check/.test(message)) return 'O nome precisa ter de 2 a 80 letras.';
  if (/logo_data_check/.test(message)) return 'Essa logo ficou grande demais. Use uma imagem menor (PNG ou JPG).';
  if (/gym_not_found/.test(message)) return 'Essa academia não existe mais. Atualize a lista.';
  return `Não deu certo: ${message}`;
}

const friendly = async <T>(p: Promise<Result<T>>): Promise<Result<T>> => {
  const r = await p;
  return r.ok ? r : { ok: false, error: adminErrorText(r.error) };
};

export interface AdminSummary {
  accounts: number; newThisWeek: number; activeThisWeek: number; workouts: number; disabled: number;
  gyms: number; gymMembers: number;
}

/** Números do topo do painel, calculados das listas que o painel já carrega (nenhum dado de saúde). */
export function adminSummary(users: AdminUser[], gyms: { members: number }[], now = new Date()): AdminSummary {
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const recent = (iso: string | null) => iso !== null && new Date(iso).getTime() >= weekAgo;
  return {
    accounts: users.length,
    newThisWeek: users.filter((u) => recent(u.created_at)).length,
    activeThisWeek: users.filter((u) => recent(u.last_sync_at) || recent(u.last_sign_in_at)).length,
    workouts: users.reduce((n, u) => n + (u.sessions_count ?? 0), 0),
    disabled: users.filter((u) => u.disabled).length,
    gyms: gyms.length,
    gymMembers: gyms.reduce((n, g) => n + Number(g.members ?? 0), 0),
  };
}

export const listUsers = () => friendly(guard<AdminUser[]>(() => supabase.rpc('admin_list_users')));
export const setDisabled = (userId: string, disabled: boolean) =>
  friendly(guardVoid(() => supabase.rpc('admin_set_disabled', { p_user: userId, p_disabled: disabled })));
export const deleteUser = (userId: string) => friendly(guardVoid(() => supabase.rpc('admin_delete_user', { p_user: userId })));

export async function createInvite(maxUses: number): Promise<Result<string>> {
  if (!Number.isInteger(maxUses) || maxUses < 1) {
    return { ok: false, error: 'Informe quantos usos o convite terá (mínimo 1)' };
  }
  return friendly(guard<string>(() => supabase.rpc('admin_create_invite', { p_max_uses: maxUses })));
}
export const revokeInvite = (code: string) => friendly(guardVoid(() => supabase.rpc('admin_revoke_invite', { p_code: code })));
export const listInvites = () => friendly(guard<AdminInvite[]>(() => supabase.rpc('admin_list_invites')));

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
