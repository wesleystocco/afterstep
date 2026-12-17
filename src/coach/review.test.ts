import { db, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { dismissPlanReview, markPlanBuilt, planReviewDue } from './review';

const day = (iso: string) => new Date(`${iso}T12:00:00.000Z`);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
});

async function regras() {
  await saveRow('routines', { id: 'r1', name: 'Puxar', day_of_week: 1, origin: 'regras', position: 0 });
}

describe('planReviewDue', () => {
  it('is off without routines built by the rules', async () => {
    await saveRow('routines', { id: 'm1', name: 'Minha', day_of_week: 1, origin: 'manual', position: 0 });
    await markPlanBuilt(day('2026-01-01'));
    expect(await planReviewDue(day('2026-03-01'))).toBe(false);
  });
  it('turns on 28 days after the plan was built', async () => {
    await regras();
    await markPlanBuilt(day('2026-01-01'));
    expect(await planReviewDue(day('2026-01-28'))).toBe(false);
    expect(await planReviewDue(day('2026-01-29'))).toBe(true);
  });
  it('goes away when dismissed, and comes back 28 days later', async () => {
    await regras();
    await markPlanBuilt(day('2026-01-01'));
    await dismissPlanReview(day('2026-02-01'));
    expect(await planReviewDue(day('2026-02-10'))).toBe(false);
    expect(await planReviewDue(day('2026-03-01'))).toBe(true);
  });
  it('falls back to the routines date when the build date is unknown', async () => {
    await regras();
    await db.routines.update('r1', { updated_at: '2026-01-01T00:00:00.000Z' });
    expect(await planReviewDue(day('2026-02-15'))).toBe(true);
  });
});
