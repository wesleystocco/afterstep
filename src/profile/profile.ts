import { db, getMeta } from '../db/local';
import { nextStamp, notifyLocalWrite } from '../db/repo';
import type { Consent, Profile } from '../db/types';

export const TERMS_VERSION = '2026-12-beta';

export function defaultConsent(): Consent {
  return {
    accepted_at: new Date().toISOString(),
    terms_version: TERMS_VERSION,
    optional: { health: false, body: false, nutrition: false, photos: false, learning: false, stats: false },
  };
}

export const DEFAULT_WATER_GOAL_ML = 2500;

export async function getProfile(): Promise<Profile | undefined> {
  const p = (await db.profile.toArray())[0];
  return p && { ...p, water_goal_ml: p.water_goal_ml ?? DEFAULT_WATER_GOAL_ML };
}

export async function saveProfile(
  patch: Partial<Pick<Profile, 'display_name' | 'goal' | 'days_per_week' | 'consent' | 'water_goal_ml' | 'kcal_goal' | 'protein_goal_g' | 'carbs_goal_g' | 'fat_goal_g' | 'height_cm' | 'body_type' | 'session_minutes' | 'train_place' | 'preferences' | 'sex' | 'birth_year' | 'fitness' | 'habits'>>,
): Promise<Profile> {
  const userId = await getMeta<string>('user_id');
  if (!userId) throw new Error('Nenhum usuário conectado');
  const current = (await db.profile.get(userId)) ?? {
    id: userId, display_name: null, goal: null, days_per_week: 3, water_goal_ml: DEFAULT_WATER_GOAL_ML, consent: null, dirty: 0 as const, updated_at: '',
  };
  const saved: Profile = { ...current, ...patch, dirty: 1, updated_at: nextStamp(current.updated_at || undefined) };
  await db.profile.put(saved);
  notifyLocalWrite();
  return saved;
}

export function nextOnboardingStep(p: Profile | undefined): 'consent' | 'goal' | 'about' | 'done' {
  if (!p?.consent) return 'consent';
  if (!p.goal) return 'goal';
  if (!aboutDone(p)) return 'about';
  return 'done';
}

/** Sexo, ano de nascimento e condicionamento respondidos. Altura, peso e hábitos são opcionais. */
export const aboutDone = (p: Profile | undefined): boolean => !!p?.sex && !!p.birth_year && !!p.fitness;

/** Idade aproximada pelo ano de nascimento (sem dia e mês, de propósito). */
export function ageFrom(birthYear: number | null | undefined, today = new Date()): number | null {
  return birthYear ? today.getFullYear() - birthYear : null;
}

export type OptionalKey = 'health' | 'body' | 'nutrition' | 'photos' | 'learning' | 'stats';
export const OPTIONAL_KEYS: OptionalKey[] = ['health', 'body', 'nutrition', 'photos', 'learning', 'stats'];

/** Todas as escolhas opcionais; o que nunca foi perguntado vale como desligado. */
export function consentOptional(p: Profile | undefined): Record<OptionalKey, boolean> {
  const o = p?.consent?.optional;
  return Object.fromEntries(OPTIONAL_KEYS.map((k) => [k, o?.[k] === true])) as Record<OptionalKey, boolean>;
}

export const isEnabled = (p: Profile | undefined, key: OptionalKey): boolean => consentOptional(p)[key];

/** Liga ou desliga uma escolha opcional, mantendo o resto do consentimento. Desligar não apaga nada. */
export async function setOptional(key: OptionalKey, on: boolean): Promise<void> {
  const current = (await getProfile())?.consent ?? defaultConsent();
  await saveProfile({ consent: { ...current, optional: { ...current.optional, [key]: on } } });
}

export const nutritionEnabled = (p: Profile | undefined): boolean => isEnabled(p, 'nutrition');
export const bodyEnabled = (p: Profile | undefined): boolean => isEnabled(p, 'body');

/** Liga ou desliga só a permissão Nutrição (água e, depois, refeições), mantendo o resto do consentimento. */
export const setNutritionConsent = (on: boolean): Promise<void> => setOptional('nutrition', on);

export const setBodyConsent = (on: boolean): Promise<void> => setOptional('body', on);
