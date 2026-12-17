import { db, getMeta, setMeta } from '../db/local';

/** Depois de quantos dias o plano montado por regras merece ser refeito. */
export const PLAN_REVIEW_DAYS = 28;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function markPlanBuilt(now = new Date()): Promise<void> {
  await setMeta('plan_built_at', now.toISOString());
}

export async function dismissPlanReview(now = new Date()): Promise<void> {
  await setMeta('plan_review_dismissed_at', now.toISOString());
}

/** Há fichas montadas por regras e já se passaram 28 dias desde que foram montadas (ou desde a última dispensa). */
export async function planReviewDue(now = new Date()): Promise<boolean> {
  const regras = (await db.routines.toArray()).filter((r) => r.deleted_at === null && r.origin === 'regras');
  if (regras.length === 0) return false;
  const built = (await getMeta<string>('plan_built_at')) ?? regras.map((r) => r.updated_at).sort()[0];
  const dismissed = await getMeta<string>('plan_review_dismissed_at');
  const since = Math.max(Date.parse(built), dismissed ? Date.parse(dismissed) : 0);
  return now.getTime() - since >= PLAN_REVIEW_DAYS * DAY_MS;
}
