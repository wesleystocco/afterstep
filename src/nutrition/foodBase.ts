import type { Food } from '../db/types';

/**
 * Base ampliada (mais de 5 mil alimentos), gerada por scripts/food-base/build.mjs a partir da TACO, da POF/IBGE,
 * do USDA (nomes traduzidos) e de estimativas de receita. Fica num arquivo à parte, baixado só quando a busca abre.
 */
export const BASE_SOURCES = [
  'TACO 4ª ed. (NEPA/UNICAMP)',
  'IBGE, POF 2008-2009',
  'USDA FoodData Central (SR Legacy), nome traduzido',
  'Estimativa de receita (kit de pratos)',
  'Estimativa de receita',
] as const;

export const BASE_PREFIX = 'taco:base-';

/** Ordem na busca: fontes brasileiras, depois estimativas, por último o USDA traduzido. */
export const SOURCE_TIER: Record<string, number> = {
  [BASE_SOURCES[0]]: 1, [BASE_SOURCES[1]]: 1, [BASE_SOURCES[3]]: 2, [BASE_SOURCES[4]]: 2, [BASE_SOURCES[2]]: 3,
};

type Row = [name: string, kcal: number, p: number, c: number, f: number, src: number, ml: 0 | 1, id: string];

const ML = new Set<string>();
/** Bebidas da base ampliada, medidas em ml. */
export const isBaseMl = (slug: string): boolean => ML.has(slug);

let loading: Promise<Food[]> | null = null;

export function loadFoodBase(): Promise<Food[]> {
  loading ??= import('./foodBaseData.json').then((mod) => {
    const data = (mod.default ?? mod) as { sources: string[]; foods: Row[] };
    return data.foods.map(([name, kcal, protein_g, carbs_g, fat_g, src, ml, id]) => {
      const slug = `base-${id}`;
      if (ml) ML.add(slug);
      return {
        id: `taco:${slug}`, slug, name, kcal, protein_g, carbs_g, fat_g,
        source: data.sources[src], updated_at: '2026-12-18T00:00:00.000Z', deleted_at: null, server_seq: null,
      };
    });
  }).catch((e) => {
    loading = null; // sem rede no primeiro acesso: tenta de novo na próxima busca
    throw e;
  });
  return loading;
}

/** Aviso curto da origem do valor, mostrado na busca. Alimentos curados do app não precisam. */
export function sourceNote(source: string): string | null {
  if (source === BASE_SOURCES[0]) return 'TACO';
  if (source === BASE_SOURCES[1]) return 'IBGE';
  if (source === BASE_SOURCES[2]) return 'USDA';
  if (source === BASE_SOURCES[3] || source === BASE_SOURCES[4]) return 'Estimativa';
  return null;
}
