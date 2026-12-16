import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { setMeta } from '../db/local';
import { formatLiters } from '../lib/format';
import { InstallHint } from '../lib/InstallHint';
import { getProfile, nutritionEnabled, bodyEnabled } from '../profile/profile';
import { getActiveSession, startSession } from '../session/session';
import { SyncChip } from '../sync/SyncChip';
import { estimateMinutes, getRoutineWithExercises, listRoutines } from '../train/routines';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Tilt } from '../ui/Tilt';
import { Screen } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { addWater, listWater, sumMl } from '../water/water';
import { CheckInCard, RecentCard, WeekCard } from './HomeExtras';
import { getCheckIn, isSkipped } from '../checkin/checkin';
import { coachCard, greeting, pickToday } from './today';
import { recentSessions, weekOverview } from './week';
import { db } from '../db/local';
import './home.css';
import { latestMeasurement } from '../body/body';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' });

async function load() {
  const routines = await listRoutines();
  const routine = pickToday(routines, new Date().getDay());
  const detail = routine ? await getRoutineWithExercises(routine.id) : undefined;
  const coach = detail ? await coachCard(detail.items) : null;
  const active = (await getActiveSession()) ?? null;
  const profile = await getProfile();
  const water = nutritionEnabled(profile)
    ? { total: sumMl(await listWater()), goal: profile!.water_goal_ml }
    : null;
  const week = weekOverview(routines, await db.workout_sessions.toArray());
  const recent = await recentSessions(5);
  const checkInDue = !(await getCheckIn()) && !(await isSkipped());
  const body = bodyEnabled(profile) ? await latestMeasurement() : null;
  return { routine, detail, coach, active, water, week, recent, checkInDue, body, hasRoutines: routines.length > 0 };
}

export function Home() {
  const navigate = useNavigate();
  const data = useLiveQuery(load, []);
  const [accepted, setAccepted] = useState(false);
  const now = new Date();
  const dateText = dateFmt.format(now).replace(/^./, (c) => c.toUpperCase());

  if (!data) return <Screen><Skeleton height="28px" width="60%" /><div className="stack" style={{ marginTop: 16 }}><Skeleton height="140px" /><Skeleton height="96px" /></div></Screen>;
  const { routine, detail, coach, active, water, week, recent, checkInDue, body } = data;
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

      <div className="home__grid">

      {active && (
        <GlassCard className="home__card glass--live">
          <span className="eyebrow">TREINO EM ANDAMENTO</span>
          <h2>{active.routine_name}</h2>
          <Button onClick={() => navigate(`/sessao/${active.id}`)}>Continuar</Button>
        </GlassCard>
      )}

      {routine && detail ? (
        <Tilt>
        <GlassCard className="home__card glass--hero home__hero">
          <span className="eyebrow">TREINO DE HOJE</span>
          <h2>{routine.name}</h2>
          <p className="form-note">{detail.items.length} exercícios · ~{minutes} min</p>
          {!active && (
            <Button className="btn--cta" onClick={async () => navigate(`/sessao/${await startSession(routine.id)}`)}>
              Começar treino
              <span className="btn__chip"><Icon name="arrow-right" size={18} /></span>
            </Button>
          )}
        </GlassCard>
        </Tilt>
      ) : (
        <GlassCard className="home__card">
          <span className="eyebrow">TREINO DE HOJE</span>
          <h2>{data.hasRoutines ? 'Dia de descanso' : 'Sem fichas ainda'}</h2>
          <Link to="/treino">{data.hasRoutines ? 'Ver plano semanal' : 'Criar uma ficha'}</Link>
        </GlassCard>
      )}

      {water && (
        <GlassCard className="home__card glass--cyan home__water">
          <Link to="/agua" className="home__water-link">
            <Ring
              value={water.total / water.goal} size={80} stroke={9} ariaLabel="Água de hoje"
              label={`${Math.round((water.total / water.goal) * 100)}%`}
            />
            <span className="home__water-text">
              <span className="eyebrow">Água</span>
              <strong>{formatLiters(water.total)} de {formatLiters(water.goal)}</strong>
            </span>
          </Link>
          <Button variant="ghost" onClick={() => addWater(250)}>+250 ml</Button>
        </GlassCard>
      )}

      {checkInDue && <CheckInCard />}

      {body && (
        <GlassCard className="home__card glass--violet">
          <span className="eyebrow">Corpo</span>
          <h2>{String(body.weight_kg).replace('.', ',')} kg</h2>
          <p className="form-note">Última medida · {body.measured_on}</p>
          <Link to="/corpo">Ver medidas</Link>
        </GlassCard>
      )}

      {coach && (
        <GlassCard className="home__card glass--live home__coach">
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

      <WeekCard days={week} />
      <RecentCard sessions={recent} />
      </div>
    </Screen>
  );
}
