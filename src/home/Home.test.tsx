import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import { db, getMeta, resetLocalData, setMeta } from '../db/local';
import { saveRow } from '../db/repo';
import { defaultConsent, saveProfile, setNutritionConsent } from '../profile/profile';
import { addWater, setWaterGoalMl } from '../water/water';
import { Home } from './Home';

vi.mock('../sync/SyncChip', () => ({ SyncChip: () => null }));
vi.mock('../lib/InstallHint', () => ({ InstallHint: () => null }));

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const renderHome = () => render(<MemoryRouter><Home /><Where /></MemoryRouter>);

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent() });
});

describe('Água card on HOME', () => {
  it('is absent when the Nutrição permission is off and nothing is collected', async () => {
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByText('Água')).toBeNull();
    expect(await db.water_logs.count()).toBe(0);
  });

  it('shows "0 L de 2,5 L" when the permission is on', async () => {
    await setNutritionConsent(true);
    renderHome();
    expect(await screen.findByText('0 L de 2,5 L')).toBeTruthy();
    expect(screen.getByText('Água')).toBeTruthy();
  });

  it('reflects today\'s total and a custom goal', async () => {
    await setNutritionConsent(true);
    await setWaterGoalMl(3000);
    await addWater(1250);
    renderHome();
    expect(await screen.findByText('1,25 L de 3 L')).toBeTruthy();
  });

  it('+250 ml updates the card without leaving HOME', async () => {
    await setNutritionConsent(true);
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: '+250 ml' }));
    expect(await screen.findByText('0,25 L de 2,5 L')).toBeTruthy();
    expect(screen.getByTestId('where').textContent).toBe('/');
    expect(await db.water_logs.count()).toBe(1);
  });

  it('tapping the card (outside the button) opens the water screen', async () => {
    await setNutritionConsent(true);
    renderHome();
    fireEvent.click(await screen.findByRole('link', { name: /Água/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/agua'));
  });

  it('the ring never exceeds 100% when the goal is beaten', async () => {
    await setNutritionConsent(true);
    await setWaterGoalMl(500);
    await addWater(1000);
    renderHome();
    const bar = await screen.findByRole('progressbar', { name: 'Água de hoje' });
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(within(bar).getByText('200%')).toBeTruthy();
  });
});

describe('week and history on HOME', () => {
  it('shows the seven days of the week with today highlighted', async () => {
    await saveRow('routines', { id: 'r1', name: 'Treino A', day_of_week: 1, origin: 'manual', position: 0 });
    renderHome();
    const week = await screen.findByRole('list', { name: 'Sua semana' });
    expect(within(week).getAllByRole('listitem')).toHaveLength(7);
    expect(week.querySelectorAll('[aria-current="date"]')).toHaveLength(1);
  });

  it('lists finished workouts linking to their summary, newest first', async () => {
    const start = new Date(Date.now() - 2 * 86400000);
    await db.workout_sessions.put({
      id: 's1', user_id: 'u1', routine_id: null, routine_name: 'Lower B', status: 'finished', started_at: start.toISOString(),
      ended_at: new Date(start.getTime() + 42 * 60000).toISOString(), rating: null, updated_at: '', deleted_at: null, server_seq: null, dirty: 0,
    } as never);
    renderHome();
    const link = await screen.findByRole('link', { name: /Lower B/ });
    expect(link.getAttribute('href')).toBe('/sessao/s1/resumo');
    expect(link.textContent).toContain('42 min');
  });

  it('explains the empty history', async () => {
    renderHome();
    expect(await screen.findByText('Seus treinos concluídos aparecem aqui.')).toBeTruthy();
  });
});

describe('Check-in card on HOME', () => {
  beforeEach(async () => {
    const { setOptional } = await import('../profile/profile');
    await setOptional('health', true);
  });

  it('is absent while Dados de saúde is off', async () => {
    const { setOptional } = await import('../profile/profile');
    await setOptional('health', false);
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByRole('link', { name: /Fazer agora/ })).toBeNull();
  });

  it('invites to the check-in while it is not done today', async () => {
    renderHome();
    const link = await screen.findByRole('link', { name: /Fazer agora/ });
    expect(link.getAttribute('href')).toBe('/checkin');
    expect(screen.getByText('20 s')).toBeTruthy();
  });

  it('is gone once today\'s check-in is done', async () => {
    const { saveCheckIn } = await import('../checkin/checkin');
    await saveCheckIn({ sleep: 3, energy: 2, soreness: 0, mood: 3 });
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByRole('link', { name: /Fazer agora/ })).toBeNull();
  });

  it('is gone when today was skipped', async () => {
    const { skipToday } = await import('../checkin/checkin');
    await skipToday();
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByRole('link', { name: /Fazer agora/ })).toBeNull();
  });
});

describe('Corpo card on HOME', () => {
  const bodyOn = async () => {
    const { setBodyConsent } = await import('../profile/profile');
    await setBodyConsent(true);
  };

  it('is absent without the Medidas corporais permission', async () => {
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByRole('link', { name: /Corpo/ })).toBeNull();
  });

  it('shows the last weight and its date, linking to Corpo', async () => {
    const { saveMeasurement } = await import('../body/body');
    const { setAskDailyWeight } = await import('../body/daily');
    await bodyOn();
    await setAskDailyWeight(false); // sem a pergunta do dia, o cartão Corpo mostra o último peso
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-12' });
    renderHome();
    const card = await screen.findByRole('link', { name: /Corpo/ });
    expect(card.getAttribute('href')).toBe('/corpo');
    expect(card.textContent).toContain('72,4 kg');
    expect(card.textContent).toContain('12 dez');
  });

  it('invites to register when the permission is on and there is no measurement', async () => {
    await bodyOn();
    renderHome();
    expect((await screen.findByRole('link', { name: /Corpo/ })).textContent).toContain('Registrar peso');
  });

  it('asks today\'s weight starting from the last one and saves it', async () => {
    const { listMeasurements, saveMeasurement } = await import('../body/body');
    const { localDay } = await import('../water/water');
    await bodyOn();
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-12' });
    renderHome();
    const card = await screen.findByRole('region', { name: 'Peso de hoje' });
    expect(within(card).getByText('72,4')).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Mais 100 gramas' }));
    fireEvent.click(within(card).getByRole('button', { name: 'Salvar peso' }));
    await waitFor(async () => expect((await listMeasurements())[0]).toMatchObject({ measured_on: localDay(), weight_kg: 72.5 }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Peso de hoje' })).toBeNull());
  });

  it('stops asking every day when the person says so', async () => {
    const { saveMeasurement } = await import('../body/body');
    const { askDailyWeight } = await import('../body/daily');
    await bodyOn();
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-12' });
    renderHome();
    fireEvent.click(within(await screen.findByRole('region', { name: 'Peso de hoje' })).getByRole('button', { name: 'Não perguntar todo dia' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Peso de hoje' })).toBeNull());
    expect(await askDailyWeight()).toBe(false);
  });

  it('does not ask again after weighing today', async () => {
    const { saveMeasurement } = await import('../body/body');
    const { localDay } = await import('../water/water');
    await bodyOn();
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: localDay() });
    renderHome();
    await screen.findByRole('link', { name: /Corpo/ });
    expect(screen.queryByRole('region', { name: 'Peso de hoje' })).toBeNull();
  });

  it('has a button to open the profile', async () => {
    renderHome();
    expect((await screen.findByRole('link', { name: 'Abrir perfil' })).getAttribute('href')).toBe('/perfil');
  });
});

describe('Nutrição card on HOME', () => {
  it('is absent while Nutrição is off', async () => {
    renderHome();
    await screen.findByText('TREINO DE HOJE');
    expect(screen.queryByRole('link', { name: /Nutrição/ })).toBeNull();
  });

  it('shows what was eaten today against the goal and links to Nutrição', async () => {
    const { addManual } = await import('../nutrition/nutrition');
    const { localDay } = await import('../water/water');
    await setNutritionConsent(true);
    await saveProfile({ kcal_goal: 2000 });
    await addManual({ name: 'Almoço', grams: 400, kcal: 650, protein_g: 40, carbs_g: 70, fat_g: 20 }, 'almoco', localDay());
    renderHome();
    const card = await screen.findByRole('link', { name: /Nutrição/ });
    expect(card.getAttribute('href')).toBe('/nutricao');
    expect(card.textContent).toContain('650 de 2.000 kcal');
  });
});

describe('Treino de hoje on HOME', () => {
  it('shows the number of exercises and the estimated minutes in large type', async () => {
    const { saveRow } = await import('../db/repo');
    await saveRow('routines', { id: 'r1', name: 'Treino B', day_of_week: new Date().getDay(), origin: 'manual', position: 0 });
    await db.exercises.put({ id: 'e1', slug: 'remada', name: 'Remada curvada', muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: 1 });
    await saveRow('routine_exercises', { id: 're1', routine_id: 'r1', exercise_id: 'e1', position: 0, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
    renderHome();
    const nums = await screen.findByRole('list', { name: 'Resumo do treino de hoje' });
    expect(within(nums).getByText('exercícios')).toBeTruthy();
    expect(within(nums).getByText('1')).toBeTruthy();
    expect(within(nums).getByText('minutos')).toBeTruthy();
    // O nome só quebra entre palavras: cada palavra é um bloco que não se parte.
    const poster = screen.getByRole('heading', { name: 'Treino B' });
    expect([...poster.querySelectorAll('.home__poster-word')].map((w) => w.textContent)).toEqual(['Treino', 'B']);
  });
});

describe('Mapa dos músculos de hoje', () => {
  it('names the muscles the routine works, lighting them on the body', async () => {
    const { saveRow } = await import('../db/repo');
    await saveRow('routines', { id: 'r1', name: 'Puxar A', day_of_week: new Date().getDay(), origin: 'regras', position: 0 });
    const ex = [['e1', 'Remada curvada', 'Costas'], ['e2', 'Rosca direta', 'Bíceps'], ['e3', 'Puxada frontal', 'Costas']];
    for (const [i, [id, name, m]] of ex.entries()) {
      await db.exercises.put({ id, slug: id, name, muscle_group: m, equipment: null, updated_at: '', deleted_at: null, server_seq: i + 1 });
      await saveRow('routine_exercises', { id: `re${i}`, routine_id: 'r1', exercise_id: id, position: i, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
    }
    renderHome();
    expect(await screen.findByRole('img', { name: 'Músculos de hoje: Costas e Bíceps' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Puxar A' })).toBeTruthy();
  });

  it('shows the photo that matches the routine, behind the card', async () => {
    const { saveRow } = await import('../db/repo');
    await saveRow('routines', { id: 'r2', name: 'Puxar A', day_of_week: new Date().getDay(), origin: 'regras', position: 0 });
    await db.exercises.put({ id: 'e9', slug: 'e9', name: 'Remada', muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: 9 });
    await saveRow('routine_exercises', { id: 're9', routine_id: 'r2', exercise_id: 'e9', position: 0, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
    const { container } = renderHome();
    await screen.findByRole('heading', { name: 'Puxar A' });
    const photo = container.querySelector('img.home__hero-photo');
    expect(photo?.getAttribute('src')).toMatch(/puxar/);
    expect(photo?.getAttribute('alt')).toBe('');
  });
});

describe('Montar meu treino on HOME', () => {
  it('invites to build the week until the person has answered once', async () => {
    renderHome();
    const link = await screen.findByRole('link', { name: /Montar meu treino/ });
    expect(link.getAttribute('href')).toBe('/treino/montar');
  });

  it('is gone once the plan was built', async () => {
    await saveProfile({ session_minutes: 45 });
    renderHome();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Montar meu treino/ })).toBeNull();
  });
});

describe('4-week plan review on HOME', () => {
  beforeEach(async () => {
    await saveProfile({ session_minutes: 45 });
    await saveRow('routines', { id: 'r1', name: 'Puxar', day_of_week: null, origin: 'regras', position: 0 });
    await setMeta('plan_built_at', '2026-01-01T12:00:00.000Z');
  });

  it('asks to rebuild the plan after 4 weeks and links to Montar meu treino', async () => {
    renderHome();
    const card = await screen.findByRole('region', { name: '4 semanas de plano' });
    expect(within(card).getByRole('link', { name: 'Refazer o plano' }).getAttribute('href')).toBe('/treino/montar');
  });

  it('goes away with Agora não', async () => {
    renderHome();
    const card = await screen.findByRole('region', { name: '4 semanas de plano' });
    fireEvent.click(within(card).getByRole('button', { name: 'Agora não' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: '4 semanas de plano' })).toBeNull());
    expect(await getMeta('plan_review_dismissed_at')).toBeTruthy();
  });

  it('is absent while the plan is recent', async () => {
    await setMeta('plan_built_at', new Date().toISOString());
    renderHome();
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: '4 semanas de plano' })).toBeNull();
  });
});

describe('Aeróbico on the rest day card', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the cardio of the day when today has no routine', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15, 9)); // terça-feira
    await saveProfile({ goal: 'emagrecimento', days_per_week: 3, preferences: { likes: ['natacao'] } });
    await saveRow('routines', { id: 'r1', name: 'A', day_of_week: 1, origin: 'regras', position: 0 });
    renderHome();
    expect(await screen.findByRole('heading', { name: 'Dia de descanso' })).toBeTruthy();
    expect((await screen.findByRole('note', { name: 'Aeróbico de hoje' })).textContent).toContain('Natação, 40 min');
  });
});

describe('HOME order', () => {
  it('puts today first, then the check-in and the coach, then the week', async () => {
    const { setOptional } = await import('../profile/profile');
    const { saveMeasurement } = await import('../body/body');
    await setOptional('health', true);
    await setOptional('body', true);
    await saveMeasurement({ weightKg: 67, source: 'Manual' });
    await saveRow('routines', { id: 'r1', name: 'Treino B', day_of_week: new Date().getDay(), origin: 'manual', position: 0 });
    await db.exercises.put({ id: 'e1', slug: 'supino-reto', name: 'Supino reto', muscle_group: 'Peito', equipment: 'Barra', updated_at: '', deleted_at: null, server_seq: 1 });
    await saveRow('routine_exercises', { id: 're1', routine_id: 'r1', exercise_id: 'e1', position: 0, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
    renderHome();
    const coach = await screen.findByText('COACH SUGERE');
    expect(screen.getByRole('link', { name: 'como funciona' }).getAttribute('href')).toBe('/ajuda?abrir=carga');
    expect(screen.getByText('A sessão já abre com essa carga.')).toBeTruthy();
    const order = [screen.getByRole('heading', { name: 'Treino B' }), screen.getByRole('link', { name: /Fazer agora/ }), coach, screen.getByText('Semana')];
    for (let k = 1; k < order.length; k++) {
      expect(order[k - 1].compareDocumentPosition(order[k]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe('Week streak on HOME', () => {
  it('shows how many weeks in a row hit the plan', async () => {
    await saveRow('routines', { id: 'r1', name: 'Treino A', day_of_week: 1, origin: 'manual', position: 0 });
    const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(12, 0, 0, 0); return d.toISOString(); };
    for (const [i, n] of [7, 14].entries()) {
      await db.workout_sessions.put({ id: `w${i}`, user_id: 'u1', routine_id: 'r1', routine_name: 'Treino A', status: 'finished', started_at: ago(n), ended_at: ago(n), rating: null, updated_at: '', deleted_at: null, server_seq: null, dirty: 0 });
    }
    renderHome();
    expect(await screen.findByText('2 semanas seguidas')).toBeTruthy();
  });
});

describe('HOME of a gym member', () => {
  it('shows the gym name, linking to its page', async () => {
    await setMeta('gym', { id: 'g1', name: 'Academia Forte', brand_color: '#ff9c55', logo_url: null, role: 'student', share_training: false, join_code: null, plan: null, seat_limit: null });
    renderHome();
    const link = await screen.findByRole('link', { name: /Academia Forte/ });
    expect(link.getAttribute('href')).toBe('/academia');
  });
});

describe('HOME for someone with no fichas yet', () => {
  it('hides the empty week and offers a ficha by hand next to Montar meu treino', async () => {
    renderHome();
    await screen.findByText('Sem fichas ainda');
    expect(screen.queryByRole('list', { name: 'Sua semana' })).toBeNull();
    expect(screen.queryByText(/0 de 0/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Criar uma ficha à mão' }).getAttribute('href')).toBe('/treino/nova');
    expect(screen.getByRole('link', { name: /Montar meu treino/ }).getAttribute('href')).toBe('/treino/montar');
  });
});

it('HOME does not call it a rest day when the fichas have no day marked', async () => {
  await saveRow('routines', { id: 'r1', name: 'Corpo todo', day_of_week: null, origin: 'manual', position: 0 });
  renderHome();
  expect(await screen.findByText('Escolha uma ficha para hoje')).toBeTruthy();
  expect(screen.queryByText('Dia de descanso')).toBeNull();
  expect(screen.getByRole('link', { name: 'Ver fichas' }).getAttribute('href')).toBe('/treino');
});

describe('HOME sem repetir informação', () => {
  it('with today\'s workout already open, shows it once, with Continuar on the big card', async () => {
    const { startSession } = await import('../session/session');
    await saveRow('routines', { id: 'r1', name: 'Treino B', day_of_week: new Date().getDay(), origin: 'manual', position: 0 });
    await db.exercises.put({ id: 'e1', slug: 'remada', name: 'Remada curvada', muscle_group: 'Costas', equipment: null, updated_at: '', deleted_at: null, server_seq: 1 });
    await saveRow('routine_exercises', { id: 're1', routine_id: 'r1', exercise_id: 'e1', position: 0, sets: 3, reps_min: 8, reps_max: 12, rest_seconds: 90 });
    const id = await startSession('r1');
    renderHome();
    await screen.findByRole('list', { name: 'Resumo do treino de hoje' });
    expect(screen.queryByText('TREINO EM ANDAMENTO')).toBeNull();
    expect(screen.queryByRole('button', { name: /Começar treino/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(`/sessao/${id}`));
  });

  it('while asking today\'s weight, the Corpo card does not repeat it; it comes back after saving', async () => {
    const { setBodyConsent } = await import('../profile/profile');
    const { saveMeasurement } = await import('../body/body');
    await setBodyConsent(true);
    await saveMeasurement({ weightKg: 72.4, source: 'Manual', measuredOn: '2026-12-12' });
    renderHome();
    const card = await screen.findByRole('region', { name: 'Peso de hoje' });
    expect(screen.queryByRole('link', { name: /Corpo/ })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Salvar peso' }));
    expect(await screen.findByRole('link', { name: /Corpo/ })).toBeTruthy();
  });
});
