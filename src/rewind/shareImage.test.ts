import type { Rewind } from './rewind';
import { IMAGE_SIZE, recapHighlights, rewindFileName, shareCardStats } from './shareImage';

const d: Rewind = {
  year: 2026, month: 11, workouts: 12, previousWorkouts: 9, minutes: 640, reps: 2480, volumeKg: 48250,
  favorite: { name: 'Supino reto', sets: 24 }, split: { upper: 60, lower: 30, core: 10 }, focus: 'upper',
  topMuscle: { name: 'Peito', sets: 22 }, bestDay: 4, records: 5, biggestJump: null,
};

describe('shareCardStats', () => {
  it('lists the month in four numbers, records when there are any', () => {
    expect(shareCardStats(d)).toEqual([
      { value: '12', label: 'treinos' }, { value: '640', label: 'minutos' },
      { value: '2.480', label: 'repetições' }, { value: '5', label: 'recordes' },
    ]);
  });
  it('shows the kilos instead when no record was beaten', () => {
    expect(shareCardStats({ ...d, records: 0 })[3]).toEqual({ value: '48.250', label: 'kg levantados' });
  });
});

describe('recapHighlights (o último slide e a imagem juntam tudo)', () => {
  it('gathers the highlights of the month in one list', () => {
    expect(recapHighlights({ ...d, biggestJump: { name: 'Supino reto', from: 60, to: 70 } })).toEqual([
      { label: 'Exercício do mês', value: 'Supino reto' },
      { label: 'Maior salto', value: 'Supino reto, 60 → 70 kg' },
      { label: 'Foco', value: 'Membros superiores' },
      { label: 'Mais trabalhado', value: 'Peito' },
      { label: 'Seu dia', value: 'Quinta' },
    ]);
  });
  it('leaves out what did not happen and adds the strongest month in the year', () => {
    const year = { ...d, period: 'year' as const, favorite: null, biggestJump: null, bestDay: null, bestMonth: { month: 9, workouts: 18 } };
    expect(recapHighlights(year)).toEqual([
      { label: 'Foco', value: 'Membros superiores' },
      { label: 'Mais trabalhado', value: 'Peito' },
      { label: 'Mês mais forte', value: 'Outubro' },
    ]);
  });
});

describe('formatos da imagem', () => {
  it('story is 1080 × 1920 and the square post is 1080 × 1080', () => {
    expect(IMAGE_SIZE.story).toEqual({ w: 1080, h: 1920 });
    expect(IMAGE_SIZE.post).toEqual({ w: 1080, h: 1080 });
  });
  it('names the file by period and format', () => {
    expect(rewindFileName('dezembro', 'story')).toBe('afterstep-rewind-dezembro-story.png');
    expect(rewindFileName('2026', 'post')).toBe('afterstep-rewind-2026-quadrado.png');
  });
});
