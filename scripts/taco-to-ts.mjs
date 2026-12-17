// Gera src/nutrition/tacoFoods.ts a partir de supabase/migrations/0006_foods_taco.sql,
// para a base de alimentos vir junto com o app (funciona sem o SQL e offline).
import { readFileSync, writeFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/0006_foods_taco.sql', 'utf8');
const row = /^\s*\('([^']+)', '((?:[^']|'')+)', ([\d.]+), ([\d.]+), ([\d.]+), ([\d.]+), '((?:[^']|'')+)'\)/gm;
const foods = [...sql.matchAll(row)].map((m) => [m[1], m[2].replace(/''/g, "'"), +m[3], +m[4], +m[5], +m[6]]);
if (foods.length < 100) throw new Error(`só ${foods.length} alimentos lidos`);
const lines = foods.map((f) => `  ${JSON.stringify(f)},`).join('\n');
writeFileSync('src/nutrition/tacoFoods.ts', `// Gerado por scripts/taco-to-ts.mjs a partir de 0006_foods_taco.sql. Não editar à mão.
// TACO 4ª edição, NEPA/UNICAMP, 2011. Valores por 100 g: [slug, nome, kcal, proteína, carboidrato, gordura].
export const TACO_FOODS: ReadonlyArray<readonly [string, string, number, number, number, number]> = [
${lines}
];
`);
console.log(foods.length);
