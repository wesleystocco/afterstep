import { db, resetLocalData, setMeta } from '../db/local';
import { saveMeasurement } from '../body/body';
import { setOptional } from '../profile/profile';
import type { Routine } from '../db/types';
import { createRoutine } from '../train/routines';
import { finishSession, logSet, startSession } from '../session/session';
import { coachCard, greeting, pickToday } from './today';

const routine = (id: string, day: number | null): Routine => ({
  id, user_id: 'u1', name: id, day_of_week: day, origin: 'manual', position: 0,
  updated_at: '', deleted_at: null, server_seq: null, dirty: 0,
});

describe('pickToday', () => {
  const list = [routine('Upper A', 2), routine('Lower A', 3)];
  it('returns the routine planned for the weekday', () => {
    expect(pickToday(list, 2)?.id).toBe('Upper A');
  });
  it('returns undefined on a rest day', () => {
    expect(pickToday(list, 6)).toBeUndefined();
  });
});

describe('greeting', () => {
  it('follows the hour of the day', () => {
    expect(greeting(8)).toBe('Bom dia');
    expect(greeting(15)).toBe('Boa tarde');
    expect(greeting(21)).toBe('Boa noite');
    expect(greeting(0)).toBe('Boa noite');
  });
});

describe('coachCard', () => {
  beforeEach(async () => {
    await resetLocalData();
    await setMeta('user_id', 'u1');
    await setOptional('health', true);
    await db.exercises.bulkPut([
      { id: 'x1', slug: 'supino', name: 'Supino reto', muscle_group: 'T', equipment: null, updated_at: '', deleted_at: null, server_seq: 1 },
    ]);
  });

  it('is null when there is no finished session yet', async () => {
    const id = await createRoutine({ name: 'A', dayOfWeek: 2, items: [{ exerciseId: 'x1', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    const { getRoutineWithExercises } = await import('../train/routines');
    const data = (await getRoutineWithExercises(id))!;
    expect(await coachCard(data.items)).toBeNull();
  });

  it('falls back to a first load from body weight when nothing has history', async () => {
    await db.exercises.update('x1', { slug: 'supino-reto', equipment: 'Barra' });
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await setOptional('body', true);
    const id = await createRoutine({ name: 'A', dayOfWeek: 2, items: [{ exerciseId: 'x1', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    const { getRoutineWithExercises } = await import('../train/routines');
    const card = (await coachCard((await getRoutineWithExercises(id))!.items))!;
    expect(card.suggestion).toMatchObject({ load: 25, reps: 8, reason: 'start' });
    expect(card.text).toContain('pelo seu peso (67 kg)');
  });

  it('suggests the first exercise that has history', async () => {
    const id = await createRoutine({ name: 'A', dayOfWeek: 2, items: [{ exerciseId: 'x1', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    const session = await startSession(id);
    await logSet({ sessionId: session, exerciseId: 'x1', setIndex: 0, loadText: '60', repsText: '10', rir: 2 });
    await logSet({ sessionId: session, exerciseId: 'x1', setIndex: 1, loadText: '60', repsText: '10', rir: 3 });
    await finishSession(session, null);
    const { getRoutineWithExercises } = await import('../train/routines');
    const card = (await coachCard((await getRoutineWithExercises(id))!.items))!;
    expect(card).toMatchObject({ exerciseId: 'x1', exerciseName: 'Supino reto' });
    expect(card.suggestion).toEqual({ load: 62.5, reps: 8, reason: 'progress' });
    expect(card.text).toContain('62,5 kg × 8');
  });

  it('keeps today\'s load when the check-in says the day is hard', async () => {
    const { saveCheckIn } = await import('../checkin/checkin');
    const id = await createRoutine({ name: 'A', dayOfWeek: 2, items: [{ exerciseId: 'x1', sets: 2, repsMin: 8, repsMax: 10, restSeconds: 90 }] });
    const session = await startSession(id);
    await logSet({ sessionId: session, exerciseId: 'x1', setIndex: 0, loadText: '60', repsText: '10', rir: 2 });
    await logSet({ sessionId: session, exerciseId: 'x1', setIndex: 1, loadText: '60', repsText: '10', rir: 3 });
    await finishSession(session, null);
    await saveCheckIn({ sleep: 1, energy: 3, soreness: 2, mood: null });
    const { getRoutineWithExercises } = await import('../train/routines');
    const card = (await coachCard((await getRoutineWithExercises(id))!.items))!;
    expect(card.suggestion).toMatchObject({ load: 60, reps: 10, reason: 'readiness' });
    expect(card.text).toBe('Check-in de hoje: sono ruim, dor forte. Mantenha a carga de hoje (60 kg). Isto não é avaliação de saúde.');
  });
});
