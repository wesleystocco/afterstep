import type { Exercise } from '../db/types';

const collator = new Intl.Collator('pt-BR');

const fold = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function searchExercises(all: Exercise[], query: string, group: string | null): Exercise[] {
  const q = fold(query);
  return all
    .filter((e) => e.deleted_at === null)
    .filter((e) => group === null || e.muscle_group === group)
    .filter((e) => q === '' || fold(e.name).includes(q))
    .sort((a, b) => collator.compare(a.name, b.name));
}

export function listGroups(all: Exercise[]): string[] {
  return [...new Set(all.filter((e) => e.deleted_at === null).map((e) => e.muscle_group))].sort(collator.compare);
}
