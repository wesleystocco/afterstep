import type { Exercise } from '../db/types';
import { listGroups, searchExercises } from './library';

const ex = (name: string, group: string, over: Partial<Exercise> = {}): Exercise => ({
  id: name, slug: name.toLowerCase().replace(/ /g, '-'), name, muscle_group: group, equipment: null,
  updated_at: '2026-01-01T00:00:00.000Z', deleted_at: null, server_seq: 1, ...over,
});

const all = [
  ex('Supino reto', 'Peito'), ex('Supino inclinado', 'Peito'), ex('Tríceps corda', 'Tríceps'),
  ex('Agachamento livre', 'Pernas'), ex('Abdominal', 'Core', { deleted_at: '2026-02-01T00:00:00.000Z' }),
];

describe('searchExercises', () => {
  it('matches by name fragment', () => {
    expect(searchExercises(all, 'supino', null).map((e) => e.name)).toEqual(['Supino inclinado', 'Supino reto']);
  });
  it('ignores accents and case', () => {
    expect(searchExercises(all, 'triceps', null)).toEqual(searchExercises(all, 'TRÍCEPS', null));
    expect(searchExercises(all, 'triceps', null)).toHaveLength(1);
  });
  it('filters by group', () => {
    expect(searchExercises(all, '', 'Pernas').map((e) => e.name)).toEqual(['Agachamento livre']);
  });
  it('hides deleted exercises and sorts by name', () => {
    const names = searchExercises(all, '', null).map((e) => e.name);
    expect(names).not.toContain('Abdominal');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  });
});

describe('listGroups', () => {
  it('lists distinct groups of live exercises', () => {
    expect(listGroups(all)).toEqual(['Pernas', 'Peito', 'Tríceps'].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  });
});
