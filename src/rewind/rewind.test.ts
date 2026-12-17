import type { Exercise, SetLog, WorkoutSession } from '../db/types';
import { buildRewind, rewindMonth, rewindYear } from './rewind';

const ex = (id: string, name: string, muscle_group: string): Exercise =>
  ({ id, slug: id, name, muscle_group, equipment: null, updated_at: '', deleted_at: null, server_seq: 1 });
const EX = [ex('sup', 'Supino reto', 'Peito'), ex('rem', 'Remada curvada', 'Costas'), ex('agc', 'Agachamento livre', 'Pernas'), ex('pra', 'Prancha', 'Core')];

const base = { user_id: 'u1', updated_at: '', deleted_at: null, server_seq: 1, dirty: 0 as const };
const session = (id: string, start: string, minutes: number, status: WorkoutSession['status'] = 'finished'): WorkoutSession => ({
  ...base, id, routine_id: null, routine_name: 'A', status, rating: null,
  started_at: start, ended_at: new Date(new Date(start).getTime() + minutes * 60000).toISOString(),
});
let n = 0;
const set = (session_id: string, exercise_id: string, load_kg: number, reps: number): SetLog =>
  ({ ...base, id: `l${n++}`, session_id, exercise_id, set_index: 0, load_kg, reps, rir: null, done_at: '' });

// Dezembro de 2026: três treinos (duas quintas e uma terça); novembro: um treino.
const sessions = [
  session('d1', '2026-12-03T18:00:00', 50), session('d2', '2026-12-08T18:00:00', 60), session('d3', '2026-12-10T18:00:00', 40),
  session('n1', '2026-11-20T18:00:00', 45), session('x', '2026-12-11T18:00:00', 30, 'discarded'),
];
const sets = [
  set('d1', 'sup', 60, 10), set('d1', 'sup', 60, 8), set('d1', 'rem', 50, 10),
  set('d2', 'sup', 62.5, 8), set('d2', 'agc', 80, 6), set('d2', 'pra', 0, 1),
  set('d3', 'rem', 55, 10), set('d3', 'sup', 65, 6),
  set('n1', 'agc', 70, 10), set('x', 'agc', 100, 10),
];

describe('buildRewind', () => {
  const r = buildRewind({ sessions, sets, exercises: EX, year: 2026, month: 11 });

  it('counts only the finished workouts of the month, with their minutes, reps and kilos', () => {
    expect(r.workouts).toBe(3);
    expect(r.minutes).toBe(150);
    expect(r.reps).toBe(59);
    expect(r.volumeKg).toBe(60 * 18 + 50 * 10 + 62.5 * 8 + 80 * 6 + 55 * 10 + 65 * 6);
    expect(r.previousWorkouts).toBe(1);
  });

  it('counts the exercises that beat their best load and the biggest jump of the month', () => {
    // Recorde: carga acima da melhor de antes (supino 62,5 e 65, remada 55, agachamento 80). A primeira vez não conta.
    expect(r.records).toBe(4);
    // Salto: da melhor carga antes do mês (ou da primeira do mês) até a maior do mês.
    expect(r.biggestJump).toEqual({ name: 'Agachamento livre', from: 70, to: 80 });
  });

  it('counts body weight in push-ups when it is known', () => {
    const withPush = buildRewind({ sessions, sets: [...sets, set('d1', 'flexao', 0, 10)], exercises: [...EX, ex('flexao', 'Flexão', 'Peito')], year: 2026, month: 11, bodyKg: 70 });
    expect(withPush.volumeKg).toBeCloseTo(r.volumeKg + 448);
  });

  it('finds the favorite exercise by number of sets', () => {
    expect(r.favorite).toEqual({ name: 'Supino reto', sets: 4 });
  });

  it('splits the sets between upper body, lower body and core and names the leading muscle', () => {
    expect(r.split).toEqual({ upper: 6, lower: 1, core: 1 });
    expect(r.focus).toBe('upper');
    expect(r.topMuscle).toEqual({ name: 'Peito', sets: 4 });
  });

  it('calls the month balanced when no region leads by 10 points', () => {
    const two = [set('d1', 'sup', 60, 10), set('d1', 'agc', 80, 6)];
    expect(buildRewind({ sessions, sets: two, exercises: EX, year: 2026, month: 11 }).focus).toBe('balanced');
  });

  it('names the weekday trained most', () => {
    expect(r.bestDay).toBe(4); // quinta
  });

  it('is empty for a month without workouts', () => {
    const e = buildRewind({ sessions, sets, exercises: EX, year: 2026, month: 9 });
    expect([e.workouts, e.favorite, e.focus]).toEqual([0, null, null]);
  });
});

describe('rewindMonth', () => {
  it('shows last month during the first week, then the month so far', () => {
    expect(rewindMonth(new Date(2026, 11, 3))).toEqual({ year: 2026, month: 10, closed: true });
    expect(rewindMonth(new Date(2027, 0, 5))).toEqual({ year: 2026, month: 11, closed: true });
    expect(rewindMonth(new Date(2026, 11, 17))).toEqual({ year: 2026, month: 11, closed: false });
  });
});

describe('Rewind do ano', () => {
  const y = buildRewind({ sessions, sets, exercises: EX, year: 2026 });
  it('adds up every finished workout of the year and names the strongest month', () => {
    expect(y.period).toBe('year');
    expect(y.workouts).toBe(4);
    expect(y.minutes).toBe(195);
    expect(y.previousWorkouts).toBe(0);
    expect(y.bestMonth).toEqual({ month: 11, workouts: 3 });
    expect(y.favorite?.name).toBe('Supino reto');
  });
  it('counts records across the year, after the first time of each exercise', () => {
    expect(y.records).toBe(4);
  });
  it('opens from 15 December through the first week of January', () => {
    expect(rewindYear(new Date(2026, 11, 14))).toBeNull();
    expect(rewindYear(new Date(2026, 11, 15))).toEqual({ year: 2026, closed: false });
    expect(rewindYear(new Date(2027, 0, 3))).toEqual({ year: 2026, closed: true });
    expect(rewindYear(new Date(2027, 0, 8))).toBeNull();
  });
});
