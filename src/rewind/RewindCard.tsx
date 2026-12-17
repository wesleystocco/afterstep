import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/icons';
import { loadRewind, type Rewind } from './rewind';

const int = new Intl.NumberFormat('pt-BR');
const monthName = (year: number, month: number) => new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, month, 1));

/**
 * Convite para o Rewind do mês. Some enquanto o mês não tem treino.
 * minWorkouts: na HOME só aparece com o mês já rendendo (ou na semana em que o mês fechou).
 */
export function RewindCard({ load = loadRewind, minWorkouts = 1 }: { load?: () => Promise<Rewind & { closed: boolean }>; minWorkouts?: number }) {
  const [d, setD] = useState<(Rewind & { closed: boolean }) | null>(null);
  useEffect(() => { void load().then(setD); }, [load]);
  if (!d || d.workouts === 0 || (!d.closed && d.workouts < minWorkouts)) return null;
  return (
    <Link to="/rewind" className="rewind-card plain-link">
      <span className="rewind-card__eq" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="rewind-card__text">
        <strong>Rewind de {monthName(d.year, d.month)}</strong>
        <span>{int.format(d.reps)} repetições {d.closed ? 'no mês' : 'até agora'}</span>
      </span>
      <Icon name="play" size={20} />
    </Link>
  );
}
