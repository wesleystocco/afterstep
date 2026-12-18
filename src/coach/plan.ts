import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { BodyType, Exercise, Fitness, Goal, Sex, TrainFocus, TrainPlace } from '../db/types';
import { listText } from '../evolution/stats';
import { formatKg } from '../lib/format';
import { goalTitle } from '../profile/goals';
import { markPlanBuilt } from './review';
import { loadFactor, startingLoad } from './startLoad';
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
  /** Sobre você. Sem resposta, o plano fica como era. */
  sex?: Sex | null;
  age?: number | null;
  fitness?: Fitness | null;
  focus?: TrainFocus | null;
}

export interface PlanResult {
  routines: TemplateRoutine[];
  /** Uma linha por resposta que mudou algo, para "Por que assim". */
  reasons: string[];
}

type Kind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs' | 'fullLower' | 'fullUpper' | 'glutes' | 'arms';

const SLOTS: Record<Kind, string[]> = {
  full: ['Pernas', 'Peito', 'Costas', 'Ombros', 'Posterior', 'Bíceps', 'Tríceps', 'Core'],
  upper: ['Peito', 'Costas', 'Ombros', 'Costas', 'Peito', 'Bíceps', 'Tríceps'],
  lower: ['Pernas', 'Posterior', 'Pernas', 'Glúteos', 'Panturrilha', 'Core', 'Pernas'],
  push: ['Peito', 'Ombros', 'Peito', 'Tríceps', 'Ombros', 'Tríceps', 'Core'],
  pull: ['Costas', 'Costas', 'Ombros', 'Bíceps', 'Costas', 'Bíceps', 'Core'],
  legs: ['Pernas', 'Posterior', 'Glúteos', 'Pernas', 'Panturrilha', 'Posterior', 'Core'],
  fullLower: ['Pernas', 'Glúteos', 'Costas', 'Posterior', 'Peito', 'Glúteos', 'Ombros', 'Core'],
  fullUpper: ['Peito', 'Costas', 'Pernas', 'Ombros', 'Costas', 'Bíceps', 'Tríceps', 'Core'],
  glutes: ['Glúteos', 'Posterior', 'Pernas', 'Glúteos', 'Panturrilha', 'Core', 'Posterior'],
  arms: ['Ombros', 'Bíceps', 'Tríceps', 'Ombros', 'Bíceps', 'Tríceps', 'Core'],
};

type Split = { label: string; sessions: Array<[string, Kind]> };

/** Com foco, a semana pende para um lado; Equilibrado usa SPLITS. */
const FOCUS_SPLITS: Record<'inferiores' | 'superiores', Record<number, Split>> = {
  inferiores: {
    2: { label: 'corpo todo com mais pernas e glúteos, duas vezes', sessions: [['Corpo todo A', 'fullLower'], ['Corpo todo B', 'fullLower']] },
    3: { label: 'inferior, superior e glúteos', sessions: [['Inferior A', 'lower'], ['Superior', 'upper'], ['Glúteos e posterior', 'glutes']] },
    4: { label: 'inferior, superior, glúteos e corpo todo', sessions: [['Inferior A', 'lower'], ['Superior', 'upper'], ['Glúteos e posterior', 'glutes'], ['Corpo todo', 'fullLower']] },
    5: { label: 'três de inferiores e dois de superiores', sessions: [['Inferior A', 'lower'], ['Superior A', 'upper'], ['Glúteos e posterior', 'glutes'], ['Superior B', 'upper'], ['Inferior B', 'lower']] },
    6: { label: 'pernas, glúteos e corpo todo entre empurrar e puxar', sessions: [['Pernas A', 'legs'], ['Empurrar', 'push'], ['Glúteos e posterior', 'glutes'], ['Puxar', 'pull'], ['Pernas B', 'lower'], ['Corpo todo', 'fullLower']] },
  },
  superiores: {
    2: { label: 'corpo todo com mais peito, costas e braços, duas vezes', sessions: [['Corpo todo A', 'fullUpper'], ['Corpo todo B', 'fullUpper']] },
    3: { label: 'superior, inferior e superior', sessions: [['Superior A', 'upper'], ['Inferior', 'lower'], ['Superior B', 'upper']] },
    4: { label: 'superior, inferior, superior e corpo todo', sessions: [['Superior A', 'upper'], ['Inferior', 'lower'], ['Superior B', 'upper'], ['Corpo todo', 'fullUpper']] },
    5: { label: 'empurrar, puxar, inferior, superior e braços', sessions: [['Empurrar', 'push'], ['Puxar', 'pull'], ['Inferior', 'lower'], ['Superior', 'upper'], ['Braços e ombros', 'arms']] },
    6: { label: 'empurrar, puxar e pernas, duas vezes', sessions: [['Empurrar A', 'push'], ['Puxar A', 'pull'], ['Pernas A', 'legs'], ['Empurrar B', 'push'], ['Puxar B', 'pull'], ['Pernas B', 'legs']] },
  },
};

/** Ajustes por pessoa, todos num lugar só. */
export const PEOPLE = {
  /** Mulheres: mais repetições e menos descanso (em média recuperam mais rápido entre séries). */
  womanReps: 2, womanRestCut: 15,
  /** Idade: a partir de 40 e de 60, mais descanso nos exercícios grandes. */
  restFrom40: 15, restFrom60: 30,
  seniorMaxSets: 3, seniorMinReps: 10,
} as const;

const MACHINE_FIRST = new Set(['Máquina', 'Cabo']);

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
const ISOLATION = new Set([
  'crucifixo', 'crossover', 'elevacao-lateral', 'elevacao-frontal', 'face-pull', 'cadeira-extensora', 'mesa-flexora', 'cadeira-abdutora',
  // 0014
  'voador', 'crossover-baixo', 'pullover', 'pulldown-braco-reto', 'elevacao-lateral-cabo', 'elevacao-lateral-maquina', 'crucifixo-inverso',
  'voador-inverso', 'cadeira-adutora', 'cadeira-flexora', 'flexora-em-pe', 'coice-cabo', 'gluteo-maquina', 'coice-quatro-apoios',
  'abducao-cabo', 'abducao-deitada',
]);
/** Exercícios por tempo: não cabem numa faixa de repetições. */
const ISOMETRIC = new Set(['prancha', 'prancha-lateral', 'agachamento-parede']);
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
export function buildPlan(input: PlanInput, library: Exercise[]): PlanResult {
  const days = Math.min(6, Math.max(2, Math.round(input.days)));
  const age = input.age ?? null;
  const teen = age !== null && age < 18;
  const senior = age !== null && age >= 60;
  const over40 = age !== null && age >= 40 && !senior;
  const starting = input.fitness === 'baixo';
  const woman = input.sex === 'feminino';
  const count = Math.max(3, exercisesFor(input.minutes) - (starting ? 1 : 0));
  const focus = input.focus === 'inferiores' || input.focus === 'superiores' ? input.focus : null;
  const split = focus ? FOCUS_SPLITS[focus][days] : SPLITS[days];
  // 60 anos ou mais: máquinas e cabos primeiro dentro de cada músculo (mais apoio e controle).
  const machineRank = (e: Exercise) => (senior && MACHINE_FIRST.has(e.equipment ?? '') ? 0 : 1);
  const allowed = library
    .filter((e) => e.deleted_at === null && (input.place === 'academia' || HOME_EQUIPMENT.has(e.equipment ?? '')))
    .sort((a, b) => machineRank(a) - machineRank(b) || rank(a.slug) - rank(b.slug));
  const byMuscle = new Map<string, Exercise[]>();
  for (const e of allowed) byMuscle.set(e.muscle_group, [...(byMuscle.get(e.muscle_group) ?? []), e]);

  const bmi = input.heightCm && input.weightKg ? input.weightKg / (input.heightCm / 100) ** 2 : null;
  const fat = input.bodyType === 'gordura' || (input.bodyType === null && bmi !== null && bmi >= 30);
  // Objetivo Reduzir gordura já traz repetições altas, descanso curto e abdominal no fim; o físico não soma por cima.
  const lean = input.goal === 'emagrecimento';
  const metabolic = fat || lean;
  const physique = fat && !lean;
  const bodyExtra = input.bodyType === 'definido' || input.bodyType === 'atletico';
  const extraSets = !starting && (bodyExtra || input.fitness === 'alto');
  const { min, max } = repRangeFor(input.goal);
  const womanReps = woman && input.goal !== 'forca' ? PEOPLE.womanReps : 0;
  let repsMin = min + (physique ? 2 : 0) + womanReps;
  let repsMax = max + (physique ? 2 : 0) + womanReps;
  if (teen) [repsMin, repsMax] = input.goal === 'forca' ? [8, 12] : [10, 15];
  if (senior) { repsMin = Math.max(repsMin, PEOPLE.seniorMinReps); repsMax = Math.max(repsMax, repsMin + 3); }
  // Força como segundo objetivo: o primeiro exercício (multiarticular) de cada ficha fica pesado. Nunca antes dos 18 nem depois dos 60.
  const heavyFirst = input.secondary === 'forca' && input.goal !== 'forca' && !teen && !senior;
  const restExtra = senior ? PEOPLE.restFrom60 : over40 ? PEOPLE.restFrom40 : 0;

  const seenKind = new Map<Kind, number>();
  // Com foco, a semana tem vários dias do mesmo lado: cada músculo gira pela semana inteira, para o dia de glúteos
  // não repetir o Inferior A. Sem foco, a rotação continua por tipo de sessão, como sempre foi.
  const weekUse = new Map<string, number>();
  const routines: TemplateRoutine[] = split.sessions.map(([name, kind], s) => {
    const variant = seenKind.get(kind) ?? 0;
    seenKind.set(kind, variant + 1);
    const used = new Set<string>();
    const picks: Exercise[] = [];
    for (const muscle of SLOTS[kind]) {
      if (picks.length >= count) break;
      const options = (byMuscle.get(muscle) ?? []).filter((e) => !used.has(e.slug));
      if (options.length === 0) continue;
      let pick = options[variant % options.length];
      if (focus) {
        const n = weekUse.get(muscle) ?? 0;
        weekUse.set(muscle, n + 1);
        const pool = options.filter((e) => !ISOMETRIC.has(e.slug));
        const list = pool.length > 0 ? pool : options;
        const rotated = [...list.slice(n % list.length), ...list.slice(0, n % list.length)];
        // A ficha abre com um exercício grande; isolados ficam para depois.
        pick = (picks.length === 0 ? rotated.find((e) => !ISOLATION.has(e.slug)) : undefined) ?? rotated[0];
      }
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
        const rest = (small ? 60 : 90) - (metabolic ? 15 : 0) - (woman ? PEOPLE.womanRestCut : 0) + (small ? 0 : restExtra);
        let sets = (i === 0 && !small ? 4 : 3) + (extraSets && i < 2 ? 1 : 0);
        if (starting) sets = Math.min(sets, 3);
        if (senior) sets = Math.min(sets, PEOPLE.seniorMaxSets);
        if (heavyFirst && i === 0 && !small) return { slug: e.slug, sets, repsMin: 5, repsMax: 8, restSeconds: 150 };
        return { slug: e.slug, sets, repsMin, repsMax, restSeconds: Math.max(45, rest) };
      }),
    };
  });

  const reasons = [
    `${days} treinos por semana: ${split.label}.`,
    `${input.minutes} minutos por treino: até ${count} exercícios.`,
    ...(focus ? [focus === 'inferiores' ? 'Foco em inferiores: mais pernas e glúteos na semana.' : 'Foco em superiores: mais peito, costas e braços na semana.'] : []),
    PLACE_TEXT[input.place],
    lean
      ? `${goalTitle(input.goal)}: ${repsMin} a ${repsMax} repetições, descanso 15 s mais curto e abdominal no fim.`
      : `${goalTitle(input.goal)}: ${repsMin} a ${repsMax} repetições por série.`,
  ];
  if (heavyFirst) reasons.push('Força como segundo objetivo: o primeiro exercício de cada ficha fica pesado, 5 a 8 repetições.');
  if (physique && input.bodyType === 'gordura') reasons.push('Físico com gordura acumulada: duas repetições a mais, descanso 15 s mais curto e abdominal no fim.');
  else if (physique) reasons.push('Pela altura e peso: duas repetições a mais, descanso 15 s mais curto e abdominal no fim.');
  if (extraSets && bodyExtra) reasons.push(`Físico ${input.bodyType === 'atletico' ? 'atlético' : 'definido'}: uma série a mais nos dois primeiros exercícios.`);
  else if (extraSets) reasons.push('Bom condicionamento: uma série a mais nos dois primeiros exercícios.');
  if (starting) reasons.push('Começando: um exercício a menos e no máximo 3 séries por exercício. Quando ficar fácil, refaça o plano.');
  if (woman) {
    reasons.push(womanReps
      ? 'Mulher: duas repetições a mais e 15 s a menos de descanso (em média, mulheres recuperam mais rápido entre séries). Braços, peito e costas começam com carga proporcionalmente menor.'
      : 'Mulher: 15 s a menos de descanso (em média, mulheres recuperam mais rápido entre séries). Braços, peito e costas começam com carga proporcionalmente menor.');
  }
  if (teen) reasons.push('Menos de 18 anos: nada de séries pesadas; 10 a 15 repetições, cuidando da técnica.');
  if (over40) reasons.push('A partir dos 40: 15 s a mais de descanso nos exercícios grandes.');
  if (senior) reasons.push('60 anos ou mais: até 3 séries, 10 repetições ou mais, 30 s a mais de descanso nos exercícios grandes e máquinas primeiro, que dão mais apoio.');
  const firstLoads = startingLoads(routines, allowed, input);
  if (input.weightKg && firstLoads.length > 0) {
    reasons.push(`Pelo seu peso (${formatKg(input.weightKg)}), cada exercício já começa com uma carga sugerida: ${listText(firstLoads, 3)}.`);
  }
  return { routines, reasons };
}

/** "Supino reto 25 kg" para cada exercício com carga, na ordem das fichas, sem repetir. */
function startingLoads(routines: TemplateRoutine[], library: Exercise[], input: PlanInput): string[] {
  const bySlug = new Map(library.map((e) => [e.slug, e]));
  const out = new Map<string, string>();
  for (const ex of routines.flatMap((r) => r.exercises)) {
    const e = bySlug.get(ex.slug);
    const factor = e ? loadFactor({ muscle: e.muscle_group, sex: input.sex, age: input.age, fitness: input.fitness }) : 1;
    const load = e ? startingLoad(e.slug, e.equipment, input.weightKg, input.bodyType, factor) : null;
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
