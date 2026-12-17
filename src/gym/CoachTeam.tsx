import { useEffect, useState } from 'react';
import { Avatar } from '../ui/Avatar';
import { GlassCard } from '../ui/GlassCard';
import { gymCoaches, myCoachToday, type GymCoach } from './api';
import type { MyGym } from './gym';

/**
 * Professores da academia, com foto e apresentação. O aluno vê também quem o atende hoje
 * (um professor por aluno no dia: quem atende primeiro fica com ele).
 */
export function CoachTeam({ gym }: { gym: MyGym }) {
  const student = gym.role === 'student';
  const [today, setToday] = useState<GymCoach | null | undefined>(undefined);
  const [team, setTeam] = useState<GymCoach[] | null>(null);
  useEffect(() => {
    let live = true;
    void gymCoaches().then((r) => { if (live && r.ok) setTeam(r.data); });
    if (student) void myCoachToday().then((r) => { if (live) setToday(r.ok ? r.data : null); });
    return () => { live = false; };
  }, [student, gym.id]);

  // Fora do ar (sem internet, ou servidor sem a 0011): some em silêncio, o resto da tela segue.
  if (!team) return null;
  const others = team.filter((c) => c.user_id !== today?.user_id);

  return (
    <>
      {student && today !== undefined && (
        <section className="coach-today" aria-labelledby="coach-today-title">
          <h2 id="coach-today-title" className="gym-section__title">Seu professor hoje</h2>
          {today ? (
            <GlassCard className="coach-today__card">
              <Avatar src={today.avatar} name={today.name} size={64} alt={today.avatar ? `Foto de ${today.name}` : ''} />
              <span className="coach-today__text">
                <strong>{today.name}</strong>
                {today.cref && <small className="coach-today__cref">CREF {today.cref}</small>}
                {today.bio && <span className="form-note">{today.bio}</span>}
              </span>
            </GlassCard>
          ) : (
            <p className="form-note coach-today__none">Nenhum professor te atendeu hoje ainda. Quando um professor te atender ou mandar uma ficha, ele aparece aqui.</p>
          )}
        </section>
      )}
      {team.length > 0 && (
        <section className="coach-team" aria-labelledby="coach-team-title">
          <h2 id="coach-team-title" className="gym-section__title">Professores</h2>
          <ul className="coach-team__list" aria-label="Professores da academia">
            {[...(today ? [today] : []), ...others].map((c) => (
              <li key={c.user_id} className="coach-team__item">
                <Avatar src={c.avatar} name={c.name} size={48} alt={c.avatar ? `Foto de ${c.name}` : ''} />
                <span className="coach-team__text">
                  <strong>{c.name}</strong>
                  {c.bio ? <small>{c.bio}</small> : c.cref ? <small>CREF {c.cref}</small> : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
