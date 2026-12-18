import { getMeta, resetLocalData, setMeta } from '../db/local';
import { pendingCount } from '../db/repo';
import { supabase } from '../lib/supabase';
import { syncOnce } from '../sync/engine';
import { createSupabaseRemote } from '../sync/remote';

export type SignUpResult =
  | { ok: true }
  | { ok: false; reason: 'invalid_invite' | 'weak_password' | 'email_taken' | 'invalid_email' | 'rate_limited' | 'offline' | 'unknown' };
export type SignInResult = { ok: true } | { ok: false; reason: 'invalid' | 'disabled' | 'rate_limited' | 'offline' | 'unknown' };

type AuthErr = { message?: string; code?: string; status?: number };
const isRateLimited = (e: AuthErr): boolean => e.status === 429 || /rate limit/i.test(e.message ?? '') || /rate_limit/.test(e.code ?? '');
const isBadEmail = (e: AuthErr): boolean => e.code === 'email_address_invalid' || /validate email|invalid format/i.test(e.message ?? '');

const isNetworkError = (e: { message?: string; name?: string } | null): boolean =>
  !navigator.onLine || /fetch|network/i.test(`${e?.name ?? ''} ${e?.message ?? ''}`);

export async function signUpWithInvite(email: string, password: string, code: string): Promise<SignUpResult> {
  if (password.length < 8) return { ok: false, reason: 'weak_password' };
  if (!navigator.onLine) return { ok: false, reason: 'offline' };
  const check = await supabase.rpc('check_invite', { p_code: code });
  if (check.error) return { ok: false, reason: isNetworkError(check.error) ? 'offline' : 'unknown' };
  if (check.data !== true) return { ok: false, reason: 'invalid_invite' };
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { invite_code: code } } });
  if (!error) return { ok: true };
  const text = error.message ?? '';
  if (isRateLimited(error)) return { ok: false, reason: 'rate_limited' };
  if (isBadEmail(error)) return { ok: false, reason: 'invalid_email' };
  if (/already registered/i.test(text)) return { ok: false, reason: 'email_taken' };
  if (/database error/i.test(text)) return { ok: false, reason: 'invalid_invite' };
  if (/password/i.test(text)) return { ok: false, reason: 'weak_password' };
  return { ok: false, reason: isNetworkError(error) ? 'offline' : 'unknown' };
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  if (!navigator.onLine) return { ok: false, reason: 'offline' };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return { ok: true };
  if ((error as { code?: string }).code === 'user_banned' || /banned/i.test(error.message)) {
    return { ok: false, reason: 'disabled' };
  }
  if (isRateLimited(error)) return { ok: false, reason: 'rate_limited' };
  if (/invalid login/i.test(error.message)) return { ok: false, reason: 'invalid' };
  return { ok: false, reason: isNetworkError(error) ? 'offline' : 'unknown' };
}

export async function checkSignOut(): Promise<{ pending: number; online: boolean }> {
  return { pending: await pendingCount(), online: navigator.onLine };
}

export async function signOut(opts: { force: boolean }): Promise<'done' | 'needs_confirmation'> {
  if ((await pendingCount()) > 0) {
    if (navigator.onLine) await syncOnce(createSupabaseRemote(supabase));
    if ((await pendingCount()) > 0 && !opts.force) return 'needs_confirmation';
  }
  try {
    await supabase.auth.signOut();
  } catch {
    // Sem rede: a sessão local é descartada mesmo assim.
  }
  await resetLocalData();
  return 'done';
}

/** Marks who owns this device's local data; a different person never inherits the previous person's data. */
export async function adoptUser(userId: string, email: string): Promise<void> {
  const cached = await getMeta<string>('user_id');
  if (cached && cached !== userId) await resetLocalData();
  await setMeta('user_id', userId);
  await setMeta('email', email);
}

export async function cachedUserId(): Promise<string | undefined> {
  return getMeta<string>('user_id');
}

export const authMessage: Record<string, string> = {
  invalid_invite: 'Convite inválido ou já usado',
  weak_password: 'A senha precisa ter ao menos 8 caracteres',
  email_taken: 'Este e-mail já tem conta',
  offline: 'Sem internet: criar conta e entrar pela primeira vez precisam de conexão',
  invalid: 'E-mail ou senha incorretos',
  disabled: 'Conta desativada. Fale com quem convidou você.',
  rate_limited: 'Muitas tentativas seguidas. Espere um minuto e tente de novo.',
  invalid_email: 'Confira o e-mail: parece incompleto',
  unknown: 'Não deu certo. Tente de novo em instantes.',
};
