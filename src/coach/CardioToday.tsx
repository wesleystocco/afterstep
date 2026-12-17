import { useLiveQuery } from 'dexie-react-hooks';
import { getProfile } from '../profile/profile';
import { Icon } from '../ui/icons';
import { ACTIVITY_LABEL, cardioToday } from './cardio';

/** Linha do aeróbico do dia (objetivo × preferências). Some quando hoje não tem aeróbico. */
export function CardioToday({ day, routineDays }: { day: number; routineDays: number[] }) {
  const key = routineDays.join(',');
  const today = useLiveQuery(async () => cardioToday(await getProfile(), day, routineDays), [day, key]);
  if (!today) return null;
  return (
    <p className="cardio-today" role="note" aria-label="Aeróbico de hoje">
      <Icon name="run" size={18} weight="duotone" />
      <span>
        <strong>{ACTIVITY_LABEL[today.activity]}, {today.minutes} min{today.afterStrength ? ' depois do treino' : ''}</strong>
        <small>Ritmo em que dá para conversar, mas não para cantar.</small>
      </span>
    </p>
  );
}
