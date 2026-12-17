import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/icons';
import { gymOverview, type GymOverview } from './api';
import type { MyGym } from './gym';
import { engagement, peakHours } from './panel';
import './gymmark.css';

const int = new Intl.NumberFormat('pt-BR');

/** Na HOME de quem é dono: a academia nos últimos 30 dias, um toque até o painel. Some sem internet. */
export function OwnerMonthCard({ gym }: { gym: MyGym }) {
  const [data, setData] = useState<GymOverview | null>(null);
  const owner = gym.role === 'owner';
  useEffect(() => {
    if (!owner) return;
    let live = true;
    void gymOverview(30).then((r) => { if (live && r.ok) setData(r.data); });
    return () => { live = false; };
  }, [owner]);
  if (!owner || !data) return null;
  const peak = peakHours(data.by_hour);
  return (
    <Link to="/academia/painel" className="glass owner-month">
      <span className="owner-month__title">{gym.name} em 30 dias</span>
      <strong className="owner-month__big">{engagement(data)}%</strong>
      <span className="owner-month__text">
        dos membros usaram o app · {int.format(data.workouts)} treinos{peak ? ` · pico das ${peak}` : ''}
      </span>
      <Icon name="chevron-right" size={18} className="owner-month__go" />
    </Link>
  );
}
