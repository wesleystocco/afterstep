import { db, newId } from '../db/local';
import { saveRow } from '../db/repo';
import { markPlanBuilt } from './review';
import type { Goal } from '../db/types';

export function repRangeFor(goal: Goal): { min: number; max: number } {
  switch (goal) {
    case 'forca': return { min: 4, max: 6 };
    case 'condicionamento': return { min: 12, max: 15 };
    case 'saude': return { min: 10, max: 12 };
    case 'emagrecimento': return { min: 10, max: 15 };
    default: return { min: 8, max: 10 };
  }
}

export interface TemplateRoutine {
  name: string;
  dayOfWeek: number | null;
  exercises: Array<{ slug: string; sets: number; repsMin: number; repsMax: number; restSeconds: number }>;
}

const ISOLATION = new Set(['elevacao-lateral', 'rosca-direta', 'triceps-corda', 'triceps-testa', 'face-pull']);

const BASE: Array<{ name: string; dayOfWeek: number; items: Array<[string, number]> }> = [
  {
    name: 'Upper A', dayOfWeek: 2,
    items: [['supino-reto', 4], ['remada-curvada', 4], ['desenvolvimento', 3], ['puxada-frontal', 4], ['triceps-corda', 3]],
  },
  {
    name: 'Lower A', dayOfWeek: 3,
    items: [['agachamento-livre', 4], ['leg-press', 3], ['stiff', 3], ['cadeira-extensora', 3], ['mesa-flexora', 3], ['panturrilha-em-pe', 4]],
  },
  {
    name: 'Upper B', dayOfWeek: 5,
    items: [['desenvolvimento', 3], ['elevacao-lateral', 3], ['rosca-direta', 3], ['triceps-testa', 3], ['face-pull', 3]],
  },
];

export function templatesFor(goal: Goal): TemplateRoutine[] {
  const { min, max } = repRangeFor(goal);
  return BASE.map((r) => ({
    name: r.name,
    dayOfWeek: r.dayOfWeek,
    exercises: r.items.map(([slug, sets]) => ({
      slug, sets, repsMin: min, repsMax: max, restSeconds: ISOLATION.has(slug) ? 60 : 90,
    })),
  }));
}

export async function seedTemplateRoutines(goal: Goal): Promise<void> {
  const existing = await db.routines.filter((r) => r.deleted_at === null).count();
  if (existing > 0) return;
  const cache = await db.exercises.toArray();
  if (cache.length === 0) return;
  const bySlug = new Map(cache.map((e) => [e.slug, e.id]));
  let position = 0;
  for (const tpl of templatesFor(goal)) {
    const routineId = newId();
    await saveRow('routines', {
      id: routineId, name: tpl.name, day_of_week: tpl.dayOfWeek, origin: 'regras', position: position++,
    });
    let itemPos = 0;
    for (const ex of tpl.exercises) {
      const exerciseId = bySlug.get(ex.slug);
      if (!exerciseId) continue;
      await saveRow('routine_exercises', {
        id: newId(), routine_id: routineId, exercise_id: exerciseId, position: itemPos++,
        sets: ex.sets, reps_min: ex.repsMin, reps_max: ex.repsMax, rest_seconds: ex.restSeconds,
      });
    }
  }
  await markPlanBuilt();
}
