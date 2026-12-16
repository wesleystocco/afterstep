import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { setMeta } from '../db/local';
import { InstallHint } from '../lib/InstallHint';
import { getActiveSession, startSession } from '../session/session';
import { SyncChip } from '../sync/SyncChip';
import { estimateMinutes, getRoutineWithExercises, listRoutines } from '../train/routines';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { coachCard, greeting, pickToday } from './today';
import './home.css';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' });

async function load() {
  const routines = await listRoutines();
  const routine = pickToday(routines, new Date().getDay());
  const detail = routine ? await getRoutineWithExercises(routine.id) : undefined;
  const coach = detail ? await coachCard(detail.items) : null;
  const active = (await getActiveSession()) ?? null;
  return { routine, detail, coach, active, hasRoutines: routines.length > 0 };
}

export function Home() {
  const navigate = useNavigate();
  const data = useLiveQuery(load, []);
  const [accepted, setAccepted] = useState(false);
  const now = new Date();
  const dateText = dateFmt.format(now).replace(/^./, (c) => c.toUpperCase());

  if (!data) return <Screen><p className="form-note">Carregando…</p></Screen>;
  const { routine, detail, coach, active } = data;
  const minutes = detail ? estimateMinutes(detail.items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }))) : 0;

  return (
    <Screen>
      <header className="home__head">
        <div>
          <span className="form-note">{dateText}</span>
          <h1>{greeting(now.getHours())}</h1>
        </div>
        <SyncChip />
      </header>

      <InstallHint />

      {active && (
        <GlassCard className="home__card home__card--live">
          <span className="eyebrow">TREINO EM ANDAMENTO</span>
          <h2>{active.routine_name}</h2>
          <Button onClick={() => navigate(`/sessao/${active.id}`)}>Continuar</Button>
        </GlassCard>
      )}

      {routine && detail ? (
        <GlassCard className="home__card">
          <span className="eyebrow">TREINO DE HOJE</span>
          <h2>{routine.name}</h2>
          <p className="form-note">{detail.items.length} exercícios · ~{minutes} min</p>
          {!active && (
            <Button onClick={async () => navigate(`/sessao/${await startSession(routine.id)}`)}>Começar treino</Button>
          )}
        </GlassCard>
      ) : (
        <GlassCard className="home__card">
          <span className="eyebrow">TREINO DE HOJE</span>
          <h2>{data.hasRoutines ? 'Dia de descanso' : 'Sem fichas ainda'}</h2>
          <Link to="/treino">{data.hasRoutines ? 'Ver plano semanal' : 'Criar uma ficha'}</Link>
        </GlassCard>
      )}

      {coach && (
        <GlassCard className="home__card">
          <span className="eyebrow">COACH SUGERE <span className="badge">regras</span></span>
          <h2>{coach.exerciseName} · {String(coach.suggestion.load).replace('.', ',')} kg × {coach.suggestion.reps}</h2>
          <p className="form-note">{coach.text}</p>
          <div className="home__row">
            <Button disabled={accepted} onClick={async () => {
              await setMeta(`accepted:${coach.exerciseId}`, { load: coach.suggestion.load, reps: coach.suggestion.reps });
              setAccepted(true);
            }}>{accepted ? 'Aceito' : 'Aceitar'}</Button>
            {routine && <Button variant="ghost" onClick={() => navigate(`/treino/ficha/${routine.id}`)}>Ajustar</Button>}
          </div>
        </GlassCard>
      )}
    </Screen>
  );
}
