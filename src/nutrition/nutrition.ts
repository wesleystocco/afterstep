import { db, newId } from '../db/local';
import { saveRow, softDelete } from '../db/repo';
import type { Food, Meal, MealEntry, Profile } from '../db/types';
import { saveProfile } from '../profile/profile';
import { TACO_FOODS } from './tacoFoods';
import { EVERYDAY_FOODS, EVERYDAY_SOURCE, foodInfo, type FoodTag, type FoodUnit } from './everydayFoods';
import { isBaseMl, loadFoodBase, SOURCE_TIER } from './foodBase';

/** Prefixo dos alimentos que vêm com o app: não existem no servidor, então o registro não guarda referência. */
const BUILT_IN = 'taco:';
const builtIn: Food[] = [
  ...TACO_FOODS.map(([slug, name, kcal, protein_g, carbs_g, fat_g]) => ({
    id: BUILT_IN + slug, slug, name, kcal, protein_g, carbs_g, fat_g,
    source: 'TACO 4ª ed.', updated_at: '2011-01-01T00:00:00.000Z', deleted_at: null, server_seq: null,
  })),
  ...EVERYDAY_FOODS.map(([slug, name, kcal, protein_g, carbs_g, fat_g]) => ({
    id: BUILT_IN + slug, slug, name, kcal, protein_g, carbs_g, fat_g,
    source: EVERYDAY_SOURCE, updated_at: '2026-12-18T00:00:00.000Z', deleted_at: null, server_seq: null,
  })),
];

const fold0 = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TAGS_BY_NAME = new Map(builtIn.map((f) => [fold0(f.name), foodInfo(f.slug).tags]));

/** Marcas (álcool, açúcar, fritura…) de um registro, achadas pelo nome; alimento criado à mão não tem. */
export const entryTags = (name: string): FoodTag[] => TAGS_BY_NAME.get(fold0(name)) ?? guessTags(fold0(name));

// Alimentos da base ampliada não têm marcas prontas: as marcas saem do nome, para os avisos do dia valerem também.
const ALCOHOL = /\b(vinho|cerveja|chope|cachaca|aguardente|licor|vodca|vodka|uisque|whisky|rum|gim|gin|conhaque|saque|caipirinha|caipiroska|quentao|espumante|champanhe|tequila|martini|bebida alcoolica)\b/;
const NOT_ALCOHOL = /levedo|sem alcool|vinagre|para culinaria/;
const BATIDA = /^batida\b/; // "Manteiga, batida" é outra coisa
const SWEET_DRINK = /refrigerante|nectar|suco .*(adocad|industrializad|em po)|achocolatado (pronto|liquido)|cha gelado|energetico|bebida (sabor|esportiva|de soja)|xarope|limonada|(refresco|xarope|suco) de groselha/;
const DIET = /\b(diet|zero|light|sem acucar|baixa caloria|aspartame|sacarina|sucralose|stevia)\b/;
const SWEET = /brigadeiro|pudim|sorvete|chocolate|achocolatado|\bbolo\b|\bbala\b|pirulito|mousse|geleia|goiabada|pacoca|pe de moleque|doce de|biscoito recheado|recheado de chocolate|torta doce|quindim|cocada|rapadura|marshmallow|calda|cobertura|confeito|leite condensado|rosquinha|sonho\b|churros|^doce\b|(biscoito|bolacha|pao),? doce/;
const NOT_SWEET = /^caqui|batata-doce|batata doce|bolo de carne|bolo de arroz|molho doce|agua doce/;
const NOT_FRIED = /sem oleo/;
const FRIED = /\bfrit[oa]s?\b|empanad|batata chips|chips de|salgadinho|coxinha|pastel frito|torresmo|nuggets|a milanesa/;
function guessTags(n: string): FoodTag[] {
  const tags: FoodTag[] = [];
  if ((ALCOHOL.test(n) || BATIDA.test(n)) && !NOT_ALCOHOL.test(n)) tags.push('alcool');
  if (SWEET_DRINK.test(n) && !DIET.test(n)) tags.push('acucar');
  if (SWEET.test(n) && !NOT_SWEET.test(n) && !tags.includes('acucar')) tags.push('doce');
  if (FRIED.test(n) && !NOT_FRIED.test(n)) tags.push('frito');
  return tags;
}

const BY_SLUG = new Map(builtIn.map((f) => [f.slug, f]));
/** Alimento que vem com o app, pelo slug (o cardápio de exemplo monta só com eles). */
export const builtInFood = (slug: string): Food | undefined => BY_SLUG.get(slug);

/** Unidade de um alimento da base: líquidos em ml. */
export const unitOf = (food: Pick<Food, 'slug'>): FoodUnit => (isBaseMl(food.slug) ? 'ml' : foodInfo(food.slug).unit);
const unitField = (unit?: FoodUnit): { unit?: 'ml' } => (unit === 'ml' ? { unit: 'ml' } : {});

export const MEALS: Array<{ key: Meal; label: string }> = [
  { key: 'cafe', label: 'Café da manhã' },
  { key: 'almoco', label: 'Almoço' },
  { key: 'lanche', label: 'Lanche' },
  { key: 'jantar', label: 'Jantar' },
];
export const mealLabel = (m: Meal): string => MEALS.find((x) => x.key === m)?.label ?? m;
export const isMeal = (m: unknown): m is Meal => MEALS.some((x) => x.key === m);

/** Refeição mais provável pela hora: até 10h café, até 15h almoço, até 18h lanche, depois jantar. */
export function mealNow(d: Date = new Date()): Meal {
  const h = d.getHours();
  return h < 10 ? 'cafe' : h < 15 ? 'almoco' : h < 18 ? 'lanche' : 'jantar';
}

export interface Macros {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

const r1 = (v: number): number => Math.round(v * 10 + 1e-9) / 10;
const MAX_GRAMS = 5000;

/** Valores da porção a partir dos valores por 100 g, com uma casa decimal. */
export function portion(per100: Macros, grams: number): Macros {
  const k = grams / 100;
  return { kcal: r1(per100.kcal * k), protein_g: r1(per100.protein_g * k), carbs_g: r1(per100.carbs_g * k), fat_g: r1(per100.fat_g * k) };
}

function checkGrams(grams: number): void {
  if (!Number.isFinite(grams) || grams <= 0 || grams > MAX_GRAMS) throw new Error('gramas: use de 1 a 5000 g');
}

/** Registra uma porção de um alimento da base, guardando uma cópia dos valores. */
export async function addFood(food: Pick<Food, 'id' | 'name'> & Macros & { unit?: FoodUnit }, grams: number, meal: Meal, day: string): Promise<MealEntry> {
  checkGrams(grams);
  return saveRow('meal_entries', {
    id: newId(), day, meal, name: food.name, grams: r1(grams), ...portion(food, grams),
    food_id: !food.id || food.id.startsWith(BUILT_IN) ? null : food.id, ...unitField(food.unit),
  });
}

export interface ManualFood extends Macros {
  name: string;
  grams: number;
  unit?: FoodUnit;
}

/** "Criar alimento manualmente": os valores digitados são os da porção inteira. */
export async function addManual(input: ManualFood, meal: Meal, day: string): Promise<MealEntry> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name || name.length > 120) throw new Error('nome: escreva o nome do alimento');
  checkGrams(input.grams);
  const values = [input.kcal, input.protein_g, input.carbs_g, input.fat_g];
  if (values.some((v) => !Number.isFinite(v) || v < 0) || input.kcal > 50000) throw new Error('valores: use números a partir de 0');
  return saveRow('meal_entries', {
    id: newId(), day, meal, name, grams: r1(input.grams),
    kcal: r1(input.kcal), protein_g: r1(input.protein_g), carbs_g: r1(input.carbs_g), fat_g: r1(input.fat_g), food_id: null,
    ...unitField(input.unit),
  });
}

/** Muda a porção de um registro, mantendo a proporção dos valores copiados. */
export async function updateGrams(entry: MealEntry, grams: number): Promise<MealEntry> {
  checkGrams(grams);
  const k = grams / entry.grams;
  const { dirty: _d, user_id: _u, updated_at: _t, server_seq: _s, ...rest } = entry;
  return saveRow('meal_entries', {
    ...rest, grams: r1(grams),
    kcal: r1(entry.kcal * k), protein_g: r1(entry.protein_g * k), carbs_g: r1(entry.carbs_g * k), fat_g: r1(entry.fat_g * k),
  });
}

/** "Repetir de ontem": copia os registros (valores já copiados, porção e ml) para outra refeição e dia. */
export async function copyEntries(from: MealEntry[], meal: Meal, day: string): Promise<void> {
  for (const e of from) {
    await saveRow('meal_entries', {
      id: newId(), day, meal, name: e.name, grams: e.grams,
      kcal: e.kcal, protein_g: e.protein_g, carbs_g: e.carbs_g, fat_g: e.fat_g, food_id: e.food_id, ...unitField(e.unit),
    });
  }
}

export const removeEntry = (id: string): Promise<void> => softDelete('meal_entries', id);

export async function listDay(day: string): Promise<MealEntry[]> {
  const rows = await db.meal_entries.where('day').equals(day).toArray();
  return rows.filter((r) => r.deleted_at === null).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
}

export function foodTotals(entries: Macros[]): Macros {
  const t = entries.reduce(
    (a, e) => ({ kcal: a.kcal + e.kcal, protein_g: a.protein_g + e.protein_g, carbs_g: a.carbs_g + e.carbs_g, fat_g: a.fat_g + e.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
  return { kcal: r1(t.kcal), protein_g: r1(t.protein_g), carbs_g: r1(t.carbs_g), fat_g: r1(t.fat_g) };
}

export function byMeal(entries: MealEntry[]): Record<Meal, MealEntry[]> {
  const out = { cafe: [], almoco: [], lanche: [], jantar: [] } as Record<Meal, MealEntry[]>;
  for (const e of entries) out[e.meal]?.push(e);
  return out;
}

const fold = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

async function allFoods(): Promise<Food[]> {
  // Base do servidor primeiro; a base que vem com o app cobre o que ainda não sincronizou.
  const synced = await db.foods.toArray();
  const known = new Set(synced.map((f) => f.slug));
  return [...synced, ...builtIn.filter((f) => !known.has(f.slug))].filter((f) => f.deleted_at === null);
}

/** Nome sem acento de cada alimento da base ampliada, calculado uma vez só. */
const FOLDED = new Map<string, string>();
async function baseFoods(): Promise<Food[]> {
  try {
    const base = await loadFoodBase();
    if (FOLDED.size === 0) for (const f of base) FOLDED.set(f.id, fold(f.name));
    return base;
  } catch {
    return []; // sem a base ampliada a busca continua com a base curada
  }
}

const COMMON = [
  'arroz-branco-cozido', 'feijao-carioca', 'frango-peito-grelhado', 'ovo-cozido', 'pao-frances', 'banana-prata',
  'carne-moida', 'batata-doce-cozida', 'aveia-flocos', 'iogurte-natural', 'queijo-minas-frescal', 'maca',
];

/** Alimentos do dia a dia, mostrados antes de a pessoa digitar. */
export async function commonFoods(): Promise<Food[]> {
  const all = await allFoods();
  return COMMON.flatMap((slug) => all.filter((f) => f.slug === slug));
}

/** Busca na base sem acento, sem diferenciar maiúsculas e sem depender da ordem das palavras. */
export async function searchFoods(query: string, limit = 40): Promise<Food[]> {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const curated = await allFoods();
  const base = await baseFoods();
  const folded = (f: Food) => FOLDED.get(f.id) ?? fold(f.name);
  const hits = [...curated, ...base].filter((f) => {
    const n = folded(f);
    return words.every((w) => n.includes(w));
  });
  const first = words[0];
  const starts = (f: Food) => Number(!folded(f).startsWith(first));
  // A base curada (com porções prontas) vem antes da ampliada. Dentro de cada uma, o que começa com a palavra
  // e os do dia a dia (pão francês antes de pão sírio) vêm primeiro; na ampliada, as fontes brasileiras, depois as
  // estimativas e por último o USDA traduzido.
  const common = (f: Food) => Number(!COMMON.includes(f.slug));
  const tier = (f: Food) => SOURCE_TIER[f.source] ?? 0;
  const extra = (f: Food) => Number(tier(f) > 0);
  return hits
    .sort((a, b) => extra(a) - extra(b) || starts(a) - starts(b) || common(a) - common(b) || tier(a) - tier(b) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, limit);
}

export interface RecentFood extends Macros {
  name: string;
  food_id: string | null;
  lastGrams: number;
  unit: FoodUnit;
}

/** Alimentos usados por último, um por nome, com valores por 100 g calculados do próprio registro. */
export async function recentFoods(limit = 20): Promise<RecentFood[]> {
  const rows = (await db.meal_entries.toArray())
    .filter((r) => r.deleted_at === null && r.grams > 0)
    .sort((a, b) => b.day.localeCompare(a.day) || b.updated_at.localeCompare(a.updated_at));
  const seen = new Set<string>();
  const out: RecentFood[] = [];
  for (const r of rows) {
    const key = fold(r.name);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: r.name, food_id: r.food_id, lastGrams: r.grams, unit: r.unit === 'ml' ? 'ml' : 'g', ...portion({ kcal: r.kcal, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g }, 10000 / r.grams) });
    if (out.length >= limit) break;
  }
  return out;
}

/** Os sete dias (segunda a domingo) da semana de um dia local YYYY-MM-DD. */
export function weekDays(day: string): string[] {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const monday = new Date(y, m - 1, d - ((date.getDay() + 6) % 7));
  const pad = (n: number) => String(n).padStart(2, '0');
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  });
}

export function shiftDay(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const x = new Date(y, m - 1, d + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export interface Goals {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

export const getGoals = (p: Profile | undefined | null): Goals => ({
  kcal: p?.kcal_goal ?? null, protein: p?.protein_goal_g ?? null, carbs: p?.carbs_goal_g ?? null, fat: p?.fat_goal_g ?? null,
});

const inRange = (v: number | null, min: number, max: number) => v === null || (Number.isInteger(v) && v >= min && v <= max);

/** Metas são digitadas pela pessoa: o app guarda, não prescreve. */
export async function setGoals(g: Goals): Promise<void> {
  if (!inRange(g.kcal, 500, 10000)) throw new Error('calorias: use de 500 a 10000 kcal');
  for (const [v, label] of [[g.protein, 'proteína'], [g.carbs, 'carboidratos'], [g.fat, 'gorduras']] as const) {
    if (!inRange(v, 0, 1000)) throw new Error(`${label}: use de 0 a 1000 g`);
  }
  await saveProfile({ kcal_goal: g.kcal, protein_goal_g: g.protein, carbs_goal_g: g.carbs, fat_goal_g: g.fat });
}

/**
 * Estimativa, não orientação nutricional: proteína 1,8 g/kg (ou 20% das calorias sem peso),
 * gordura 25% das calorias e o resto em carboidratos.
 */
export function suggestGoals(kcal: number, weightKg: number | null): { protein: number; fat: number; carbs: number } {
  const protein = Math.round(weightKg ? 1.8 * weightKg : (0.2 * kcal) / 4);
  const fat = Math.round((0.25 * kcal) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}
