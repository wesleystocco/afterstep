import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { BodyType, Exercise, Goal, TrainPlace } from '../db/types';
import { listText } from '../evolution/stats';
import { formatKg } from '../lib/format';
import { markPlanBuilt } from './review';
import { startingLoad } from './startLoad';
import { repRangeFor, type TemplateRoutine } from './templates';

/**
 * Montar meu treino: regras simples e explicáveis, no aparelho.
 * Todos os números ficam aqui para ajuste. O tipo de físico só mexe em repetições, descanso e séries.
 */
export interface PlanInput {
  goal: Goal;
  days: number;
  minutes: number;
  place: TrainPlace;
  bodyType: BodyType | null;
  heightCm: number | null;
  weightKg: number | null;
  /** Segundo objetivo (preferências do perfil). Hoje só Força muda o plano de musculação. */
  secondary?: Goal | null;
}

export interface PlanResult {
  routines: TemplateRoutine[];
  /** Uma linha por resposta que mudou algo, para "Por que assim". */
  reasons: string[];
}

type Kind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs';

const SLOTS: Record<Kind, string[]> = {
  full: ['Pernas', 'Peito', 'Costas', 'Ombros', 'Posterior', 'Bíceps', 'Tríceps', 'Core'],
  upper: ['Peito', 'Costas', 'Ombros', 'Costas', 'Peito', 'Bíceps', 'Tríceps'],
  lower: ['Pernas', 'Posterior', 'Pernas', 'Glúteos', 'Panturrilha', 'Core', 'Pernas'],
  push: ['Peito', 'Ombros', 'Peito', 'Tríceps', 'Ombros', 'Tríceps', 'Core'],
  pull: ['Costas', 'Costas', 'Ombros', 'Bíceps', 'Costas', 'Bíceps', 'Core'],
  legs: ['Pernas', 'Posterior', 'Glúteos', 'Pernas', 'Panturrilha', 'Posterior', 'Core'],
};

const SPLITS: Record<number, { label: string; sessions: Array<[string, Kind]> }> = {
  2: { label: 'corpo todo, duas vezes', sessions: [['Corpo todo A', 'full'], ['Corpo todo B', 'full']] },
  3: { label: 'corpo todo, três variações', sessions: [['Corpo todo A', 'full'], ['Corpo todo B', 'full'], ['Corpo todo C', 'full']] },
  4: { label: 'superior e inferior, duas vezes cada', sessions: [['Superior A', 'upper'], ['Inferior A', 'lower'], ['Superior B', 'upper'], ['Inferior B', 'lower']] },
  5: { label: 'superior, inferior, empurrar, puxar e pernas', sessions: [['Superior', 'upper'], ['Inferior', 'lower'], ['Empurrar', 'push'], ['Puxar', 'pull'], ['Pernas', 'legs']] },
  6: { label: 'empurrar, puxar e pernas, duas vezes', sessions: [['Empurrar A', 'push'], ['Puxar A', 'pull'], ['Pernas A', 'legs'], ['Empurrar B', 'push'], ['Puxar B', 'pull'], ['Pernas B', 'legs']] },
};

/** Dias da semana (0 = domingo) para cada quantidade de treinos. */
export const WEEKDAYS: Record<number, number[]> = { 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };

const HOME_EQUIPMENT = new Set(['Peso do corpo', 'Halteres', 'Halter']);
const ISOLATION = new Set(['crucifixo', 'crossover', 'elevacao-lateral', 'elevacao-frontal', 'face-pull', 'cadeira-extensora', 'mesa-flexora', 'cadeira-abdutora']);
const SMALL_GROUPS = new Set(['Bíceps', 'Tríceps', 'Panturrilha', 'Core']);
/** Ordem de preferência dentro de cada músculo: básicos primeiro, prancha por último (repetições não cabem nela). */
const PREFERRED = [
  'agachamento-livre', 'supino-reto', 'remada-curvada', 'desenvolvimento', 'stiff', 'rosca-direta', 'triceps-corda', 'abdominal',
  'leg-press', 'puxada-frontal', 'supino-inclinado', 'elevacao-lateral', 'mesa-flexora', 'elevacao-pelvica', 'panturrilha-em-pe',
  'rosca-martelo', 'triceps-testa', 'agachamento-bulgaro', 'remada-baixa', 'supino-maquina', 'face-pull', 'cadeira-extensora',
  'cadeira-abdutora', 'afundo', 'remada-unilateral', 'crucifixo', 'crossover', 'barra-fixa', 'flexao', 'elevacao-frontal',
  'panturrilha-sentado', 'mergulho-banco', 'prancha',
];
const rank = (slug: string) => { const i = PREFERRED.indexOf(slug); return i === -1 ? PREFERRED.length - 1 : i; };

export function exercisesFor(minutes: number): number {
  if (minutes <= 30) return 4;
  if (minutes <= 45) return 5;
  if (minutes <= 60) return 6;
  return 7;
}

const PLACE_TEXT: Record<TrainPlace, string> = {
  academia: 'Na academia: barras, máquinas e cabos entram no plano.',
  casa: 'Em casa: só exercícios com peso do corpo e halteres.',
};
const GOAL_TEXT: Record<Goal, string> = {
  hipertrofia: 'Hipertrofia', forca: 'Força', condicionamento: 'Condicionamento', saude: 'Saúde geral', emagrecimento: 'Reduzir gordura',
};

export function buildPlan(input: PlanInput, library: Exercise[]): PlanResult {
  const days = Math.min(6, Math.max(2, Math.round(input.days)));
  const count = exercisesFor(input.minutes);
  const split = SPLITS[days];
  const allowed = library
    .filter((e) => e.deleted_at === null && (input.place === 'academia' || HOME_EQUIPMENT.has(e.equipment ?? '')))
    .sort((a, b) => rank(a.slug) - rank(b.slug));
  const byMuscle = new Map<string, Exercise[]>();
  for (const e of allowed) byMuscle.set(e.muscle_group, [...(byMuscle.get(e.muscle_group) ?? []), e]);

  const bmi = input.heightCm && input.weightKg ? input.weightKg / (input.heightCm / 100) ** 2 : null;
  const fat = input.bodyType === 'gordura' || (input.bodyType === null && bmi !== null && bmi >= 30);
  // Objetivo Reduzir gordura já traz repetições altas, descanso curto e abdominal no fim; o físico não soma por cima.
  const lean = input.goal === 'emagrecimento';
  const metabolic = fat || lean;
  const physique = fat && !lean;
  const extraSets = input.bodyType === 'definido' || input.bodyType === 'atletico';
  const { min, max } = repRangeFor(input.goal);
  const repsMin = min + (physique ? 2 : 0);
  const repsMax = max + (physique ? 2 : 0);
  // Força como segundo objetivo: o primeiro exercício (multiarticular) de cada ficha fica pesado.
  const heavyFirst = input.secondary === 'forca' && input.goal !== 'forca';

  const seenKind = new Map<Kind, number>();
  const routines: TemplateRoutine[] = split.sessions.map(([name, kind], s) => {
    const variant = seenKind.get(kind) ?? 0;
    seenKind.set(kind, variant + 1);
    const used = new Set<string>();
    const picks: Exercise[] = [];
    for (const muscle of SLOTS[kind]) {
      if (picks.length >= count) break;
      const options = (byMuscle.get(muscle) ?? []).filter((e) => !used.has(e.slug));
      if (options.length === 0) continue;
      const pick = options[variant % options.length];
      used.add(pick.slug);
      picks.push(pick);
    }
    if (metabolic) {
      // Abdominal ou prancha sempre no fim.
      const core = picks.find((e) => e.muscle_group === 'Core') ?? (byMuscle.get('Core') ?? [])[0];
      const rest = picks.filter((e) => e.muscle_group !== 'Core');
      picks.splice(0, picks.length, ...rest, ...(core ? [core] : []));
    }
    return {
      name,
      dayOfWeek: WEEKDAYS[days][s],
      exercises: picks.map((e, i) => {
        const small = ISOLATION.has(e.slug) || SMALL_GROUPS.has(e.muscle_group);
        const rest = (small ? 60 : 90) - (metabolic ? 15 : 0);
        const sets = (i === 0 && !small ? 4 : 3) + (extraSets && i < 2 ? 1 : 0);
        if (heavyFirst && i === 0 && !small) return { slug: e.slug, sets, repsMin: 5, repsMax: 8, restSeconds: 150 };
        return { slug: e.slug, sets, repsMin, repsMax, restSeconds: Math.max(45, rest) };
      }),
    };
  });

  const reasons = [
    `${days} treinos por semana: ${split.label}.`,
    `${input.minutes} minutos por treino: até ${count} exercícios.`,
    PLACE_TEXT[input.place],
    lean
      ? `${GOAL_TEXT[input.goal]}: ${min} a ${max} repetições, descanso 15 s mais curto e abdominal no fim.`
      : `${GOAL_TEXT[input.goal]}: ${min} a ${max} repetições por série.`,
  ];
  if (heavyFirst) reasons.push('Força como segundo objetivo: o primeiro exercício de cada ficha fica pesado, 5 a 8 repetições.');
  if (physique && input.bodyType === 'gordura') reasons.push('Físico com gordura acumulada: duas repetições a mais, descanso 15 s mais curto e abdominal no fim.');
  else if (physique) reasons.push('Pela altura e peso: duas repetições a mais, descanso 15 s mais curto e abdominal no fim.');
  if (extraSets) reasons.push(`Físico ${input.bodyType === 'atletico' ? 'atlético' : 'definido'}: uma série a mais nos dois primeiros exercícios.`);
  const firstLoads = startingLoads(routines, allowed, input.weightKg, input.bodyType);
  if (input.weightKg && firstLoads.length > 0) {
    reasons.push(`Pelo seu peso (${formatKg(input.weightKg)}), cada exercício já começa com uma carga sugerida: ${listText(firstLoads, 3)}.`);
  }
  return { routines, reasons };
}

/** "Supino reto 25 kg" para cada exercício com carga, na ordem das fichas, sem repetir. */
function startingLoads(routines: TemplateRoutine[], library: Exercise[], weightKg: number | null, bodyType: BodyType | null): string[] {
  const bySlug = new Map(library.map((e) => [e.slug, e]));
  const out = new Map<string, string>();
  for (const ex of routines.flatMap((r) => r.exercises)) {
    const e = bySlug.get(ex.slug);
    const load = e ? startingLoad(e.slug, e.equipment, weightKg, bodyType) : null;
    if (e && load !== null && !out.has(e.slug)) out.set(e.slug, `${e.name} ${formatKg(load)}`);
  }
  return [...out.values()];
}

/** Troca as fichas montadas por regras pelas novas. Fichas feitas à mão ficam. */
export async function applyPlan(routines: TemplateRoutine[]): Promise<void> {
  const old = (await db.routines.toArray()).filter((r) => r.deleted_at === null && r.origin === 'regras');
  for (const r of old) {
    const items = (await db.routine_exercises.where('routine_id').equals(r.id).toArray()).filter((i) => i.deleted_at === null);
    for (const i of items) await softDelete('routine_exercises', i.id);
    await softDelete('routines', r.id);
  }
  const bySlug = new Map((await db.exercises.toArray()).map((e) => [e.slug, e.id]));
  const manual = (await db.routines.toArray()).filter((r) => r.deleted_at === null).length;
  for (const [n, tpl] of routines.entries()) {
    const routineId = newId();
    await saveRow('routines', { id: routineId, name: tpl.name, day_of_week: tpl.dayOfWeek, origin: 'regras', position: manual + n });
    let position = 0;
    for (const ex of tpl.exercises) {
      const exerciseId = bySlug.get(ex.slug);
      if (!exerciseId) continue;
      await saveRow('routine_exercises', {
        id: newId(), routine_id: routineId, exercise_id: exerciseId, position: position++,
        sets: ex.sets, reps_min: ex.repsMin, reps_max: ex.repsMax, rest_seconds: ex.restSeconds,
      });
    }
  }
  await markPlanBuilt();
}
