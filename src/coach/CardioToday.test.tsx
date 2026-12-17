import { render, screen } from '@testing-library/react';
import { resetLocalData, setMeta } from '../db/local';
import { defaultConsent, saveProfile } from '../profile/profile';
import { CardioToday } from './CardioToday';

beforeEach(async () => {
  await resetLocalData();
  await setMeta('user_id', 'u1');
  await saveProfile({ consent: defaultConsent(), goal: 'emagrecimento', days_per_week: 3, preferences: { likes: ['bicicleta'] } });
});

it('shows the cardio of the day with the talk-test pace', async () => {
  render(<CardioToday day={2} routineDays={[1, 3, 5]} />);
  const card = await screen.findByRole('note', { name: 'Aeróbico de hoje' });
  expect(card.textContent).toContain('Bicicleta, 40 min');
  expect(card.textContent).toContain('Ritmo em que dá para conversar');
});

it('says when the cardio comes after the strength workout', async () => {
  await saveProfile({ goal: 'condicionamento', days_per_week: 6, preferences: null });
  render(<CardioToday day={1} routineDays={[1, 2, 3, 4, 5, 6]} />);
  expect((await screen.findByRole('note', { name: 'Aeróbico de hoje' })).textContent).toContain('depois do treino');
});

it('shows nothing on a day without cardio', async () => {
  const { container } = render(<CardioToday day={1} routineDays={[1, 3, 5]} />);
  await new Promise((r) => setTimeout(r, 50));
  expect(container.textContent).toBe('');
});
