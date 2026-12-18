import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { db, resetLocalData, setMeta } from '../db/local';
import { saveMeasurement } from '../body/body';
import { saveRow } from '../db/repo';
import { defaultConsent, saveProfile, setOptional } from '../profile/profile';
import { Finish } from './Finish';
import { finishSession, logSet, startSession } from './session';
import { SessionScreen } from './SessionScreen';
import { SummaryScreen } from './SummaryScreen';

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/sessao/:id" element={<SessionScreen />} />
      <Route path="/sessao/:id/resumo" element={<SummaryScreen />} />
      <Route path="/sessao/:id/encerrar" element={<Finish />} />
      <Route path="*" element={null} />
    </Routes>
    <Where />
  </MemoryRouter>,
);

async function plan() {
  await saveRow('routines', { id: 'r1', name: 'Upper A', day_of_week: 1, origin: 'manual', position: 0 });
  for (const [i, [id, name]] of [['e1', 'Remada curvada'], ['e2', 'Supino reto']].entries()) {
    await db.exercises.put({ id, slug: id, name, muscle_group: 'Costas', equipment: 'Barra', updated_at: '', deleted_at: null, server_seq: i + 1 });
    await saveRow('routine_exercises', { id: `re${i}`, routine_id: 'r1', exercise_id: id, position: i, sets: 2, reps_min: 8, reps_max: 12, rest_seconds: 90 });
  }
  return startSession('r1');
}

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('Sessão de treino', () => {
  it('shows the exercise, the set number, load and reps wells and the next exercise', async () => {
    const id = await plan();
    at(`/sessao/${id}`);
    expect(await screen.findByRole('heading', { name: 'Remada curvada' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver como fazer Remada curvada (abre o YouTube)' })).toBeTruthy();
    expect(screen.getByText('Série 1 de 2')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Carga (kg)' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Repetições' })).toBeTruthy();
    expect(screen.getByText(/A seguir/).textContent).toContain('Supino reto');
    const progress = screen.getByRole('progressbar', { name: 'Progresso do treino' });
    expect(progress.getAttribute('aria-valuenow')).toBe('0');
  });

  it('explains in plain words what repetições de sobra means', async () => {
    at(`/sessao/${await plan()}`);
    const group = await screen.findByRole('group', { name: 'Repetições de sobra' });
    expect(group.getAttribute('aria-describedby')).toBe('rir-help');
    expect(document.getElementById('rir-help')?.textContent).toBe('Quantas ainda daria para fazer. O Coach só sobe a carga quando sobram 2 ou mais.');
  });

  it('keeps the signs to stop the workout one tap away', async () => {
    at(`/sessao/${await plan()}`);
    const note = await screen.findByRole('group', { name: 'Quando parar' });
    expect(note.textContent).toContain('dor no peito');
    expect(note.textContent).toContain('procure atendimento');
  });

  it('completing a set lists it, advances the set and starts the rest ring that can be skipped', async () => {
    const id = await plan();
    at(`/sessao/${id}`);
    const load = await screen.findByRole('textbox', { name: 'Carga (kg)' });
    fireEvent.change(load, { target: { value: '62,5' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Repetições' }), { target: { value: '8' } });
    fireEvent.click(within(screen.getByRole('group', { name: 'Repetições de sobra' })).getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série' }));
    const done = await screen.findByRole('list', { name: 'Séries feitas' });
    expect(within(done).getByText('62,5 kg × 8')).toBeTruthy();
    expect(within(done).getByText('RIR 2')).toBeTruthy();
    expect(await screen.findByText('Série 2 de 2')).toBeTruthy();
    const rest = screen.getByRole('timer', { name: 'Descanso' });
    expect(rest.textContent).toMatch(/^01:30Descanso de 01:30/);
    fireEvent.click(screen.getByRole('button', { name: 'Pular descanso' }));
    await waitFor(() => expect(screen.queryByRole('timer', { name: 'Descanso' })).toBeNull());
    expect(screen.getByRole('progressbar', { name: 'Progresso do treino' }).getAttribute('aria-valuenow')).toBe('25');
  });
});

describe('Resumo do treino', () => {
  it('shows the volume, the stats strip, the records and a 1 to 5 rating that saves', async () => {
    const id = await plan();
    await logSet({ sessionId: id, exerciseId: 'e1', setIndex: 0, loadText: '60', repsText: '10', rir: 2 });
    await logSet({ sessionId: id, exerciseId: 'e1', setIndex: 1, loadText: '60', repsText: '10', rir: 1 });
    await finishSession(id, null);
    at(`/sessao/${id}/resumo`);
    const hero = await screen.findByRole('region', { name: 'Volume total' });
    await waitFor(() => expect(hero.textContent).toContain('1.200'));
    const stats = screen.getByRole('list', { name: 'Números do treino' });
    expect(within(stats).getByText('2 de 4')).toBeTruthy();
    const stars = screen.getByRole('radiogroup', { name: 'Nota do treino' });
    fireEvent.click(within(stars).getByRole('radio', { name: '4 de 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'));
    expect((await db.workout_sessions.get(id))?.rating).toBe(4);
  });
});

describe('Resumo do treino: arte do equipamento', () => {
  it('draws the equipment the workout used most and marks it as done', async () => {
    const id = await plan();
    await logSet({ sessionId: id, exerciseId: 'e1', setIndex: 0, loadText: '60', repsText: '10', rir: 2 });
    await finishSession(id, null);
    const { container } = at(`/sessao/${id}/resumo`);
    await screen.findByRole('region', { name: 'Volume total' });
    await waitFor(() => expect(container.querySelector('.summary__art svg')?.getAttribute('data-gear')).toBe('barbell'));
    expect(container.querySelector('.summary__art svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Concluído')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Bom trabalho' })).toBeTruthy();
  });
});

describe('Encerrar treino', () => {
  it('shows the progress ring and numbers so far, and ending saves and opens the summary', async () => {
    const id = await plan();
    await logSet({ sessionId: id, exerciseId: 'e1', setIndex: 0, loadText: '60', repsText: '10', rir: 2 });
    at(`/sessao/${id}/encerrar`);
    expect(await screen.findByRole('heading', { name: 'Encerrar o treino?' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Séries feitas' }).getAttribute('aria-valuenow')).toBe('25');
    const nums = screen.getByRole('list', { name: 'Treino até agora' });
    expect(within(nums).getByText('1 de 2')).toBeTruthy();
    expect(within(nums).getByText('3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar e salvar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(`/sessao/${id}/resumo`));
    expect((await db.workout_sessions.get(id))?.status).toBe('finished');
  });

  it('discarding asks first, then deletes the workout and goes home', async () => {
    const id = await plan();
    at(`/sessao/${id}/encerrar`);
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar este treino' }));
    expect(await screen.findByRole('heading', { name: 'Descartar este treino?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar este treino' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/'));
    expect((await db.workout_sessions.get(id))?.status).toBe('discarded');
  });
});

// Datas recentes: depois de 14 dias sem o exercício a sugestão vira volta de pausa.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

describe('Sessão: dica do Coach', () => {
  it('starts a never-done exercise from a load based on body weight', async () => {
    const id = await plan();
    await db.exercises.update('e1', { slug: 'remada-curvada' });
    await saveMeasurement({ weightKg: 80, source: 'Manual' });
    await setOptional('body', true);
    at(`/sessao/${id}`);
    const tip = await screen.findByText(/Primeira vez: 27,5 kg × 8 pelo seu peso/);
    expect(tip.closest('.session__tip')!.getAttribute('data-reason')).toBe('start');
    await waitFor(() => expect((screen.getByRole('textbox', { name: 'Carga (kg)' }) as HTMLInputElement).value).toBe('27,5'));
  });

  it('points to Corpo when a first load could come from a weight not registered yet', async () => {
    const id = await plan();
    await db.exercises.update('e1', { slug: 'remada-curvada' });
    at(`/sessao/${id}`);
    const link = await screen.findByRole('link', { name: 'Corpo' });
    expect(link.getAttribute('href')).toBe('/corpo');
  });

  it('tells to lower the load after two hard sessions, marked for its own look', async () => {
    let id = await plan();
    for (const day of [daysAgo(4), daysAgo(2)]) {
      for (let k = 0; k < 2; k++) await logSet({ sessionId: id, exerciseId: 'e1', setIndex: k, loadText: '60', repsText: '6', rir: 0 });
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
      id = await startSession('r1');
    }
    at(`/sessao/${id}`);
    const tip = await screen.findByText(/Baixar para 55 kg × 8/);
    expect(tip.closest('.session__tip')!.getAttribute('data-reason')).toBe('reduce');
  });

  it('explains the rule behind the tip when it is tapped', async () => {
    let id = await plan();
    for (const day of [daysAgo(4), daysAgo(2)]) {
      for (let k = 0; k < 2; k++) await logSet({ sessionId: id, exerciseId: 'e1', setIndex: k, loadText: '60', repsText: '6', rir: 0 });
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
      id = await startSession('r1');
    }
    at(`/sessao/${id}`);
    const tip = (await screen.findByText(/Baixar para 55 kg × 8/)).closest('button')!;
    expect(tip.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tip);
    expect(tip.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Nas duas últimas vezes ficou abaixo de 8 repetições. Baixe para 55 kg e capriche na técnica.')).toBeTruthy();
  });
});

describe('Sessão: vibração', () => {
  async function doSet() {
    const id = await plan();
    at(`/sessao/${id}`);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Carga (kg)' }), { target: { value: '60' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Repetições' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série' }));
    await screen.findByRole('timer', { name: 'Descanso' });
  }

  it('beeps when the rest runs out only if the sound is turned on', async () => {
    const { fakeAudio } = await import('../fx/fakeAudio');
    const audio = fakeAudio();
    try {
      await setMeta('rest_sound', true);
      await doSet();
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 91_000);
      await waitFor(() => expect(screen.queryByRole('timer', { name: 'Descanso' })).toBeNull(), { timeout: 2500 });
      await waitFor(() => expect(audio.started).toHaveLength(1), { timeout: 2500 });
    } finally {
      vi.useRealTimers();
      audio.restore();
      (await import('../fx/beep')).resetBeep();
    }
  });

  it('vibrates when a set is saved and again when the rest runs out, not when it is skipped', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    try {
      await doSet();
      expect(vibrate).toHaveBeenLastCalledWith([12, 40, 18]);
      // Só o relógio anda 91 s; o intervalo real da tela percebe no próximo tique.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 91_000);
      await waitFor(() => expect(screen.queryByRole('timer', { name: 'Descanso' })).toBeNull(), { timeout: 2500 });
      // A vibração do fim do descanso pode chegar um tique depois de o cronômetro sumir.
      await waitFor(() => expect(vibrate).toHaveBeenLastCalledWith([30, 30, 30]), { timeout: 2500 });
      expect(vibrate).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
      Reflect.deleteProperty(navigator, 'vibrate');
    }
  });

  it('stays quiet when the rest is skipped', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    try {
      await doSet();
      fireEvent.click(screen.getByRole('button', { name: 'Pular descanso' }));
      await waitFor(() => expect(screen.queryByRole('timer', { name: 'Descanso' })).toBeNull());
      expect(vibrate).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(navigator, 'vibrate');
    }
  });
});

describe('Sessão: tela acesa', () => {
  it('asks the browser to keep the screen on during the workout', async () => {
    const request = vi.fn(async () => ({ release: async () => undefined }));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    try {
      const id = await plan();
      at(`/sessao/${id}`);
      await screen.findByRole('textbox', { name: 'Carga (kg)' });
      expect(request).toHaveBeenCalledWith('screen');
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock');
    }
  });
});

describe('Sessão: recorde na hora', () => {
  it('celebrates a set that beats the best ever for the exercise', async () => {
    const old = await plan();
    await logSet({ sessionId: old, exerciseId: 'e1', setIndex: 0, loadText: '60', repsText: '8', rir: 2 });
    await finishSession(old, null);
    const id = await startSession('r1');
    at(`/sessao/${id}`);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Carga (kg)' }), { target: { value: '62,5' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Repetições' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série' }));
    const rec = (await screen.findByText(/Novo recorde/)).closest('[role=status]');
    expect(rec?.textContent).toContain('62,5 kg × 8');
  });

  it('stays quiet on an ordinary set', async () => {
    const old = await plan();
    await logSet({ sessionId: old, exerciseId: 'e1', setIndex: 0, loadText: '60', repsText: '8', rir: 2 });
    await finishSession(old, null);
    const id = await startSession('r1');
    at(`/sessao/${id}`);
    fireEvent.change(await screen.findByRole('textbox', { name: 'Carga (kg)' }), { target: { value: '55' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Repetições' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série' }));
    await screen.findByRole('list', { name: 'Séries feitas' });
    expect(screen.queryByText(/Novo recorde/)).toBeNull();
  });
});

describe('Sessão: dica acompanha a série', () => {
  it('says the target is met once a set reaches it', async () => {
    let id = await plan();
    for (const day of [daysAgo(4), daysAgo(2)]) {
      for (let k = 0; k < 2; k++) await logSet({ sessionId: id, exerciseId: 'e1', setIndex: k, loadText: '60', repsText: '6', rir: 0 });
      await finishSession(id, null);
      await db.workout_sessions.update(id, { started_at: `${day}T10:00:00.000Z` });
      id = await startSession('r1');
    }
    at(`/sessao/${id}`);
    await screen.findByText(/Baixar para 55 kg × 8/);
    fireEvent.change(screen.getByRole('textbox', { name: 'Carga (kg)' }), { target: { value: '55' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Repetições' }), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Concluir série' }));
    const tip = await screen.findByText(/Meta de hoje batida: 55 kg × 8/);
    expect(tip.closest('.session__tip')!.getAttribute('data-reason')).toBe('met');
    fireEvent.click(tip.closest('button')!);
    expect(screen.getByText('A meta de hoje era 55 kg × 8 e você chegou lá. Nas próximas séries, mantenha a carga e a técnica.')).toBeTruthy();
  });
});
