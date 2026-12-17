import { seedTemplateRoutines } from '../coach/templates';
import { db } from '../db/local';
import type { Goal, Preferences } from '../db/types';
import { supabase } from '../lib/supabase';
import { syncOnce } from '../sync/engine';
import { createSupabaseRemote } from '../sync/remote';
import { saveProfile } from './profile';

const defaultSync = async () => {
  await syncOnce(createSupabaseRemote(supabase));
};

export async function completeOnboarding(
  goal: Goal,
  sync: () => Promise<void> = defaultSync,
  preferences: Preferences | null = null,
): Promise<'ok' | 'no_exercises'> {
  if ((await db.exercises.count()) === 0) await sync();
  if ((await db.exercises.count()) === 0) return 'no_exercises';
  await saveProfile(preferences ? { goal, preferences } : { goal });
  await seedTemplateRoutines(goal);
  return 'ok';
}
